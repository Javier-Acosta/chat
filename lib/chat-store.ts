import { createHash, randomBytes } from "node:crypto";
import type { ChatConversation, ChatInvitation, ChatMessage } from "./chat-types";
import { getAdminPocketBase } from "./pocketbase-server";
import { email, password, requiredString } from "./chat-validation";
import { pbUser } from "./chat-auth";

type RecordData = Record<string, unknown> & { id: string; created: string; updated: string };

const stamp = () => new Date().toISOString();
const pbDate = (value: string) => value.replace("T", " ").replace("Z", "");
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

function invitation(record: RecordData): ChatInvitation {
  const expiresAt = String(record.expiresAt ?? record.created);
  const status = record.status === "revoked" || record.status === "used" ? record.status : new Date(expiresAt) <= new Date() ? "expired" : "pending";
  return { id: record.id, email: String(record.email ?? ""), expiresAt, status, created: record.created };
}

export async function listChatUsers(currentUserId: string, isMesaDeEntrada: boolean) {
  if (!isMesaDeEntrada) return [];
  const pb = await getAdminPocketBase();
  const records = await pb.collection("users").getFullList<RecordData>({
    filter: pb.filter("active = true && admin = false && id != {:id}", { id: currentUserId }),
    sort: "name,email",
  });
  return records.map(pbUser);
}

export async function listInvitations() {
  const pb = await getAdminPocketBase();
  const records = await pb.collection("invitations").getFullList<RecordData>({ sort: "-created" });
  return records.map(invitation);
}

export async function createInvitation(input: { email?: unknown; expiresInHours?: unknown }, appUrl: string) {
  const pb = await getAdminPocketBase();
  const invitedEmail = email(input.email);
  const hours = typeof input.expiresInHours === "number" ? input.expiresInHours : 72;
  if (!Number.isFinite(hours) || hours < 1 || hours > 720) throw new Error("La vigencia debe estar entre 1 y 720 horas.");
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + hours * 3_600_000).toISOString();
  const record = await pb.collection("invitations").create<RecordData>({
    email: invitedEmail,
    tokenHash: tokenHash(token),
    expiresAt: pbDate(expiresAt),
    status: "pending",
  });
  return { invitation: invitation(record), inviteUrl: `${appUrl.replace(/\/$/, "")}/activate?token=${encodeURIComponent(token)}` };
}

export async function revokeInvitation(invitationId: string) {
  const pb = await getAdminPocketBase();
  const current = await pb.collection("invitations").getOne<RecordData>(invitationId);
  if (invitation(current).status !== "pending") throw new Error("Sólo se pueden revocar invitaciones pendientes.");
  return invitation(await pb.collection("invitations").update<RecordData>(invitationId, { status: "revoked" }));
}

export async function redeemInvitation(input: { token?: unknown; email?: unknown; password?: unknown; name?: unknown }) {
  const pb = await getAdminPocketBase();
  const token = requiredString(input.token, "La invitación", 200);
  const invitedEmail = email(input.email);
  const accountPassword = password(input.password);
  const name = requiredString(input.name, "El nombre", 120);
  const record = await pb.collection("invitations").getFirstListItem<RecordData>(pb.filter("tokenHash = {:hash}", { hash: tokenHash(token) }));
  const current = invitation(record);
  if (current.status !== "pending" || current.email !== invitedEmail) throw new Error("La invitación no es válida para este correo.");
  const account = await pb.collection("users").create<RecordData>({
    email: invitedEmail,
    password: accountPassword,
    passwordConfirm: accountPassword,
    name,
    active: true,
    admin: false,
    verified: true,
  });
  await pb.collection("invitations").update(record.id, { status: "used", usedAt: pbDate(stamp()) });
  return pbUser(account);
}

export async function deactivateUser(targetUserId: string, actorUserId: string) {
  if (targetUserId === actorUserId) throw new Error("No puedes desactivar tu propia cuenta.");
  const pb = await getAdminPocketBase();
  const account = await pb.collection("users").getOne<RecordData>(targetUserId);
  if (account.admin === true) throw new Error("No se puede desactivar una cuenta administradora.");
  return pbUser(await pb.collection("users").update<RecordData>(targetUserId, { active: false }));
}

function pairKey(a: string, b: string) { return [a, b].sort().join(":"); }

async function memberRecords(conversationId: string) {
  const pb = await getAdminPocketBase();
  return pb.collection("conversation_members").getFullList<RecordData>({ filter: pb.filter("conversationId = {:id}", { id: conversationId }) });
}

