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
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import {
  createPocketBaseComputer,
  findPocketBaseActiveComputerByIp,
  getPocketBaseComputer,
  getPocketBaseSnapshot,
  listPocketBaseAudits,
  listPocketBaseComputers,
  listPocketBaseMessages,
  markPocketBaseMessageRead,
  pocketBaseHeartbeat,
  sendPocketBaseMessage,
  updatePocketBaseComputer,
} from "./pocketbase-store";
import { isPocketBaseUnavailable } from "./pocketbase-server";
import { validateComputerInput, validateMessageText } from "./validation";

const PRESENCE_TIMEOUT_MS = 45_000;

type StoreState = {
  computers: Computer[];
  audits: ComputerAuditEvent[];
  sessions: ReceiverSession[];
  messages: LocalMessage[];
};

const globalStore = globalThis as typeof globalThis & {
  __appChatStore?: StoreState;
};
const storeFile = process.env.APP_CHAT_STORE_FILE ?? ".data/store.json";

function now() {
  return new Date().toISOString();
}

function id(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function initialState(): StoreState {
  const created = now();
  const computers: Computer[] = [
    {
      id: "cmp_caja_1",
      ipAddress: "192.168.0.21",
      alias: "Caja 1",
      sector: "Atencion",
      active: true,
      created,
      updated: created,
    },
    {
      id: "cmp_oficina",
      ipAddress: "192.168.0.32",
      alias: "Oficina",
      sector: "Administracion",
      active: true,
      created,
      updated: created,
    },
    {
      id: "cmp_local",
      ipAddress: "127.0.0.1",
      alias: "Equipo local",
      sector: "Pruebas",
      active: true,
      created,
      updated: created,
    },
  ];

  return {
    computers,
    audits: computers.map((computer) => ({
      id: id("aud"),
      computerId: computer.id,
      action: "created",
      changedFields: {},
      snapshot: computer,
      created,
    })),
    sessions: [],
    messages: [],
  };
}

function normalizeState(input: Partial<StoreState> | null | undefined): StoreState {
  const fallback = initialState();

  return {
    computers: Array.isArray(input?.computers) ? input.computers : fallback.computers,
    audits: Array.isArray(input?.audits) ? input.audits : fallback.audits,
    sessions: Array.isArray(input?.sessions) ? input.sessions : [],
    messages: Array.isArray(input?.messages) ? input.messages : [],
  };
}

function readPersistedState() {
  if (!existsSync(storeFile)) {
    return initialState();
  }

  try {
    return normalizeState(JSON.parse(readFileSync(storeFile, "utf8")) as Partial<StoreState>);
  } catch {
    return initialState();
  }
}

function persistState() {
  const store = globalStore.__appChatStore;

  if (!store) {
    return;
  }

  mkdirSync(storeFile.replace(/[\\/][^\\/]+$/, "") || ".", { recursive: true });
  const temporaryFile = `${storeFile}.${process.pid}.tmp`;
  writeFileSync(temporaryFile, JSON.stringify(store, null, 2));
  renameSync(temporaryFile, storeFile);
}

function state() {
  globalStore.__appChatStore ??= readPersistedState();
  return globalStore.__appChatStore;
}

function activeSessions(computerId: string, kind?: ClientKind) {
  const cutoff = Date.now() - PRESENCE_TIMEOUT_MS;
  return state().sessions.filter((session) => {
    const recent = new Date(session.lastSeen).getTime() >= cutoff;
    const sameKind = kind ? session.kind === kind : true;
    return session.computerId === computerId && recent && sameKind;
  });
}

function withPresence(computer: Computer): ComputerWithPresence {
  const browserSessions = activeSessions(computer.id, "browser");
  const notifierSessions = activeSessions(computer.id, "windows-notifier");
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

function audit(computer: Computer, action: AuditAction, changedFields: ComputerAuditEvent["changedFields"]) {
  state().audits.unshift({
    id: id("aud"),
    computerId: computer.id,
    action,
    changedFields,
    snapshot: computer,
    created: now(),
  });
}

function saveFallbackState() {
  persistState();
}

export async function getSnapshot(): Promise<AppSnapshot> {
  try {
    return await getPocketBaseSnapshot();
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  return {
    computers: state().computers.map(withPresence),
    messages: [...state().messages].sort((a, b) => a.created.localeCompare(b.created)),
    audits: [...state().audits].sort((a, b) => b.created.localeCompare(a.created)),
  };
}

export async function listComputers() {
  try {
    return await listPocketBaseComputers();
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  return state().computers.map(withPresence).sort((a, b) => a.alias.localeCompare(b.alias));
}

export async function getComputer(id: string) {
  try {
    return await getPocketBaseComputer(id);
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  const computer = state().computers.find((item) => item.id === id);
  return computer ? withPresence(computer) : null;
}

export async function findActiveComputerByIp(ipAddress: string) {
  try {
    return await findPocketBaseActiveComputerByIp(ipAddress);
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  const computer = state().computers.find((item) => item.active && item.ipAddress === ipAddress);
  return computer ? withPresence(computer) : null;
}

export async function createComputer(input: { ipAddress?: unknown; alias?: unknown; sector?: unknown }) {
  try {
    return await createPocketBaseComputer(input);
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  const valid = validateComputerInput(input);
  const duplicate = state().computers.find((computer) => computer.ipAddress === valid.ipAddress);

  if (duplicate) {
    throw new Error("Ya existe una computadora registrada con esa IP.");
  }

  const created = now();
  const computer: Computer = {
    id: id("cmp"),
    ...valid,
    active: true,
    created,
    updated: created,
  };

  state().computers.push(computer);
  audit(computer, "created", {});
  saveFallbackState();
  return withPresence(computer);
}

export async function updateComputer(
  computerId: string,
  input: { ipAddress?: unknown; alias?: unknown; sector?: unknown; active?: unknown },
) {
  try {
    return await updatePocketBaseComputer(computerId, input);
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  const store = state();
  const index = store.computers.findIndex((computer) => computer.id === computerId);

  if (index === -1) {
    throw new Error("Computadora no encontrada.");
  }

  const current = store.computers[index];
  const valid = validateComputerInput({
    ipAddress: input.ipAddress ?? current.ipAddress,
    alias: input.alias ?? current.alias,
    sector: input.sector ?? current.sector,
  });
  const active = typeof input.active === "boolean" ? input.active : current.active;
  const duplicate = store.computers.find(
    (computer) => computer.id !== current.id && computer.ipAddress === valid.ipAddress,
  );

  if (duplicate) {
    throw new Error("Ya existe otra computadora registrada con esa IP.");
  }

  const updated: Computer = {
    ...current,
    ...valid,
    active,
    updated: now(),
  };
  const changedFields: ComputerAuditEvent["changedFields"] = {};

  for (const key of ["ipAddress", "alias", "sector", "active"] as const) {
    if (current[key] !== updated[key]) {
      changedFields[key] = { from: current[key], to: updated[key] };
    }
  }

  store.computers[index] = updated;

  if (Object.keys(changedFields).length > 0) {
    const action = current.active !== updated.active ? (updated.active ? "activated" : "deactivated") : "updated";
    audit(updated, action, changedFields);
  }

  saveFallbackState();
  return withPresence(updated);
}

export async function heartbeat(input: { ipAddress: string; kind: ClientKind }) {
  try {
    return await pocketBaseHeartbeat(input);
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  const computer = state().computers.find((item) => item.active && item.ipAddress === input.ipAddress);

  if (!computer) {
    return { computer: null };
  }

  const store = state();
  const existing = store.sessions.find(
    (session) => session.computerId === computer.id && session.ipAddress === input.ipAddress && session.kind === input.kind,
  );
  const timestamp = now();

  if (existing) {
    existing.lastSeen = timestamp;
  } else {
    store.sessions.push({
      id: id("ses"),
      computerId: computer.id,
      ipAddress: input.ipAddress,
      kind: input.kind,
      created: timestamp,
      lastSeen: timestamp,
    });
  }

  for (const message of store.messages) {
    if (message.computerId === computer.id && message.senderSide === "mesa" && message.state === "sent") {
      message.state = "received";
      message.updated = timestamp;
    }
  }

  saveFallbackState();
  return { computer: await getComputer(computer.id) };
}

export async function listMessages(computerId?: string) {
  try {
    return await listPocketBaseMessages(computerId);
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  return state().messages
    .filter((message) => (computerId ? message.computerId === computerId : true))
    .sort((a, b) => a.created.localeCompare(b.created));
}

export async function sendMessage(input: { computerId?: unknown; senderSide?: unknown; text?: unknown }) {
  try {
    return await sendPocketBaseMessage(input);
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  const computerId = typeof input.computerId === "string" ? input.computerId : "";
  const senderSide = input.senderSide === "computer" ? "computer" : "mesa";
  const text = validateMessageText(input.text);
  const computer = state().computers.find((item) => item.id === computerId && item.active);

  if (!computer) {
    throw new Error("Selecciona una computadora activa.");
  }

  const timestamp = now();
  const hasRecipient = senderSide === "mesa" ? activeSessions(computerId).length > 0 : true;
  const message: LocalMessage = {
    id: id("msg"),
    computerId,
    senderSide: senderSide as SenderSide,
    text,
    state: hasRecipient ? "received" : "sent",
    created: timestamp,
    updated: timestamp,
  };

  state().messages.push(message);
  saveFallbackState();
  return message;
}

export async function markMessageRead(messageId: string) {
  try {
    return await markPocketBaseMessageRead(messageId);
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  const message = state().messages.find((item) => item.id === messageId);

  if (!message) {
    throw new Error("Mensaje no encontrado.");
  }

  message.state = "read";
  message.updated = now();
  saveFallbackState();
  return message;
}

export async function listAudits(computerId?: string) {
  try {
    return await listPocketBaseAudits(computerId);
  } catch (error) {
    if (!isPocketBaseUnavailable(error)) {
      throw error;
    }
  }

  return state().audits
    .filter((auditEvent) => (computerId ? auditEvent.computerId === computerId : true))
    .sort((a, b) => b.created.localeCompare(a.created));
}
