import { requireChatAdmin } from "@/lib/chat-auth";
import { deactivateUser } from "@/lib/chat-store";

export async function POST(_request: Request, { params }: RouteContext<"/api/admin/users/[id]/deactivate">) {
  try {
    const current = await requireChatAdmin();
    const { id } = await params;
    return Response.json({ user: await deactivateUser(id, current.id) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo desactivar la cuenta." }, { status: 400 });
  }
}
