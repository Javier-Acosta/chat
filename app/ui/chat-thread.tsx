"use client";

import { FormEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChatConversation, ChatMessage, ChatUser } from "@/lib/chat-types";
import { messageTime } from "@/lib/chat-receipts";
import { api } from "./chat-api";

export function ChatThread({ conversation, user, appName }: { conversation: ChatConversation; user: ChatUser; appName: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const sendingLock = useRef(false);
  const reading = useRef(false);
  const active = useRef(true);
  const refreshMessages = useRef<() => Promise<void>>(async () => {});
  const url = `/api/conversations/${conversation.id}`;

  useEffect(() => {
    active.current = true;
    let sequence = 0;
    const abort = new AbortController();
    const refresh = async () => {
      const request = ++sequence;
      try {
        const data = await api<{ messages: ChatMessage[] }>(`${url}/messages`, { signal: abort.signal });
        if (!abort.signal.aborted && request === sequence) setMessages(data.messages);
      } catch {
        if (!abort.signal.aborted) setNotice("No se pudo actualizar el chat. Se reintentará automáticamente.");
      }
    };
    refreshMessages.current = refresh;
    void refresh();
    const source = new EventSource(`${url}/events`);
    source.addEventListener("ready", () => { setConnected(true); void refresh(); });
    source.addEventListener("message", () => { void refresh(); });
    source.addEventListener("read", () => { void refresh(); });
    source.onerror = () => setConnected(false);
    // Also reconcile receipts after a missed event or interrupted connection.
    const refreshVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    const timer = window.setInterval(refreshVisible, 5000);
    window.addEventListener("focus", refreshVisible);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      active.current = false;
      abort.abort(); source.close(); window.clearInterval(timer);
      window.removeEventListener("focus", refreshVisible);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [url]);

  const markVisibleRead = useCallback(async () => {
    if (!list.current || document.visibilityState !== "visible" || !document.hasFocus() || reading.current) return;
    const bounds = list.current.getBoundingClientRect();
    const visible = [...list.current.querySelectorAll<HTMLElement>("[data-incoming-id]")].reverse().find((element) => {
      const rect = element.getBoundingClientRect();
      return rect.bottom > bounds.top && rect.bottom <= bounds.bottom + 1;
    });
    const message = messages.find((item) => item.id === visible?.dataset.incomingId);
    if (!message || message.read) return;
    reading.current = true;
    try {
      await api(`${url}/read`, { method: "PATCH", body: JSON.stringify({ messageId: message.id }) });
      if (active.current) setMessages((items) => items.map((item) => item.senderId !== user.id && messageTime(item.created) <= messageTime(message.created) ? { ...item, read: true } : item));
    } catch {
      // Do not claim a read receipt until persistence succeeds; next refresh retries.
    } finally { reading.current = false; }
  }, [messages, url, user.id]);

  useLayoutEffect(() => {
    if (list.current && followLatest.current) list.current.scrollTop = list.current.scrollHeight;
    void markVisibleRead();
  }, [messages, markVisibleRead]);

  useEffect(() => {
    const mark = () => { void markVisibleRead(); };
    window.addEventListener("focus", mark);
    document.addEventListener("visibilitychange", mark);
    return () => { window.removeEventListener("focus", mark); document.removeEventListener("visibilitychange", mark); };
  }, [markVisibleRead]);

  async function sendText(text: string, clearDraft: boolean) {
    if (!text.trim() || sendingLock.current) return;
    sendingLock.current = true; setSending(true); setNotice("");
    try {
      const result = await api<{ message: ChatMessage }>(`${url}/messages`, { method: "POST", body: JSON.stringify({ text }) });
      if (!active.current) return;
      if (clearDraft) setDraft("");
      followLatest.current = true;
      setMessages((items) => items.some((item) => item.id === result.message.id) ? items : [...items, result.message]);
      void refreshMessages.current();
    } catch (error) {
      if (active.current) setNotice(error instanceof Error ? error.message : "No se pudo enviar. Intentá nuevamente.");
    } finally {
      sendingLock.current = false;
      if (active.current) setSending(false);
    }
  }

  function send(event: FormEvent) { event.preventDefault(); void sendText(draft, true); }
  async function clearChat() {
    if (!window.confirm(`¿Vaciar el chat con ${conversation.otherUser.name}? Esta acción eliminará todos los mensajes para ambos participantes.`)) return;
    setClearing(true); setNotice("");
    try {
      await api(`${url}/messages`, { method: "DELETE" });
      if (active.current) setMessages([]);
    } catch (error) {
      if (active.current) setNotice(error instanceof Error ? error.message : "No se pudo vaciar el chat. Intentá nuevamente.");
    } finally {
      if (active.current) setClearing(false);
    }
  }
  const last = messages.at(-1);
  const alreadyComing = last?.senderId === user.id && last.text === "Ya voy.";
  return <>
    <header className="flex items-center justify-between gap-3 border-b p-4"><div><h1 className="font-semibold">{conversation.otherUser.name}</h1><p className="text-xs text-stone-500">{connected ? "Conectado en tiempo real" : "Reconectando…"}</p></div>{user.admin && <button type="button" onClick={() => { void clearChat(); }} disabled={clearing || !messages.length} className="shrink-0 rounded border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50">{clearing ? "Vaciando…" : "Vaciar chat"}</button>}</header>
    <div ref={list} role="log" aria-label="Mensajes de la conversación" className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" onScroll={() => {
      const element = list.current;
      if (element) followLatest.current = element.scrollHeight - element.scrollTop - element.clientHeight < 40;
      void markVisibleRead();
    }}>
      {!messages.length && <p className="text-sm text-stone-500">Todavía no hay mensajes en esta conversación.</p>}
      {messages.map((message) => {
        const mine = message.senderId === user.id;
        return <article key={message.id} data-incoming-id={mine ? undefined : message.id} className={mine ? "ml-auto max-w-[85%] rounded-xl bg-emerald-700 p-3 text-white sm:max-w-[75%]" : "max-w-[85%] rounded-xl bg-stone-100 p-3 sm:max-w-[75%]"}>
          <p className="whitespace-pre-wrap break-words">{message.text}</p>
          <p className={`mt-1 text-right text-xs ${mine ? "text-emerald-100" : "text-stone-500"}`}>
            <time dateTime={new Date(messageTime(message.created)).toISOString()}>{new Date(messageTime(message.created)).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}</time>
            {mine && <span aria-label={message.read ? "Mensaje leído por el destinatario" : "Mensaje enviado"}> · {message.read ? "✓✓ Leído" : "✓ Enviado"}</span>}
          </p>
        </article>;
      })}
    </div>
    {!user.admin && messages.some((message) => message.senderId !== user.id) && <div className="border-t px-3 pt-3"><button type="button" disabled={sending || alreadyComing} onClick={() => { void sendText("Ya voy.", false); }} className="rounded-full border border-emerald-700 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50">{alreadyComing ? "✓ Ya avisaste que vas" : "Ya voy"}</button><span className="ml-2 text-xs text-stone-500">Respuesta rápida a {appName}</span></div>}
    <form className="flex gap-2 p-3" onSubmit={send}><input aria-label="Mensaje" disabled={sending} className="min-w-0 flex-1 rounded border p-3" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={user.admin ? "Escribe un mensaje para el empleado" : `Escribe tu respuesta para ${appName}`} /><button disabled={sending || !draft.trim()} className="rounded bg-emerald-700 px-4 text-white disabled:opacity-50">{sending ? "Enviando…" : "Enviar"}</button></form>
    {notice && <p role="alert" className="px-3 pb-3 text-sm text-red-700">{notice}</p>}
  </>;
}
