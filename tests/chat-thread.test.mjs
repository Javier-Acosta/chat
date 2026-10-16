import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = ts.transpileModule(readFileSync(new URL("../app/ui/chat-thread.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;
const tick = () => new Promise((resolve) => setImmediate(resolve));
const incoming = { id: "m1", conversationId: "chat", senderId: "mesa", text: "Tenés una visita", created: "2026-10-16T10:00:00.000Z", read: false };

// Exercise the component's handlers with controlled hook state, API and viewport.
function harness({ admin = false, messages = [incoming], hidden = false, focused = true, inView = true, fail = false, hold = false } = {}) {
  const calls = [];
  const state = [messages, "Borrador sin enviar", "", true, false];
  let hook = 0;
  let ref = 0;
  const list = {
    scrollTop: 0, scrollHeight: 200,
    getBoundingClientRect: () => ({ top: 0, bottom: 200 }),
    querySelectorAll: () => [{ dataset: { incomingId: "m1" }, getBoundingClientRect: () => ({ bottom: inView ? 100 : 300 }) }],
  };
  const exports = {};
  vm.runInNewContext(source, {
    exports, Date, Error,
    document: { visibilityState: hidden ? "hidden" : "visible", hasFocus: () => focused },
    require: (name) => {
      if (name === "react") return {
        useState: () => { const index = hook++; return [state[index], (value) => { state[index] = typeof value === "function" ? value(state[index]) : value; }]; },
        useRef: (value) => ({ current: ref++ === 0 ? list : value }),
        useCallback: (fn) => fn,
        useEffect() {},
        useLayoutEffect: (fn) => fn(),
      };
      if (name === "@/lib/chat-receipts") return { messageTime: Date.parse };
      if (name === "./chat-api") return { api: async (url, options) => {
        calls.push({ url, ...options });
        if (fail) throw new Error("Error de prueba");
        if (hold) return new Promise(() => {});
        return { message: { ...incoming, id: "reply", senderId: "employee", text: "Ya voy." } };
      } };
      return require(name);
    },
  });
  const tree = exports.ChatThread({ conversation: { id: "chat", otherUser: { name: "Mesa de Entrada" } }, user: { id: admin ? "mesa" : "employee", admin }, appName: "Mesa de Entrada" });
  const elements = [];
  function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    elements.push(node);
    walk(node.props?.children);
  }
  walk(tree);
  return { calls, state, elements, reply: elements.find((element) => element.type === "button" && element.props.children === "Ya voy") };
}

test("no marca leído un chat oculto, sin foco o desplazado fuera del aviso", async () => {
  for (const options of [{ hidden: true }, { focused: false }, { inView: false }]) {
    const { calls } = harness(options);
    await tick();
    assert.equal(calls.length, 0);
  }
});

test("la conversación visible confirma el ID mostrado, no una fecha del cliente", async () => {
  const { calls } = harness();
  await tick();
  assert.equal(calls[0].url, "/api/conversations/chat/read");
  assert.deepEqual(JSON.parse(calls[0].body), { messageId: "m1" });
});

test("Ya voy sólo se ofrece a empleados que recibieron un aviso", () => {
  assert.ok(harness().reply);
  assert.equal(harness({ admin: true }).reply, undefined);
  assert.equal(harness({ messages: [] }).reply, undefined);
});

test("Vaciar chat sólo se ofrece a Mesa de Entrada", () => {
  const findClear = (items) => items.find((element) => element.type === "button" && element.props.children === "Vaciar chat");
  assert.ok(findClear(harness({ admin: true }).elements));
  assert.equal(findClear(harness().elements), undefined);
});

test("la respuesta rápida persiste Ya voy y conserva el borrador", async () => {
  const { calls, state, reply } = harness({ focused: false });
  reply.props.onClick();
  await tick();
  assert.equal(calls[0].url, "/api/conversations/chat/messages");
  assert.equal(JSON.parse(calls[0].body).text, "Ya voy.");
  assert.equal(state[1], "Borrador sin enviar");
  assert.equal(state[0].at(-1).text, "Ya voy.");
});

test("un fallo permite reintentar sin perder el borrador ni agregar mensajes falsos", async () => {
  const { state, reply } = harness({ focused: false, fail: true });
  reply.props.onClick();
  await tick();
  assert.equal(state[1], "Borrador sin enviar");
  assert.equal(state[0].length, 1);
  assert.equal(state[2], "Error de prueba");
  assert.equal(state[4], false);
});

test("dos clics mientras el envío está pendiente generan una sola solicitud", async () => {
  const { calls, reply } = harness({ focused: false, hold: true });
  reply.props.onClick(); reply.props.onClick();
  await tick();
  assert.equal(calls.length, 1);
});
