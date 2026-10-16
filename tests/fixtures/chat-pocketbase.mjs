// Isolated, in-memory PocketBase fixture. Never connects to production.
import { createServer } from "node:http";

export function chatPocketBase() {
  const mesa = { id: "mesatest0000001", email: "mesa@prueba.test", name: "Mesa de Entrada · Prueba", active: true, admin: true, collectionName: "users" };
  const employee = { id: "empleadotest001", email: "empleado@prueba.test", name: "Empleado de prueba", active: true, admin: false, collectionName: "users" };
  const outsider = { ...employee, id: "outsidertest001", email: "otro@prueba.test" };
  const conversation = "chatprueba00001";
  const data = {
    users: [mesa, employee, outsider], invitations: [],
    app_settings: [{ id: "settingsprueba1", settingKey: "primary", displayName: "Mesa de Entrada" }],
    conversations: [{ id: conversation, type: "direct", lastMessageAt: "2026-10-16 10:00:00.000Z" }],
    conversation_members: [mesa, employee].map((user, index) => ({ id: `miembroprueba00${index}`, conversationId: conversation, userId: user.id, lastReadAt: "" })),
    messages: [{ id: "aviso0000000001", conversationId: conversation, senderId: mesa.id, text: "Tenés una visita en Mesa de Entrada.", created: "2026-10-16 10:00:00.000Z" }],
  };
  const streams = new Set();
  let sequence = 1;
  const token = (record) => `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from(JSON.stringify({ id: record.id, exp: Math.floor(Date.now() / 1000) + 3600, collectionId: record.collectionName === "_superusers" ? "_pb_superusers_auth_" : "_pb_users_auth_", type: "auth" })).toString("base64url")}.test`;
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    const json = (body, status = 200) => { response.writeHead(status, { "Content-Type": "application/json" }); response.end(JSON.stringify(body)); };
    if (url.pathname === "/api/realtime") {
      if (request.method === "GET") {
        response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
        response.write('id: test-client\nevent: PB_CONNECT\ndata: {"clientId":"test-client"}\n\n');
        streams.add(response); response.on("close", () => streams.delete(response));
      } else json({});
      return;
    }
    let body = {};
    if (["POST", "PATCH"].includes(request.method)) {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
    }
    const match = url.pathname.match(/^\/api\/collections\/([^/]+)\/(auth-with-password|auth-refresh|records)(?:\/([^/]+))?$/);
    if (!match) return json({ message: "Not found" }, 404);
    const [, name, action, id] = match;
    if (action.startsWith("auth")) {
      const claims = (() => { try { return JSON.parse(Buffer.from((request.headers.authorization ?? "").split(".")[1], "base64url").toString()); } catch { return {}; } })();
      const record = name === "_superusers" ? { id: "superusertest01", collectionName: "_superusers" } : data.users.find((user) => action === "auth-refresh" ? user.id === claims.id : user.email === body.identity && body.password === "PruebaChat123");
      return record ? json({ token: token(record), record }) : json({ message: "Invalid credentials" }, 400);
    }
    const records = data[name];
    if (!records) return json({ message: "Not found" }, 404);
    if (request.method === "GET") {
      if (id) return records.find((item) => item.id === id) ? json(records.find((item) => item.id === id)) : json({ message: "Not found" }, 404);
      const filter = url.searchParams.get("filter") ?? "";
      const predicates = [...filter.matchAll(/(\w+)\s*(!=|=)\s*(?:"([^"]*)"|'([^']*)'|(true|false))/g)];
      const filtered = records.filter((item) => predicates.every(([, key, operator, double, single, bool]) => {
        const value = bool ? bool === "true" : double ?? single;
        return operator === "=" ? item[key] === value : item[key] !== value;
      }));
      return json({ page: 1, perPage: 500, totalItems: filtered.length, totalPages: 1, items: filtered });
    }
    const record = request.method === "POST" ? { ...body, id: `mensaje${String(++sequence).padStart(8, "0")}`, created: new Date().toISOString().replace("T", " ") } : records.find((item) => item.id === id);
    if (!record) return json({ message: "Not found" }, 404);
    if (request.method === "POST") records.push(record);
    else if (request.method === "DELETE") records.splice(records.indexOf(record), 1);
    else Object.assign(record, body);
    for (const stream of streams) stream.write(`event: ${name}/*\ndata: ${JSON.stringify({ action: request.method === "POST" ? "create" : request.method === "DELETE" ? "delete" : "update", record })}\n\n`);
    json(record);
  });
  return { server, conversation, mesa, employee, data };
}
