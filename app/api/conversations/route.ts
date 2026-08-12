import { requireUser } from "@/lib/chat-auth";
import { listConversations, openDirectConversation } from "@/lib/chat-store";

export async function GET() {
  try {
    const current = await requireUser();
    return Response.json({ conversations: await listConversations(current.id) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No autorizado." }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    const current = await requireUser();
    const body = await request.json();
    const conversation = await openDirectConversation(current.id, String(body.userId ?? ""));
    return Response.json({ conversation }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo abrir la conversación." }, { status: 400 });
  }
}
