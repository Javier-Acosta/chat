import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function worker(windows = []) {
  const listeners = new Map();
  const notices = [];
  const opened = [];
  vm.runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
    URL,
    self: {
      location: { origin: "https://chat.catamarca.io" },
      addEventListener: (name, handler) => listeners.set(name, handler),
      registration: { showNotification: async (title, options) => notices.push({ title, options }) },
      clients: { matchAll: async () => windows, openWindow: async (path) => opened.push(path) },
    },
  });
  return { listeners, notices, opened };
}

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
