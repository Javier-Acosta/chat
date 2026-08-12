import { requireUser } from "@/lib/chat-auth";
import { markConversationRead } from "@/lib/chat-store";

export async function PATCH(_request: Request, { params }: RouteContext<"/api/conversations/[id]/read">) {
  try {
    const current = await requireUser();
    const { id } = await params;
    await markConversationRead(id, current.id);
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No autorizado." }, { status: 403 });
  }
}
