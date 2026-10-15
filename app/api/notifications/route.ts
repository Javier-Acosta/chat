import { requireUserFromRequest } from "@/lib/chat-auth";
import { listMessageNotifications } from "@/lib/chat-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const current = await requireUserFromRequest(request);
    const since = new URL(request.url).searchParams.get("since");
    if (!since) throw new Error("Falta la fecha de consulta.");
    return Response.json({ messages: await listMessageNotifications(current.id, since) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No autorizado." }, { status: 401 });
  }
}
