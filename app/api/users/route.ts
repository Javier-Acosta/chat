import { requireUser } from "@/lib/chat-auth";
import { listChatUsers } from "@/lib/chat-store";

export async function GET() {
  try {
    const current = await requireUser();
    return Response.json({ users: await listChatUsers(current.id, current.admin) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No autorizado." }, { status: 401 });
  }
}
