"use client";

import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function ActivateForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  async function activate(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/auth/activate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: params.get("token"), name, email, password }) });
    const data = await response.json();
    if (!response.ok) return setNotice(data.error ?? "No se pudo activar la cuenta.");
    router.replace("/");
  }
  return <main className="mx-auto flex min-h-screen w-full max-w-md items-center p-6"><form className="w-full space-y-4 rounded-xl border bg-white p-6 shadow-sm" onSubmit={activate}><div><p className="text-sm font-medium text-emerald-700">Chat online privado</p><h1 className="text-2xl font-semibold">Activa tu cuenta</h1></div><input className="w-full rounded border p-3" placeholder="Tu nombre" value={name} onChange={(event) => setName(event.target.value)} required /><input className="w-full rounded border p-3" type="email" placeholder="Correo invitado" value={email} onChange={(event) => setEmail(event.target.value)} required /><input className="w-full rounded border p-3" type="password" placeholder="Contraseña (10 caracteres o más)" minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} required /><button className="w-full rounded bg-emerald-700 p-3 font-medium text-white">Activar y entrar</button>{notice && <p className="text-sm text-red-700">{notice}</p>}</form></main>;
}

export default function ActivatePage() {
  return <Suspense fallback={<main className="p-6 text-center text-stone-500">Cargando invitación…</main>}><ActivateForm /></Suspense>;
}
