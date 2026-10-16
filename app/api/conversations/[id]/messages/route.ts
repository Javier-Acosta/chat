import { requireUser } from "@/lib/chat-auth";
import { clearConversationMessages, getChatSettings, listMessages, sendChatMessage } from "@/lib/chat-store";
import { after } from "next/server";
import { notifyConversationMembers } from "@/lib/web-push";

export async function GET(_request: Request, { params }: RouteContext<"/api/conversations/[id]/messages">) {
  try {
    const current = await requireUser();
    const { id } = await params;
    return Response.json({ messages: await listMessages(id, current.id) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No autorizado." }, { status: 403 });
  }
}

export async function POST(request: Request, { params }: RouteContext<"/api/conversations/[id]/messages">) {
  try {
    const current = await requireUser();
    const { id } = await params;
    const message = await sendChatMessage(id, current.id, await request.json());
    after(async () => {
      try { await notifyConversationMembers(id, current.id, (await getChatSettings()).displayName); }
      catch { console.error("El mensaje se guardó, pero no se pudo enviar el aviso push."); }
    });
    return Response.json({ message }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo enviar el mensaje." }, { status: 400 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext<"/api/conversations/[id]/messages">) {
  try {
    const current = await requireUser();
    if (!current.admin) throw new Error("Sólo Mesa de Entrada puede vaciar el chat.");
    const { id } = await params;
    return Response.json(await clearConversationMessages(id, current.id));
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo vaciar el chat." }, { status: 403 });
  }
}
