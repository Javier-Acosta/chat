"use client";

import { useEffect, useState } from "react";

async function save(subscription: PushSubscription) {
  const response = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(subscription.toJSON()) });
  if (!response.ok) throw new Error("No se pudo activar. Intentá nuevamente.");
}

export async function disablePushNotifications() {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  const response = await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: subscription.endpoint }) });
  if (!response.ok) throw new Error("No se pudo desactivar la notificación de este dispositivo.");
  await subscription.unsubscribe();
}

export function PushNotifications() {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    let cancelled = false;
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then(async (registration) => {
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) { await save(subscription); if (!cancelled) setEnabled(true); }
    }).catch(() => { if (!cancelled) setStatus("Usá el botón para activar las notificaciones."); });
    return () => { cancelled = true; };
  }, []);

  async function toggle() {
    setBusy(true);
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("Este navegador no admite notificaciones. Probá Chrome o Edge con HTTPS.");
      if (enabled) { await disablePushNotifications(); setEnabled(false); setStatus("Notificaciones desactivadas."); return; }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Permití las notificaciones en la configuración del navegador.");
      const response = await fetch("/api/push");
      if (!response.ok) throw new Error("Ingresá nuevamente para activar las notificaciones.");
      const config = await response.json();
      if (!config.enabled) throw new Error("El administrador debe habilitar las notificaciones del servicio.");
      await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      const registration = await navigator.serviceWorker.ready;
      const key = Uint8Array.from(atob(config.publicKey.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
      const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await save(subscription);
      setEnabled(true);
      setStatus("Recibirás avisos aunque cierres la pestaña del chat.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "No se pudo activar."); }
    finally { setBusy(false); }
  }

  return <section className="mb-4 rounded border bg-emerald-50 p-3"><button type="button" disabled={busy} onClick={toggle} className="text-sm font-medium text-emerald-800 disabled:opacity-50">{busy ? "Actualizando…" : enabled ? "Desactivar notificaciones" : "Activar notificaciones"}</button><p role="status" className="mt-1 text-xs text-stone-600">{status || "Avisos de nuevos mensajes en este dispositivo."}</p></section>;
}
