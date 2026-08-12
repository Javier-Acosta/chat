import type {
  AppSnapshot,
  AuditAction,
  ClientKind,
  Computer,
  ComputerAuditEvent,
  ComputerWithPresence,
  LocalMessage,
  ReceiverSession,
  SenderSide,
} from "./types";
import { getAdminPocketBase } from "./pocketbase-server";
import { validateComputerInput, validateMessageText } from "./validation";

const PRESENCE_TIMEOUT_MS = 45_000;

type PbRecord = Record<string, unknown> & {
  id: string;
  created: string;
  updated: string;
};

function pbComputer(record: PbRecord): Computer {
  const created = timestamp(record.created, record.updated);

  return {
    id: record.id,
    ipAddress: String(record.ipAddress ?? ""),
    alias: String(record.alias ?? ""),
    sector: String(record.sector ?? ""),
    active: Boolean(record.active),
    created,
    updated: timestamp(record.updated, created),
  };
}

function pbAudit(record: PbRecord): ComputerAuditEvent {
  return {
    id: record.id,
    computerId: String(record.computerId ?? ""),
    action: String(record.action ?? "updated") as AuditAction,
    changedFields: (record.changedFields ?? {}) as ComputerAuditEvent["changedFields"],
    snapshot: (record.snapshot ?? {}) as Partial<Computer>,
    created: timestamp(record.created, record.updated),
  };
}

function pbSession(record: PbRecord): ReceiverSession {
  const created = timestamp(record.created, record.updated);

  return {
    id: record.id,
    computerId: String(record.computerId ?? ""),
    ipAddress: String(record.ipAddress ?? ""),
    kind: String(record.kind ?? "browser") as ClientKind,
    lastSeen: String(record.lastSeen ?? record.updated ?? created),
    created,
  };
}

function pbMessage(record: PbRecord): LocalMessage {
  const created = timestamp(record.created, record.updated);

  return {
    id: record.id,
    computerId: String(record.computerId ?? ""),
    senderSide: String(record.senderSide ?? "mesa") as SenderSide,
    text: String(record.text ?? ""),
    state: String(record.state ?? "sent") as LocalMessage["state"],
    created,
    updated: timestamp(record.updated, created),
  };
}

function sortByCreated<T extends { created: string }>(records: T[]) {
  return records.sort((a, b) => a.created.localeCompare(b.created));
}

function timestamp(primary: unknown, fallback: unknown) {
  const value = typeof primary === "string" && primary ? primary : fallback;
  return typeof value === "string" && value ? value : new Date(0).toISOString();
}

async function activeSessions(computerId: string, kind?: ClientKind) {
  const pb = await getAdminPocketBase();
  const cutoff = pocketBaseDate(new Date(Date.now() - PRESENCE_TIMEOUT_MS));
  const kindFilter = kind ? " && kind = {:kind}" : "";
  const filterParams: Record<string, string> = { computerId, cutoff };

  if (kind) {
    filterParams.kind = kind;
  }

  const records = await pb.collection("receiver_sessions").getFullList<PbRecord>({
    filter: pb.filter(`computerId = {:computerId} && lastSeen >= {:cutoff}${kindFilter}`, filterParams),
  });

  return records.map(pbSession);
}

function pocketBaseDate(date: Date) {
  return date.toISOString().replace("T", " ");
}

async function withPresence(computer: Computer): Promise<ComputerWithPresence> {
  const [browserSessions, notifierSessions] = await Promise.all([
    activeSessions(computer.id, "browser"),
    activeSessions(computer.id, "windows-notifier"),
  ]);
  const lastSeen = [...browserSessions, ...notifierSessions]
    .map((session) => session.lastSeen)
    .sort()
    .at(-1) ?? null;

  return {
    ...computer,
    online: browserSessions.length > 0,
    notifierOnline: notifierSessions.length > 0,
    lastSeen,
  };
}

async function audit(computer: Computer, action: AuditAction, changedFields: ComputerAuditEvent["changedFields"]) {
  const pb = await getAdminPocketBase();
  await pb.collection("computer_audit_events").create({
    computerId: computer.id,
    action,
    changedFields,
    snapshot: computer,
  });
}

export async function getPocketBaseSnapshot(): Promise<AppSnapshot> {
  const [computers, messages, audits] = await Promise.all([
    listPocketBaseComputers(),
    listPocketBaseMessages(),
    listPocketBaseAudits(),
  ]);

  return { computers, messages, audits };
}

export async function listPocketBaseComputers() {
  const pb = await getAdminPocketBase();
  const records = await pb.collection("computers").getFullList<PbRecord>({ sort: "alias" });
  return Promise.all(records.map((record) => withPresence(pbComputer(record))));
}

export async function getPocketBaseComputer(id: string) {
  const pb = await getAdminPocketBase();
  const record = await pb.collection("computers").getOne<PbRecord>(id);
  return withPresence(pbComputer(record));
}

export async function findPocketBaseActiveComputerByIp(ipAddress: string) {
  const pb = await getAdminPocketBase();
  const record = await pb.collection("computers").getFirstListItem<PbRecord>(
    pb.filter("ipAddress = {:ipAddress} && active = true", { ipAddress }),
  );
  return withPresence(pbComputer(record));
}

