import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function worker(windows = []) {
  const listeners = new Map();
  const notices = [];
  const opened = [];
  let skippedWaiting = false;
  vm.runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
    URL,
    self: {
      location: { origin: "https://chat.catamarca.io" },
      addEventListener: (name, handler) => listeners.set(name, handler),
      skipWaiting: async () => { skippedWaiting = true; },
      registration: { showNotification: async (title, options) => notices.push({ title, options }) },
      clients: { matchAll: async () => windows, openWindow: async (path) => opened.push(path) },
    },
  });
  return { listeners, notices, opened, skippedWaiting: () => skippedWaiting };
}

test("activa la corrección sin esperar que se cierren las pestañas del chat", async () => {
  const { listeners, skippedWaiting } = worker();
  let pending;
  listeners.get("install")({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(skippedWaiting(), true);
});

test("solicita una alerta nueva para tres mensajes consecutivos de la misma conversación", async () => {
  const { listeners, notices } = worker();
  for (let index = 0; index < 3; index += 1) {
    let pending;
    listeners.get("push")({ data: { json: () => ({ conversationId: "same-conversation" }) }, waitUntil: (promise) => { pending = promise; } });
    await pending;
  }
  assert.equal(notices.length, 3);
  for (const notice of notices) {
    assert.equal(notice.options.tag, "same-conversation");
    assert.equal(notice.options.renotify, true);
  }
});

test("usa una etiqueta no vacía al volver a alertar sin datos de conversación", async () => {
  const { listeners, notices } = worker();
  let pending;
  listeners.get("push")({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(notices[0].options.tag, "chat");
  assert.equal(notices[0].options.renotify, true);
});

test("el worker muestra el aviso push y abre el chat sin confiar en URLs recibidas", async () => {
  const { listeners, notices, opened } = worker();
  let pending;
  listeners.get("push")({ data: { json: () => ({ title: "Mesa", body: "Nuevo mensaje", conversationId: "a", url: "https://attacker.test" }) }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(notices[0].options.data.url, "/");
  listeners.get("notificationclick")({ notification: { close() {} }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.deepEqual(opened, ["/"]);
});

test("reutiliza una ventana abierta del mismo origen", async () => {
  let focused = false;
  const { listeners, opened } = worker([{ url: "https://chat.catamarca.io/", focus: async () => { focused = true; } }]);
  let pending;
  listeners.get("notificationclick")({ notification: { close() {} }, waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.equal(focused, true);
  assert.equal(opened.length, 0);
});
