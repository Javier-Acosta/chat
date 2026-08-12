import { requireChatAdmin } from "@/lib/chat-auth";
import { createInvitation, listInvitations } from "@/lib/chat-store";

export async function GET() {
  try {
    await requireChatAdmin();
    return Response.json({ invitations: await listInvitations() });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No autorizado." }, { status: 403 });
  }
}

export async function POST(request: Request) {
  try {
    await requireChatAdmin();
    const body = await request.json();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
    return Response.json(await createInvitation(body, appUrl), { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo crear la invitación." }, { status: 400 });
  }
}
