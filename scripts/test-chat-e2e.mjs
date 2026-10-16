// Runs the compiled application against an isolated in-memory database.
// Pass --preview to keep running for browser checks; Ctrl+C stops both servers.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chatPocketBase } from "../tests/fixtures/chat-pocketbase.mjs";

const fixture = chatPocketBase();
await new Promise((resolve) => fixture.server.listen(8099, "127.0.0.1", resolve));
const origin = "http://localhost:3100";
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3100", "-H", "127.0.0.1"], {
  stdio: "inherit",
  env: { ...process.env, POCKETBASE_URL: "http://127.0.0.1:8099", POCKETBASE_ADMIN_EMAIL: "fixture@prueba.test", POCKETBASE_ADMIN_PASSWORD: "fixture-only", NEXT_PUBLIC_APP_URL: origin, VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "", VAPID_SUBJECT: "" },
});
const stop = () => { child.kill(); fixture.server.closeAllConnections(); fixture.server.close(); };
process.once("SIGINT", () => { stop(); process.exit(0); });
process.once("SIGTERM", () => { stop(); process.exit(0); });
child.once("exit", () => { fixture.server.closeAllConnections(); fixture.server.close(); });

async function api(path, cookie, method = "GET", body) {
  const response = await fetch(`${origin}/api${path}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { response, data: await response.json() };
}
async function login(email) {
  const { response } = await api("/auth/session", null, "POST", { email, password: "PruebaChat123" });
  assert.equal(response.status, 200);
  return response.headers.get("set-cookie").split(";")[0];
}
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { ready = (await fetch(origin)).ok; } catch { /* Wait for local startup. */ }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.equal(ready, true, "El servidor de prueba no inició");
  const mesa = await login(fixture.mesa.email);
  const employee = await login(fixture.employee.email);
  const outsider = await login("otro@prueba.test");
  const path = `/conversations/${fixture.conversation}`;
  const messages = async (cookie) => (await api(`${path}/messages`, cookie)).data.messages;
  assert.equal((await messages(mesa))[0].read, false);
  await messages(employee);
  assert.equal((await messages(mesa))[0].read, false, "Consultar no implica haber visto el mensaje");
  assert.equal((await api(`${path}/read`, null, "PATCH", { messageId: "aviso0000000001" })).response.status, 403);
  assert.equal((await api(`${path}/read`, outsider, "PATCH", { messageId: "aviso0000000001" })).response.status, 403);
  assert.equal((await api(`${path}/read`, employee, "PATCH", { messageId: "aviso0000000001" })).response.status, 200);
  assert.equal((await messages(mesa))[0].read, true);
  const next = await api(`${path}/messages`, mesa, "POST", { text: "Hay documentación para retirar." });
  assert.equal(next.response.status, 201);
  await api(`${path}/read`, employee, "PATCH", { messageId: "aviso0000000001" });
  assert.equal((await messages(mesa)).at(-1).read, false, "La lectura anterior no cubre avisos nuevos");
  const reply = await api(`${path}/messages`, employee, "POST", { text: "Ya voy." });
  assert.equal(reply.response.status, 201);
  assert.equal(reply.data.message.read, false);
  assert.equal((await messages(mesa)).at(-1).text, "Ya voy.");
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 10000);
  const events = await fetch(`${origin}/api${path}/events`, { headers: { Cookie: mesa }, signal: abort.signal });
  assert.equal(events.status, 200);
  const reader = events.body.getReader();
  const decoder = new TextDecoder();
  let received = "";
  while (!received.includes("event: ready")) received += decoder.decode((await reader.read()).value);
  await api(`${path}/read`, employee, "PATCH", { messageId: next.data.message.id });
  while (!received.includes("event: read")) received += decoder.decode((await reader.read()).value);
  assert.equal((await messages(mesa))[1].read, true);
  abort.abort(); clearTimeout(timeout);
  assert.equal((await api("/app-settings", employee, "PATCH", { displayName: "No permitido" })).response.status, 400);
  assert.equal((await api("/app-settings", mesa, "PATCH", { displayName: "Recepción de prueba" })).response.status, 200);
  assert.equal((await api("/app-settings")).data.settings.displayName, "Recepción de prueba");
  assert.equal((await api(`${path}/messages`, employee, "DELETE")).response.status, 403);
  assert.equal((await messages(mesa)).length, 3);
  if (!process.argv.includes("--preview")) {
    assert.equal((await api(`${path}/messages`, mesa, "DELETE")).response.status, 200);
    assert.equal((await messages(employee)).length, 0);
    assert.ok(fixture.data.conversation_members.every((member) => member.lastReadAt === ""));
  }
  console.log("E2E OK: cuentas separadas, autorización, Enviado/Leído y respuesta Ya voy persistida.");
  console.log("Realtime OK: suscripción y recibo de lectura recibidos por SSE.");
  console.log("Integración OK: nombre configurable y vaciado de historial restringidos al administrador.");
  if (process.argv.includes("--preview")) console.log(`Vista de prueba disponible en ${origin} (empleado@prueba.test / PruebaChat123). Sin datos de producción.`);
  else stop();
} catch (error) {
  console.error(error); stop(); process.exitCode = 1;
}
