import { requireUser } from "@/lib/chat-auth";
import { markConversationRead } from "@/lib/chat-store";

export async function PATCH(request: Request, { params }: RouteContext<"/api/conversations/[id]/read">) {
  try {
    const current = await requireUser();
    const { id } = await params;
    const input = await request.json();
    await markConversationRead(id, current.id, input.messageId);
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No autorizado." }, { status: 403 });
  }
}