export async function createPocketBaseComputer(input: { ipAddress?: unknown; alias?: unknown; sector?: unknown }) {
  const pb = await getAdminPocketBase();
  const valid = validateComputerInput(input);

  try {
    await pb.collection("computers").getFirstListItem(pb.filter("ipAddress = {:ipAddress}", { ipAddress: valid.ipAddress }));
    throw new Error("Ya existe una computadora registrada con esa IP.");
  } catch (error) {
    if (error instanceof Error && !error.message.includes("wasn't found")) {
      throw error;
    }
  }

  const record = await pb.collection("computers").create<PbRecord>({ ...valid, active: true });
  const computer = pbComputer(record);
  await audit(computer, "created", {});
  return withPresence(computer);
}

export async function updatePocketBaseComputer(
  computerId: string,
  input: { ipAddress?: unknown; alias?: unknown; sector?: unknown; active?: unknown },
) {
  const pb = await getAdminPocketBase();
  const current = pbComputer(await pb.collection("computers").getOne<PbRecord>(computerId));
  const valid = validateComputerInput({
    ipAddress: input.ipAddress ?? current.ipAddress,
    alias: input.alias ?? current.alias,
    sector: input.sector ?? current.sector,
  });
  const active = typeof input.active === "boolean" ? input.active : current.active;
  const updated = pbComputer(
    await pb.collection("computers").update<PbRecord>(computerId, {
      ...valid,
      active,
    }),
  );
  const changedFields: ComputerAuditEvent["changedFields"] = {};

  for (const key of ["ipAddress", "alias", "sector", "active"] as const) {
    if (current[key] !== updated[key]) {
      changedFields[key] = { from: current[key], to: updated[key] };
    }
  }

  if (Object.keys(changedFields).length > 0) {
    const action = current.active !== updated.active ? (updated.active ? "activated" : "deactivated") : "updated";
    await audit(updated, action, changedFields);
  }

  return withPresence(updated);
}

export async function pocketBaseHeartbeat(input: { ipAddress: string; kind: ClientKind }) {
  const pb = await getAdminPocketBase();
  let computer: ComputerWithPresence | null = null;

  try {
    computer = await findPocketBaseActiveComputerByIp(input.ipAddress);
  } catch {
    return { computer: null };
  }

  const timestamp = new Date().toISOString();

  try {
    const existing = await pb.collection("receiver_sessions").getFirstListItem<PbRecord>(
      pb.filter("computerId = {:computerId} && ipAddress = {:ipAddress} && kind = {:kind}", {
        computerId: computer.id,
        ipAddress: input.ipAddress,
        kind: input.kind,
      }),
    );
    await pb.collection("receiver_sessions").update(existing.id, { lastSeen: timestamp });
  } catch {
    await pb.collection("receiver_sessions").create({
      computerId: computer.id,
      ipAddress: input.ipAddress,
      kind: input.kind,
      lastSeen: timestamp,
    });
  }

  const pending = await pb.collection("messages").getFullList<PbRecord>({
    filter: pb.filter("computerId = {:computerId} && senderSide = 'mesa' && state = 'sent'", {
      computerId: computer.id,
    }),
  });

  await Promise.all(pending.map((message) => pb.collection("messages").update(message.id, { state: "received" })));

  return { computer: await getPocketBaseComputer(computer.id) };
}

export async function listPocketBaseMessages(computerId?: string) {
  const pb = await getAdminPocketBase();
  const records = await pb.collection("messages").getFullList<PbRecord>({
    filter: computerId ? pb.filter("computerId = {:computerId}", { computerId }) : "",
  });
  return sortByCreated(records.map(pbMessage));
}

export async function sendPocketBaseMessage(input: { computerId?: unknown; senderSide?: unknown; text?: unknown }) {
  const pb = await getAdminPocketBase();
  const computerId = typeof input.computerId === "string" ? input.computerId : "";
  const senderSide = input.senderSide === "computer" ? "computer" : "mesa";
  const text = validateMessageText(input.text);
  const computer = pbComputer(await pb.collection("computers").getOne<PbRecord>(computerId));

  if (!computer.active) {
    throw new Error("Selecciona una computadora activa.");
  }

  const hasRecipient = senderSide === "mesa" ? (await activeSessions(computerId)).length > 0 : true;
  return pbMessage(
    await pb.collection("messages").create<PbRecord>({
      computerId,
      senderSide,
      text,
      state: hasRecipient ? "received" : "sent",
    }),
  );
}

export async function markPocketBaseMessageRead(messageId: string) {
  const pb = await getAdminPocketBase();
  return pbMessage(await pb.collection("messages").update<PbRecord>(messageId, { state: "read" }));
}

export async function listPocketBaseAudits(computerId?: string) {
  const pb = await getAdminPocketBase();
  const records = await pb.collection("computer_audit_events").getFullList<PbRecord>({
    filter: computerId ? pb.filter("computerId = {:computerId}", { computerId }) : "",
  });
  return sortByCreated(records.map(pbAudit)).reverse();
}
