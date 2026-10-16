import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
const origin = "https://chat.catamarca.io";
const worker = await fetch(`${origin}/sw.js`, { cache: "no-store" });
if (!worker.ok || !(await worker.text()).includes('addEventListener("push"')) throw new Error("La versión con Web Push aún no está publicada.");
console.log("Service worker publicado: OK");
const page = await fetch(origin, { cache: "no-store" });
const html = await page.text();
const chunks = [...new Set(html.match(/\/_next\/static\/chunks\/app\/page-[a-zA-Z0-9-]+\.js/g) ?? [])];
const sources = await Promise.all(chunks.map(async (path) => {
  const source = await (await fetch(`${origin}${path}`, { cache: "no-store" })).text();
  // The production minifier can encode accented characters as JS escapes.
  return source.replace(/\\x([0-9a-f]{2})|\\u([0-9a-f]{4})/gi, (_match, hex2, hex4) => String.fromCharCode(parseInt(hex2 ?? hex4, 16)));
}));
if (!page.ok || !sources.some((source) => source.includes("Ya voy") && source.includes("Leído") && source.includes("Seleccioná una conversación"))) throw new Error("La interfaz integrada aún no está publicada.");
console.log("Interfaz con Leído, Ya voy y ayuda de conversaciones: OK");
const unauthorized = await fetch(`${origin}/api/push`);
if (unauthorized.status !== 401) throw new Error("La ruta push no rechazó una sesión anónima.");
console.log("Ruta push requiere sesión: OK");
if (!process.env.CHAT_BOOTSTRAP_EMAIL || !process.env.CHAT_BOOTSTRAP_PASSWORD) throw new Error("Faltan credenciales de prueba del chat.");
const login = await fetch(`${origin}/api/auth/session`, {
  method: "POST", headers: { "Content-Type": "application/json", Origin: origin },
  body: JSON.stringify({ email: process.env.CHAT_BOOTSTRAP_EMAIL, password: process.env.CHAT_BOOTSTRAP_PASSWORD }),
});
if (!login.ok) throw new Error(`No se pudo iniciar sesión en el chat (HTTP ${login.status}).`);
const cookie = login.headers.get("set-cookie")?.split(";")[0];
if (!cookie) throw new Error("El servidor no emitió una cookie de sesión.");
try {
  const session = await login.json();
  if (!session.user?.active) throw new Error("La cuenta no está activa.");
  console.log("Inicio de sesión y cuenta activa: OK");
  const headers = { Cookie: cookie };
  const configuration = await fetch(`${origin}/api/push`, { headers });
  if (!configuration.ok || !(await configuration.json()).enabled) throw new Error("Las claves push no están habilitadas en el servidor.");
  console.log("Configuración Web Push habilitada: OK");
  const conversations = await fetch(`${origin}/api/conversations`, { headers });
  if (!conversations.ok) throw new Error(`No se pudo consultar conversaciones (HTTP ${conversations.status}).`);
  console.log("Consulta de conversaciones en PocketBase: OK");
  const settings = await fetch(`${origin}/api/app-settings`);
  if (!settings.ok || typeof (await settings.json()).settings?.displayName !== "string") throw new Error("No se publicó la configuración de la aplicación.");
  console.log("Configuración de nombre de aplicación: OK");
  const first = (await conversations.json()).conversations?.[0];
  if (first) {
    const history = await fetch(`${origin}/api/conversations/${first.id}/messages`, { headers });
    if (!history.ok || !(await history.json()).messages.every((message) => typeof message.read === "boolean")) throw new Error("No se pudo consultar el estado de lectura.");
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 10000);
    try {
      const events = await fetch(`${origin}/api/conversations/${first.id}/events`, { headers, signal: abort.signal });
      if (!events.ok) throw new Error("La conexión de eventos fue rechazada.");
      const reader = events.body.getReader();
      let received = "";
      const decoder = new TextDecoder();
      while (!received.includes("event: ready")) {
        const chunk = await reader.read();
        if (chunk.done) throw new Error("La conexión se cerró antes de confirmar suscripciones.");
        received += decoder.decode(chunk.value);
      }
      console.log("Consulta de lectura y conexión realtime: OK (sin marcar mensajes ni enviar avisos)");
    } finally { clearTimeout(timeout); abort.abort(); }
  }
} finally {
  await fetch(`${origin}/api/auth/session`, { method: "DELETE", headers: { Cookie: cookie, Origin: origin } });
}
