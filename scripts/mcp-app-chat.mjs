import nextEnv from "@next/env";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import PocketBase from "pocketbase";
import { z } from "zod";

const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd());

const server = new McpServer({
  name: "mcp-app-chat",
  version: "1.0.0",
});

function text(data) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function failure(error) {
  const message = error instanceof Error ? error.message : String(error);
  return { isError: true, content: [{ type: "text", text: message }] };
}

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Falta configurar ${name}.`);
  return value;
}

let pocketBase;

async function adminPocketBase() {
  if (!pocketBase) {
    pocketBase = new PocketBase(requiredEnv("NEXT_PUBLIC_POCKETBASE_URL"));
    pocketBase.autoCancellation(false);
  }

  if (!pocketBase.authStore.isValid || !pocketBase.authStore.isSuperuser) {
    await pocketBase.collection("_superusers").authWithPassword(
      requiredEnv("POCKETBASE_ADMIN_EMAIL"),
      requiredEnv("POCKETBASE_ADMIN_PASSWORD"),
    );
  }

  return pocketBase;
}

function toComputer(record) {
  return {
    id: record.id,
    ipAddress: record.ipAddress,
    alias: record.alias,
    sector: record.sector,
    active: record.active,
    created: record.created,
    updated: record.updated,
  };
}

function collection(name, fields, indexes = []) {
  return { name, type: "base", system: false, listRule: "", viewRule: "", createRule: "", updateRule: "", deleteRule: "", fields, indexes };
}

function baseField(name, type, required) {
  return { name, type, system: false, hidden: false, presentable: false, required };
}

function textField(name, required) {
  return { ...baseField(name, "text", required), min: 0, max: 0, pattern: "" };
}

function boolField(name, required) {
  return baseField(name, "bool", required);
}

function dateField(name, required) {
  return { ...baseField(name, "date", required), min: "", max: "" };
}

function jsonField(name, required) {
  return { ...baseField(name, "json", required), maxSize: 0 };
}

function selectField(name, values, required) {
  return { ...baseField(name, "select", required), maxSelect: 1, values };
}

function schema() {
  return [
    collection("computers", [textField("ipAddress", true), textField("alias", true), textField("sector", false), boolField("active", true)], ["CREATE UNIQUE INDEX idx_computers_ipAddress ON computers (ipAddress)"]),
    collection("computer_audit_events", [textField("computerId", true), selectField("action", ["created", "updated", "activated", "deactivated"], true), jsonField("changedFields", false), jsonField("snapshot", false)]),
    collection("receiver_sessions", [textField("computerId", true), textField("ipAddress", true), selectField("kind", ["browser", "windows-notifier"], true), dateField("lastSeen", true)], ["CREATE INDEX idx_receiver_sessions_computer ON receiver_sessions (computerId)"]),
    collection("messages", [textField("computerId", true), selectField("senderSide", ["mesa", "computer"], true), textField("text", true), selectField("state", ["sent", "received", "read"], true)]),
  ];
}

server.tool("pocketbase_status", "Comprueba la conexión y muestra las colecciones de PocketBase.", async () => {
  try {
    const pb = await adminPocketBase();
    const [health, collections] = await Promise.all([pb.health.check(), pb.collections.getFullList()]);
    return text({ healthy: true, health, collections: collections.map((item) => ({ id: item.id, name: item.name, type: item.type })) });
  } catch (error) {
    return failure(error);
  }
});

server.tool("list_computers", "Lista las computadoras registradas.", async () => {
  try {
    const pb = await adminPocketBase();
    return text((await pb.collection("computers").getFullList({ sort: "alias" })).map(toComputer));
  } catch (error) {
    return failure(error);
  }
});

server.tool("create_computer", "Registra una computadora activa y crea su evento de auditoría.", {
  ipAddress: z.string().min(1).describe("Dirección IP de la computadora."),
  alias: z.string().min(1).describe("Nombre visible de la computadora."),
  sector: z.string().optional().describe("Sector o área de la computadora."),
}, async ({ ipAddress, alias, sector = "" }) => {
  try {
    const pb = await adminPocketBase();
    const created = await pb.collection("computers").create({ ipAddress, alias, sector, active: true });
    await pb.collection("computer_audit_events").create({ computerId: created.id, action: "created", changedFields: {}, snapshot: toComputer(created) });
    return text(toComputer(created));
  } catch (error) {
    return failure(error);
  }
});

server.tool("update_computer", "Actualiza los datos o estado activo de una computadora y registra la auditoría.", {
  computerId: z.string().min(1),
  ipAddress: z.string().min(1).optional(),
  alias: z.string().min(1).optional(),
  sector: z.string().optional(),
  active: z.boolean().optional(),
}, async ({ computerId, ...changes }) => {
  try {
    const pb = await adminPocketBase();
    const current = await pb.collection("computers").getOne(computerId);
    const payload = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));
    if (Object.keys(payload).length === 0) throw new Error("Indica al menos un campo para actualizar.");
    const updated = await pb.collection("computers").update(computerId, payload);
    const changedFields = Object.fromEntries(Object.keys(payload).filter((key) => current[key] !== updated[key]).map((key) => [key, { from: current[key], to: updated[key] }]));
    if (Object.keys(changedFields).length > 0) {
      const action = Object.hasOwn(changedFields, "active") ? (updated.active ? "activated" : "deactivated") : "updated";
      await pb.collection("computer_audit_events").create({ computerId, action, changedFields, snapshot: toComputer(updated) });
    }
    return text(toComputer(updated));
  } catch (error) {
    return failure(error);
  }
});

server.tool("list_messages", "Lista mensajes, opcionalmente filtrados por computadora.", {
  computerId: z.string().min(1).optional(),
}, async ({ computerId }) => {
  try {
    const pb = await adminPocketBase();
    const options = computerId ? { filter: `computerId = '${computerId.replaceAll("'", "\\'")}'`, sort: "created" } : { sort: "created" };
    return text(await pb.collection("messages").getFullList(options));
  } catch (error) {
    return failure(error);
  }
});

server.tool("send_message", "Envía un mensaje a una computadora activa.", {
  computerId: z.string().min(1),
  text: z.string().trim().min(1).max(2000),
}, async ({ computerId, text: messageText }) => {
  try {
    const pb = await adminPocketBase();
    const computer = await pb.collection("computers").getOne(computerId);
    if (!computer.active) throw new Error("La computadora está inactiva.");
    const message = await pb.collection("messages").create({ computerId, senderSide: "mesa", text: messageText, state: "sent" });
    return text(message);
  } catch (error) {
    return failure(error);
  }
});

server.tool("mark_message_read", "Marca un mensaje como leído.", {
  messageId: z.string().min(1),
}, async ({ messageId }) => {
  try {
    const pb = await adminPocketBase();
    return text(await pb.collection("messages").update(messageId, { state: "read" }));
  } catch (error) {
    return failure(error);
  }
});

server.tool("list_audit_events", "Lista eventos de auditoría, opcionalmente filtrados por computadora.", {
  computerId: z.string().min(1).optional(),
}, async ({ computerId }) => {
  try {
    const pb = await adminPocketBase();
    const options = computerId ? { filter: `computerId = '${computerId.replaceAll("'", "\\'")}'`, sort: "-created" } : { sort: "-created" };
    return text(await pb.collection("computer_audit_events").getFullList(options));
  } catch (error) {
    return failure(error);
  }
});

server.tool("ensure_pocketbase_schema", "Crea o actualiza el esquema requerido por App Chat sin borrar registros existentes.", async () => {
  try {
    const pb = await adminPocketBase();
    await pb.collections.import(schema(), false);
    return text({ ready: true, collections: schema().map((item) => item.name) });
  } catch (error) {
    return failure(error);
  }
});

await server.connect(new StdioServerTransport());
