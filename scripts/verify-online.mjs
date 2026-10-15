import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
const origin = "https://chat.catamarca.io";
const worker = await fetch(`${origin}/sw.js`, { cache: "no-store" });
if (!worker.ok || !(await worker.text()).includes('addEventListener("push"')) throw new Error("La versión con Web Push aún no está publicada.");
console.log("Service worker publicado: OK");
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
} finally {
  await fetch(`${origin}/api/auth/session`, { method: "DELETE", headers: { Cookie: cookie, Origin: origin } });
}
