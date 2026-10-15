"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import type { ChatConversation, ChatInvitation, ChatMessage, ChatUser } from "@/lib/chat-types";
import { PushNotifications, disablePushNotifications } from "./push-notifications";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "La operación falló.");
  return data;
}

export function OnlineChat() {
  const [user, setUser] = useState<ChatUser | null>(null);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [selected, setSelected] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [draft, setDraft] = useState("");
  const [invitations, setInvitations] = useState<ChatInvitation[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [connected, setConnected] = useState(false);

  const load = useCallback(async () => {
    const session = await api<{ user: ChatUser | null }>("/api/auth/session");
    setUser(session.user);
    if (!session.user) return;
    const requests: [Promise<{ conversations: ChatConversation[] }>, Promise<{ users: ChatUser[] }>, Promise<{ invitations: ChatInvitation[] }> | undefined] = [api("/api/conversations"), api("/api/users"), session.user.admin ? api("/api/admin/invitations") : undefined];
    const [conversationData, userData, invitationData] = await Promise.all(requests);
    setConversations(conversationData.conversations);
    setUsers(userData.users);
    setInvitations(invitationData?.invitations ?? []);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { load().catch((error) => setNotice(error.message)); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!user) return;
    const refresh = () => api<{ conversations: ChatConversation[] }>("/api/conversations")
      .then((data) => setConversations(data.conversations))
      .catch(() => { /* The next refresh retries after a temporary outage. */ });
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [user]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    const refresh = () => api<{ messages: ChatMessage[] }>(`/api/conversations/${selected.id}/messages`).then((data) => { if (!cancelled) setMessages(data.messages); }).catch((error) => { if (!cancelled) setNotice(error.message); });
    refresh();
    const source = new EventSource(`/api/conversations/${selected.id}/events`);
    source.addEventListener("ready", () => { setConnected(true); refresh(); });
    source.addEventListener("message", () => refresh());
    source.onerror = () => setConnected(false);
    return () => { cancelled = true; source.close(); setConnected(false); };
  }, [selected]);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    try { await api("/api/auth/session", { method: "POST", body: JSON.stringify({ email, password }) }); setPassword(""); await load(); } catch (error) { setNotice(error instanceof Error ? error.message : "No se pudo iniciar sesión."); }
  }
  async function signOut() {
    try {
      await disablePushNotifications();
      await api("/api/auth/session", { method: "DELETE" });
      setSelected(null);
      setMessages([]);
      setDraft("");
      setConversations([]);
      setInviteUrl("");
      await load();
    } catch {
      setNotice("No se pudo cerrar la sesión. Intentá nuevamente.");
    }
  }
  async function openConversation(other: ChatUser) {
    try { const result = await api<{ conversation: { id: string } }>("/api/conversations", { method: "POST", body: JSON.stringify({ userId: other.id }) }); await load(); setSelected({ id: result.conversation.id, type: "direct", otherUser: other, lastMessageAt: null, lastReadAt: null }); } catch (error) { setNotice(error instanceof Error ? error.message : "No se pudo abrir la conversación."); }
  }
  async function send(event: FormEvent) {
    event.preventDefault();
    if (!selected || !draft.trim()) return;
    try { await api(`/api/conversations/${selected.id}/messages`, { method: "POST", body: JSON.stringify({ text: draft }) }); setDraft(""); const data = await api<{ messages: ChatMessage[] }>(`/api/conversations/${selected.id}/messages`); setMessages(data.messages); } catch (error) { setNotice(error instanceof Error ? error.message : "No se pudo enviar."); }
  }
  async function createInvite(event: FormEvent) {
    event.preventDefault();
    try { const result = await api<{ inviteUrl: string }>("/api/admin/invitations", { method: "POST", body: JSON.stringify({ email: inviteEmail }) }); setInviteEmail(""); setInviteUrl(result.inviteUrl); await load(); } catch (error) { setNotice(error instanceof Error ? error.message : "No se pudo crear la invitación."); }
  }
  async function revokeInvite(id: string) {
    try { await api(`/api/admin/invitations/${id}`, { method: "DELETE" }); await load(); } catch (error) { setNotice(error instanceof Error ? error.message : "No se pudo revocar."); }
  }
  async function deactivate(other: ChatUser) {
    if (!window.confirm(`¿Desactivar la cuenta de ${other.name}?`)) return;
    try { await api(`/api/admin/users/${other.id}/deactivate`, { method: "POST" }); await load(); } catch (error) { setNotice(error instanceof Error ? error.message : "No se pudo desactivar."); }
  }

  if (!user) return <main className="mx-auto flex min-h-screen w-full max-w-md items-center p-6"><form className="w-full space-y-4 rounded-xl border bg-white p-6 shadow-sm" onSubmit={signIn}><div><p className="text-sm font-medium text-emerald-700">Ministerio de Cultura, Turismo y Deporte</p><h1 className="text-2xl font-semibold">Mesa de Entrada</h1></div><input className="w-full rounded border p-3" type="email" placeholder="Correo institucional" value={email} onChange={(event) => setEmail(event.target.value)} required /><input className="w-full rounded border p-3" type="password" placeholder="Contraseña" value={password} onChange={(event) => setPassword(event.target.value)} required /><button className="w-full rounded bg-emerald-700 p-3 font-medium text-white">Ingresar</button><p className="text-sm text-stone-600">¿Recibiste una invitación? Abre el enlace que compartió Mesa de Entrada.</p>{notice && <p className="text-sm text-red-700">{notice}</p>}</form></main>;

  return <main className="mx-auto grid min-h-screen w-full max-w-7xl grid-cols-[280px_1fr] gap-4 p-4"><aside className="overflow-y-auto rounded-xl border bg-white p-3"><PushNotifications key={user.id} /><div className="mb-4"><p className="font-semibold">{user.name}</p><p className="text-xs text-stone-500">{user.admin ? "Mesa de Entrada" : "Empleado"}</p><button className="mt-1 text-sm text-emerald-700" onClick={signOut}>Cerrar sesión</button></div><p className="mb-2 text-xs font-semibold uppercase text-stone-500">Conversaciones</p>{conversations.map((conversation) => <button key={conversation.id} onClick={() => setSelected(conversation)} className="mb-1 w-full rounded p-2 text-left hover:bg-stone-100">{conversation.otherUser.name}</button>)}{user.admin ? <><p className="mb-2 mt-5 text-xs font-semibold uppercase text-stone-500">Notificar a un empleado</p>{users.map((other) => <div className="flex items-center" key={other.id}><button onClick={() => openConversation(other)} className="mb-1 flex-1 rounded p-2 text-left text-sm hover:bg-stone-100">{other.name}</button><button className="mb-1 px-2 text-xs text-red-700" onClick={() => deactivate(other)}>Desactivar</button></div>)}</> : <p className="mt-5 text-sm text-stone-500">Aquí verás los mensajes enviados por Mesa de Entrada.</p>}{user.admin && <section className="mt-6 border-t pt-4"><p className="mb-2 text-xs font-semibold uppercase text-stone-500">Invitar empleado</p><form className="space-y-2" onSubmit={createInvite}><input className="w-full rounded border p-2 text-sm" type="email" placeholder="correo@ejemplo.com" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} required /><button className="w-full rounded bg-stone-900 p-2 text-sm text-white">Crear invitación</button></form>{inviteUrl && <div className="mt-3 rounded bg-emerald-50 p-2 text-xs"><p className="font-medium">Enlace creado</p><a className="break-all text-emerald-800 underline" href={inviteUrl}>{inviteUrl}</a></div>}<div className="mt-3 space-y-2">{invitations.map((invite) => <div className="rounded bg-stone-50 p-2 text-xs" key={invite.id}><p className="break-all">{invite.email}</p><p className="text-stone-500">{invite.status}</p>{invite.status === "pending" && <button className="mt-1 text-red-700" onClick={() => revokeInvite(invite.id)}>Revocar</button>}</div>)}</div></section>}</aside><section className="flex min-h-0 flex-col rounded-xl border bg-white">{selected ? <><header className="border-b p-4"><h1 className="font-semibold">{selected.otherUser.name}</h1><p className="text-xs text-stone-500">{connected ? "Conectado en tiempo real" : "Reconectando…"}</p></header><div className="flex-1 space-y-3 overflow-y-auto p-4">{messages.map((message) => <div key={message.id} className={message.senderId === user.id ? "ml-auto max-w-[75%] rounded-xl bg-emerald-700 p-3 text-white" : "max-w-[75%] rounded-xl bg-stone-100 p-3"}>{message.text}</div>)}</div><form className="flex gap-2 border-t p-3" onSubmit={send}><input className="flex-1 rounded border p-3" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={user.admin ? "Escribe un mensaje para el empleado" : "Escribe tu respuesta para Mesa de Entrada"} /><button className="rounded bg-emerald-700 px-4 text-white">Enviar</button></form></> : <div className="m-auto text-stone-500">{user.admin ? "Selecciona una conversación o un empleado para enviar un aviso." : "Aún no tienes mensajes de Mesa de Entrada."}</div>}{notice && <p className="p-3 text-sm text-red-700">{notice}</p>}</section></main>;
}