export async function openDirectConversation(userId: string, otherUserId: string) {
  if (userId === otherUserId) throw new Error("No puedes iniciar un chat contigo mismo.");
  const pb = await getAdminPocketBase();
  const [sender, other] = await Promise.all([
    pb.collection("users").getOne<RecordData>(userId),
    pb.collection("users").getOne<RecordData>(otherUserId),
  ]);
  if (sender.admin !== true) throw new Error("Sólo Mesa de Entrada puede iniciar conversaciones.");
  if (other.active === false) throw new Error("La cuenta seleccionada está desactivada.");
  if (other.admin === true) throw new Error("Selecciona una cuenta de empleado.");
  const key = pairKey(userId, otherUserId);
  try {
    return await pb.collection("conversations").getFirstListItem<RecordData>(pb.filter("pairKey = {:key}", { key }));
  } catch {
    const conversation = await pb.collection("conversations").create<RecordData>({ type: "direct", pairKey: key, lastMessageAt: "" });
    await Promise.all([userId, otherUserId].map((memberId) => pb.collection("conversation_members").create({ conversationId: conversation.id, userId: memberId, lastReadAt: "" })));
    return conversation;
  }
}

export async function assertMembership(conversationId: string, userId: string) {
  const pb = await getAdminPocketBase();
  try {
    return await pb.collection("conversation_members").getFirstListItem<RecordData>(pb.filter("conversationId = {:conversationId} && userId = {:userId}", { conversationId, userId }));
  } catch {
    throw new Error("No tienes acceso a esta conversación.");
  }
}

export async function listConversations(userId: string): Promise<ChatConversation[]> {
  const pb = await getAdminPocketBase();
  const memberships = await pb.collection("conversation_members").getFullList<RecordData>({ filter: pb.filter("userId = {:id}", { id: userId }) });
  return Promise.all(memberships.map(async (membership) => {
    const members = await memberRecords(String(membership.conversationId));
    const otherId = String(members.find((item) => item.userId !== userId)?.userId ?? "");
    const [conversation, other] = await Promise.all([
      pb.collection("conversations").getOne<RecordData>(String(membership.conversationId)),
      pb.collection("users").getOne<RecordData>(otherId),
    ]);
    return { id: conversation.id, type: "direct" as const, otherUser: pbUser(other), lastMessageAt: String(conversation.lastMessageAt || "") || null, lastReadAt: String(membership.lastReadAt || "") || null };
  })).then((items) => items.sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "")));
}

export async function listMessages(conversationId: string, userId: string) {
  const membership = await assertMembership(conversationId, userId);
  const pb = await getAdminPocketBase();
  const records = await pb.collection("messages").getFullList<RecordData>({ filter: pb.filter("conversationId = {:id}", { id: conversationId }), sort: "created" });
  const readAt = String(membership.lastReadAt ?? "");
  return records.map((record): ChatMessage => ({ id: record.id, conversationId, senderId: String(record.senderId), text: String(record.text), created: record.created, read: String(record.senderId) === userId || (!!readAt && record.created <= readAt) }));
}

export async function sendChatMessage(conversationId: string, userId: string, input: { text?: unknown }) {
  await assertMembership(conversationId, userId);
  const pb = await getAdminPocketBase();
  const text = requiredString(input.text, "El mensaje", 4000);
  const record = await pb.collection("messages").create<RecordData>({ conversationId, senderId: userId, text });
  await pb.collection("conversations").update(conversationId, { lastMessageAt: pbDate(record.created) });
  return { id: record.id, conversationId, senderId: userId, text, created: record.created, read: true } satisfies ChatMessage;
}

export async function markConversationRead(conversationId: string, userId: string) {
  const membership = await assertMembership(conversationId, userId);
  const pb = await getAdminPocketBase();
  await pb.collection("conversation_members").update(membership.id, { lastReadAt: pbDate(stamp()) });
}

export async function listMessageNotifications(userId: string, since: string) {
  const sinceDate = new Date(since);
  if (Number.isNaN(sinceDate.getTime())) throw new Error("La fecha de consulta no es válida.");
  const pb = await getAdminPocketBase();
  const memberships = await pb.collection("conversation_members").getFullList<RecordData>({
    filter: pb.filter("userId = {:id}", { id: userId }),
  });
  const messageLists = await Promise.all(memberships.map((membership) => pb.collection("messages").getFullList<RecordData>({
    filter: pb.filter("conversationId = {:conversationId} && senderId != {:userId} && created > {:since}", {
      conversationId: String(membership.conversationId), userId, since: pbDate(sinceDate.toISOString()),
    }),
    sort: "created",
  })));
  const messages = messageLists.flat();
  const senderIds = [...new Set(messages.map((message) => String(message.senderId)))];
  const senders = await Promise.all(senderIds.map((id) => pb.collection("users").getOne<RecordData>(id)));
  const senderNames = new Map(senders.map((sender) => [sender.id, pbUser(sender).name]));
  return messages.map((message) => ({
    id: message.id,
    conversationId: String(message.conversationId),
    senderName: senderNames.get(String(message.senderId)) ?? "Mesa de Entrada",
    text: String(message.text),
    created: message.created,
  }));
}
