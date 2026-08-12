"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import type {
  AppSnapshot,
  ComputerAuditEvent,
  ComputerWithPresence,
  LocalMessage,
  SenderSide,
} from "@/lib/types";

type View = "mesa" | "directory";
type IdentifyResponse = {
  ipAddress: string;
  configured: boolean;
  computer: ComputerWithPresence | null;
};
type AdminSession = {
  authenticated: boolean;
  configured: boolean;
};

const emptySnapshot: AppSnapshot = {
  computers: [],
  messages: [],
  audits: [],
};
const linkedComputerIpKey = "appChatLinkedComputerIp";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error ?? "Operacion fallida.");
  }

  return data;
}

export function ChatWorkspace() {
  const [view, setView] = useState<View>("mesa");
  const [snapshot, setSnapshot] = useState<AppSnapshot>(emptySnapshot);
  const [selectedComputerId, setSelectedComputerId] = useState("");
  const [linkedComputerIp, setLinkedComputerIp] = useState("");
  const [adminSession, setAdminSession] = useState<AdminSession>({ authenticated: false, configured: true });
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const next = await api<AppSnapshot>("/api/snapshot");
    setSnapshot(next);

    if (!selectedComputerId && next.computers[0]) {
      setSelectedComputerId(next.computers[0].id);
    }
  }, [selectedComputerId]);

  useEffect(() => {
    const initialView = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const viewParam = params.get("view");
      const linkedIp = params.get("ip") ?? window.localStorage.getItem(linkedComputerIpKey) ?? "";

      if (viewParam === "directory" || viewParam === "mesa") {
        setView(viewParam);
      }

      if (linkedIp) {
        window.localStorage.setItem(linkedComputerIpKey, linkedIp);
        setLinkedComputerIp(linkedIp);
      }
    }, 0);
    const initial = window.setTimeout(() => {
      refresh().catch((error) => setNotice(error.message));
    }, 0);
    const timer = window.setInterval(() => {
      refresh().catch(() => undefined);
    }, 2500);

    return () => {
      window.clearTimeout(initialView);
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [refresh]);

  useEffect(() => {
    api<AdminSession>("/api/admin/session")
      .then(setAdminSession)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function beat() {
      await api<IdentifyResponse>("/api/heartbeat", {
        method: "POST",
        body: JSON.stringify({ kind: "browser", ...(linkedComputerIp ? { ipAddress: linkedComputerIp } : {}) }),
      });

      if (cancelled) {
        return;
      }

      await refresh();
    }

    beat().catch((error) => {
      setNotice(error.message);
    });
    const timer = window.setInterval(() => {
      beat().catch(() => undefined);
    }, 10000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [linkedComputerIp, refresh]);

  async function linkThisBrowser(computer: ComputerWithPresence) {
    window.localStorage.setItem(linkedComputerIpKey, computer.ipAddress);
    setLinkedComputerIp(computer.ipAddress);
    setNotice(`Esta PC quedo vinculada como ${computer.alias}.`);
    await api<IdentifyResponse>("/api/heartbeat", {
      method: "POST",
      body: JSON.stringify({ kind: "browser", ipAddress: computer.ipAddress }),
    });
    await refresh();
  }

  const selectedComputer = useMemo(
    () => snapshot.computers.find((computer) => computer.id === selectedComputerId) ?? snapshot.computers[0] ?? null,
    [snapshot.computers, selectedComputerId],
  );
  const messages = useMemo(
    () => snapshot.messages.filter((message) => message.computerId === selectedComputer?.id),
    [snapshot.messages, selectedComputer?.id],
  );
  const audits = useMemo(
    () => snapshot.audits.filter((audit) => audit.computerId === selectedComputer?.id),
    [snapshot.audits, selectedComputer?.id],
  );
  const sidebarComputers = view === "directory" ? snapshot.computers : snapshot.computers.filter((computer) => computer.active);

  return (
    <main className="min-h-screen">
      <header className="border-b border-stone-200 bg-white/80 px-4 py-4 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Chat local</p>
            <h1 className="text-2xl font-semibold text-stone-950">Mesa de Entrada</h1>
          </div>
          <nav className="flex flex-wrap gap-2">
            <TabButton active={view === "mesa"} onClick={() => setView("mesa")}>
              Chat
            </TabButton>
            <TabButton active={view === "directory"} onClick={() => setView("directory")}>
              Admin
            </TabButton>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-5 lg:grid-cols-[320px_1fr]">
        <aside className="rounded-lg border border-stone-200 bg-white p-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-stone-900">Destinos</h2>
            <span className="text-xs text-stone-500">{snapshot.computers.length}</span>
          </div>
          <div className="space-y-2">
            {sidebarComputers.map((computer) => (
              <button
                className={`w-full rounded-md border px-3 py-2 text-left transition ${
                  selectedComputer?.id === computer.id
                    ? "border-emerald-500 bg-emerald-50"
                    : "border-stone-200 bg-white hover:border-stone-300"
                }`}
                key={computer.id}
                onClick={() => setSelectedComputerId(computer.id)}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-stone-950">{computer.alias}</span>
                  <PresenceBadge computer={computer} />
                </div>
                <div className="mt-1 text-xs text-stone-500">
                  {computer.ipAddress} · {computer.sector || "Sin sector"}
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className="min-w-0">
          {notice ? (
            <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {notice}
            </div>
          ) : null}

          {view === "mesa" ? (
            <ConversationPanel
              computer={selectedComputer}
              messages={messages}
              side="mesa"
              title="Conversacion de Mesa de Entrada"
              onChanged={refresh}
              onError={setNotice}
            />
          ) : null}

          {view === "directory" ? (
            <DirectoryPanel
              computers={snapshot.computers}
              selectedComputer={selectedComputer}
              audits={audits}
              adminSession={adminSession}
              linkedComputerIp={linkedComputerIp}
              onAdminChanged={setAdminSession}
              onLinkComputer={linkThisBrowser}
              onSelect={setSelectedComputerId}
              onChanged={refresh}
              onError={setNotice}
            />
          ) : null}
        </section>
      </section>
    </main>
  );
}

function TabButton({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      className={`rounded-md border px-3 py-2 text-sm font-medium ${
        active ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-700"
      }`}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

function PresenceBadge({ computer }: { computer: ComputerWithPresence }) {
  if (!computer.active) {
    return <span className="rounded-full bg-stone-100 px-2 py-1 text-xs text-stone-500">Inactiva</span>;
  }

  if (computer.online) {
    return <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-800">Online</span>;
  }

  if (computer.notifierOnline) {
    return <span className="rounded-full bg-blue-100 px-2 py-1 text-xs text-blue-800">Notificador</span>;
  }

  return <span className="rounded-full bg-rose-100 px-2 py-1 text-xs text-rose-800">Offline</span>;
}

function ConversationPanel({
  computer,
  messages,
  side,
  title,
  onChanged,
  onError,
}: {
  computer: ComputerWithPresence | null;
  messages: LocalMessage[];
  side: SenderSide;
  title: string;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const oppositeSide: SenderSide = side === "mesa" ? "computer" : "mesa";

  async function send() {
    if (!computer || !draft.trim()) {
      return;
    }

    try {
      await api("/api/messages", {
        method: "POST",
        body: JSON.stringify({ computerId: computer.id, senderSide: side, text: draft }),
      });
      setDraft("");
      await onChanged();
    } catch (error) {
      onError(error instanceof Error ? error.message : "No se pudo enviar.");
    }
  }

  function handleDraftKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }

    event.preventDefault();
    void send();
  }

  async function markRead(message: LocalMessage) {
    try {
      await api(`/api/messages/${message.id}/read`, { method: "PATCH" });
      await onChanged();
    } catch (error) {
      onError(error instanceof Error ? error.message : "No se pudo marcar como leido.");
    }
  }

  if (!computer) {
    return <EmptyState title="Sin computadora seleccionada" body="Registra o selecciona una computadora para conversar." />;
  }

  return (
    <div className="rounded-lg border border-stone-200 bg-white">
      <div className="border-b border-stone-200 px-4 py-3">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-stone-950">{title}</h2>
            <p className="text-sm text-stone-500">
              {computer.alias} · {computer.ipAddress} · {computer.sector || "Sin sector"}
            </p>
          </div>
          <PresenceBadge computer={computer} />
        </div>
      </div>

      <div className="flex h-[440px] flex-col gap-3 overflow-y-auto bg-stone-50 px-4 py-4">
        {messages.length === 0 ? (
          <EmptyState title="Sin mensajes todavia" body="La conversacion aparece aca apenas se envie el primer mensaje." />
        ) : (
          messages.map((message) => (
            <div
              className={`max-w-[82%] rounded-lg border px-3 py-2 ${
                message.senderSide === side
                  ? "ml-auto border-emerald-200 bg-emerald-50"
                  : "mr-auto border-stone-200 bg-white"
              }`}
              key={message.id}
            >
              <div className="text-sm text-stone-950">{message.text}</div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                <span>{message.senderSide === "mesa" ? "Mesa" : "Equipo"}</span>
                <span>{new Date(message.created).toLocaleTimeString()}</span>
                <span className="rounded-full bg-stone-100 px-2 py-0.5">{message.state}</span>
                {message.senderSide === oppositeSide && message.state !== "read" ? (
                  <button
                    className="rounded-md bg-stone-900 px-2 py-1 text-white"
                    onClick={() => markRead(message)}
                    type="button"
                  >
                    Entendido
                  </button>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="grid gap-2 border-t border-stone-200 p-3 md:grid-cols-[1fr_auto]">
        <textarea
          className="min-h-20 resize-none rounded-md border border-stone-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleDraftKeyDown}
          placeholder={side === "mesa" ? "Escribir mensaje para la computadora..." : "Responder a Mesa de Entrada..."}
          value={draft}
        />
        <button
          className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:bg-stone-300"
          disabled={!draft.trim()}
          onClick={send}
          type="button"
        >
          Enviar
        </button>
      </div>
    </div>
  );
}

function DirectoryPanel({
  computers,
  selectedComputer,
  audits,
  adminSession,
  linkedComputerIp,
  onAdminChanged,
  onLinkComputer,
  onSelect,
  onChanged,
  onError,
}: {
  computers: ComputerWithPresence[];
  selectedComputer: ComputerWithPresence | null;
  audits: ComputerAuditEvent[];
  adminSession: AdminSession;
  linkedComputerIp: string;
  onAdminChanged: (session: AdminSession) => void;
  onLinkComputer: (computer: ComputerWithPresence) => Promise<void>;
  onSelect: (id: string) => void;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [form, setForm] = useState({ ipAddress: "", alias: "", sector: "" });

  if (!adminSession.authenticated) {
    return (
      <AdminLoginPanel
        configured={adminSession.configured}
        onAuthenticated={onAdminChanged}
        onError={onError}
      />
    );
  }

  async function createComputer() {
    try {
      const result = await api<{ computer: ComputerWithPresence }>("/api/computers", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setForm({ ipAddress: "", alias: "", sector: "" });
      onSelect(result.computer.id);
      await onChanged();
    } catch (error) {
      onError(error instanceof Error ? error.message : "No se pudo crear.");
    }
  }

  async function toggleActive(computer: ComputerWithPresence) {
    try {
      await api(`/api/computers/${computer.id}`, {
        method: "PATCH",
        body: JSON.stringify({ ...computer, active: !computer.active }),
      });
      await onChanged();
    } catch (error) {
      onError(error instanceof Error ? error.message : "No se pudo actualizar.");
    }
  }

  async function linkComputer(computer: ComputerWithPresence) {
    try {
      await onLinkComputer(computer);
    } catch (error) {
      onError(error instanceof Error ? error.message : "No se pudo vincular esta PC.");
    }
  }

  async function logout() {
    await api<AdminSession>("/api/admin/session", { method: "DELETE" });
    onAdminChanged({ authenticated: false, configured: true });
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
      <section className="rounded-lg border border-stone-200 bg-white p-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-stone-950">Computadoras registradas</h2>
            <p className="text-sm text-stone-500">Sesion administrativa activa</p>
          </div>
          <button className="rounded-md border border-stone-200 px-3 py-2 text-sm" onClick={logout}>
            Cerrar sesion
          </button>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
                <th className="py-2">Nombre</th>
                <th>IP privada</th>
                <th>Sector</th>
                <th>Estado</th>
                <th>Presencia</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {computers.map((computer) => (
                <tr className="border-b border-stone-100" key={computer.id}>
                  <td className="py-3 font-medium">{computer.alias}</td>
                  <td>{computer.ipAddress}</td>
                  <td>{computer.sector || "Sin sector"}</td>
                  <td>{computer.active ? "Activa" : "Inactiva"}</td>
                  <td>
                    <PresenceBadge computer={computer} />
                  </td>
                  <td className="space-x-2 text-right">
                    <button className="rounded-md border border-stone-200 px-2 py-1" onClick={() => onSelect(computer.id)}>
                      Ver
                    </button>
                    <button
                      className="rounded-md border border-stone-200 px-2 py-1"
                      onClick={() => linkComputer(computer)}
                      type="button"
                    >
                      {linkedComputerIp === computer.ipAddress ? "Vinculada" : "Vincular"}
                    </button>
                    <button className="rounded-md border border-stone-200 px-2 py-1" onClick={() => toggleActive(computer)}>
                      {computer.active ? "Desactivar" : "Activar"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 grid gap-2 rounded-md bg-stone-50 p-3 md:grid-cols-4">
          <input
            className="rounded-md border border-stone-300 px-3 py-2 text-sm"
            onChange={(event) => setForm((current) => ({ ...current, alias: event.target.value }))}
            placeholder="Caja 1"
            value={form.alias}
          />
          <input
            className="rounded-md border border-stone-300 px-3 py-2 text-sm"
            onChange={(event) => setForm((current) => ({ ...current, ipAddress: event.target.value }))}
            placeholder="192.168.0.25"
            value={form.ipAddress}
          />
          <input
            className="rounded-md border border-stone-300 px-3 py-2 text-sm"
            onChange={(event) => setForm((current) => ({ ...current, sector: event.target.value }))}
            placeholder="Sector"
            value={form.sector}
          />
          <button className="rounded-md bg-stone-900 px-3 py-2 text-sm font-semibold text-white" onClick={createComputer}>
            Registrar
          </button>
        </div>

        {selectedComputer ? (
          <EditComputerForm
            computer={selectedComputer}
            key={selectedComputer.id}
            onChanged={onChanged}
            onError={onError}
          />
        ) : null}
      </section>

      <section className="rounded-lg border border-stone-200 bg-white p-4">
        <h2 className="text-lg font-semibold text-stone-950">Historial de registro</h2>
        <p className="text-sm text-stone-500">{selectedComputer?.alias ?? "Selecciona una computadora"}</p>
        <div className="mt-4 space-y-3">
          {audits.length === 0 ? (
            <p className="text-sm text-stone-500">Sin eventos para mostrar.</p>
          ) : (
            audits.map((audit) => (
              <div className="rounded-md border border-stone-200 p-3 text-sm" key={audit.id}>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-stone-900">{audit.action}</span>
                  <span className="text-xs text-stone-500">{new Date(audit.created).toLocaleString()}</span>
                </div>
                <pre className="mt-2 max-h-28 overflow-auto rounded bg-stone-50 p-2 text-xs text-stone-600">
                  {JSON.stringify(audit.changedFields, null, 2)}
                </pre>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function EditComputerForm({
  computer,
  onChanged,
  onError,
}: {
  computer: ComputerWithPresence;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [editForm, setEditForm] = useState({
    ipAddress: computer.ipAddress,
    alias: computer.alias,
    sector: computer.sector,
    active: computer.active,
  });

  async function saveSelectedComputer() {
    try {
      await api(`/api/computers/${computer.id}`, {
        method: "PATCH",
        body: JSON.stringify(editForm),
      });
      await onChanged();
    } catch (error) {
      onError(error instanceof Error ? error.message : "No se pudo guardar.");
    }
  }

  return (
    <div className="mt-5 rounded-md border border-stone-200 p-3">
      <h3 className="text-sm font-semibold text-stone-950">Editar seleccionada</h3>
      <div className="mt-3 grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto]">
        <input
          className="rounded-md border border-stone-300 px-3 py-2 text-sm"
          onChange={(event) => setEditForm((current) => ({ ...current, alias: event.target.value }))}
          value={editForm.alias}
        />
        <input
          className="rounded-md border border-stone-300 px-3 py-2 text-sm"
          onChange={(event) => setEditForm((current) => ({ ...current, ipAddress: event.target.value }))}
          value={editForm.ipAddress}
        />
        <input
          className="rounded-md border border-stone-300 px-3 py-2 text-sm"
          onChange={(event) => setEditForm((current) => ({ ...current, sector: event.target.value }))}
          value={editForm.sector}
        />
        <label className="flex items-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm">
          <input
            checked={editForm.active}
            onChange={(event) => setEditForm((current) => ({ ...current, active: event.target.checked }))}
            type="checkbox"
          />
          Activa
        </label>
      </div>
      <button className="mt-3 rounded-md bg-emerald-700 px-3 py-2 text-sm font-semibold text-white" onClick={saveSelectedComputer}>
        Guardar cambios
      </button>
    </div>
  );
}

function AdminLoginPanel({
  configured,
  onAuthenticated,
  onError,
}: {
  configured: boolean;
  onAuthenticated: (session: AdminSession) => void;
  onError: (message: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function login() {
    try {
      const session = await api<AdminSession>("/api/admin/session", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      onAuthenticated({ ...session, configured: true });
    } catch (error) {
      onError(error instanceof Error ? error.message : "No se pudo iniciar sesion.");
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-lg border border-stone-200 bg-white p-5">
      <h2 className="text-lg font-semibold text-stone-950">Login administrador</h2>
      <p className="mt-1 text-sm text-stone-500">
        La configuracion de computadoras requiere las credenciales administrativas configuradas en el servidor.
      </p>
      {!configured ? (
        <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Faltan credenciales administrativas en el entorno.
        </div>
      ) : null}
      <div className="mt-4 space-y-3">
        <input
          className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Email administrador"
          type="email"
          value={email}
        />
        <input
          className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Password"
          type="password"
          value={password}
        />
        <button
          className="w-full rounded-md bg-stone-900 px-3 py-2 text-sm font-semibold text-white disabled:bg-stone-300"
          disabled={!email.trim() || !password.trim()}
          onClick={login}
        >
          Entrar
        </button>
      </div>
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-dashed border-stone-300 bg-white p-8 text-center">
      <h2 className="text-lg font-semibold text-stone-950">{title}</h2>
      <p className="mt-2 text-sm text-stone-500">{body}</p>
    </div>
  );
}
