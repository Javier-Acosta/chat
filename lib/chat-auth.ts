import PocketBase from "pocketbase";
import { cookies } from "next/headers";
import type { ChatUser } from "./chat-types";

export const CHAT_AUTH_COOKIE = "app_chat_session";

type PbUser = Record<string, unknown> & { id: string; email?: string; created?: string };

function user(record: PbUser): ChatUser {
  return {
    id: record.id,
    email: String(record.email ?? ""),
    name: String(record.name ?? record.email ?? "Usuario"),
    active: record.active !== false,
    admin: record.admin === true,
  };
}

export function createUserClient() {
  const client = new PocketBase(process.env.POCKETBASE_URL ?? process.env.NEXT_PUBLIC_POCKETBASE_URL);
  client.autoCancellation(false);
  return client;
}

export async function authenticateUser(email: string, password: string) {
  const client = createUserClient();
  const result = await client.collection("users").authWithPassword<PbUser>(email, password);
  const current = user(result.record);
  if (!current.active) {
    client.authStore.clear();
    throw new Error("Esta cuenta está desactivada.");
  }
  return { token: result.token, user: current };
}

export function sessionCookie(token: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${CHAT_AUTH_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure}`;
}

export function clearSessionCookie() {
  return `${CHAT_AUTH_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

export async function getCurrentUser(): Promise<ChatUser | null> {
  const token = (await cookies()).get(CHAT_AUTH_COOKIE)?.value;
  return getCurrentUserFromToken(token);
}

export async function getCurrentUserFromToken(token: string | undefined): Promise<ChatUser | null> {
  if (!token) return null;
  const client = createUserClient();
  client.authStore.save(token, null);
  try {
    const result = await client.collection("users").authRefresh<PbUser>();
    const current = user(result.record);
    if (!current.active) return null;
    return current;
  } catch {
    return null;
  } finally {
    client.authStore.clear();
  }
}

export async function requireUserFromRequest(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const current = token ? await getCurrentUserFromToken(token) : await getCurrentUser();
  if (!current) throw new Error("Se requiere una sesión activa.");
  return current;
}

export async function requireUser() {
  const current = await getCurrentUser();
  if (!current) throw new Error("Se requiere una sesión activa.");
  return current;
}

export async function requireChatAdmin() {
  const current = await requireUser();
  if (!current.admin) throw new Error("Se requiere una cuenta administradora.");
  return current;
}

export function pbUser(record: PbUser) {
  return user(record);
}
