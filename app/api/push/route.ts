import { requireUser } from "@/lib/chat-auth";
import { pushConfiguration, removePushSubscription, savePushSubscription } from "@/lib/web-push";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireUser();
    return Response.json(pushConfiguration(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Se requiere una sesión activa." }, { status: 401 });
  }
}

async function update(request: Request, remove: boolean) {
  try {
    const origin = request.headers.get("origin");
    const expected = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
    if (!origin || origin !== new URL(expected).origin) return Response.json({ error: "Origen no autorizado." }, { status: 403 });
    const user = await requireUser();
    const input = await request.json();
    if (remove) await removePushSubscription(user.id, input.endpoint);
    else await savePushSubscription(user.id, input);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "No se pudo actualizar la suscripción. Verificá tu sesión y la configuración del servicio." }, { status: 400 });
  }
}

export async function POST(request: Request) { return update(request, false); }
export async function DELETE(request: Request) { return update(request, true); }
