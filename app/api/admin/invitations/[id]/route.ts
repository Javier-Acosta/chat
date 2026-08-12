import { requireChatAdmin } from "@/lib/chat-auth";
import { revokeInvitation } from "@/lib/chat-store";

export async function DELETE(_request: Request, { params }: RouteContext<"/api/admin/invitations/[id]">) {
  try {
    await requireChatAdmin();
    const { id } = await params;
    return Response.json({ invitation: await revokeInvitation(id) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo revocar la invitación." }, { status: 400 });
  }
}
