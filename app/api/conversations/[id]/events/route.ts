import { requireUser } from "@/lib/chat-auth";
import { assertMembership } from "@/lib/chat-store";
import { getAdminPocketBase } from "@/lib/pocketbase-server";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: RouteContext<"/api/conversations/[id]/events">) {
  try {
    const current = await requireUser();
    const { id } = await params;
    await assertMembership(id, current.id);
    const pb = await getAdminPocketBase();
    const encoder = new TextEncoder();
    let unsubscribe: (() => Promise<void>) | undefined;
    const stream = new ReadableStream({
      async start(controller) {
        controller.enqueue(encoder.encode("event: ready\ndata: {}\n\n"));
        unsubscribe = await pb.collection("messages").subscribe("*", (event) => {
          if (String(event.record?.conversationId) === id) {
            controller.enqueue(encoder.encode(`event: message\ndata: ${JSON.stringify({ id: event.record?.id })}\n\n`));
          }
        });
      },
      async cancel() {
        await unsubscribe?.();
      },
    });
    return new Response(stream, { headers: { "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "Content-Type": "text/event-stream" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No autorizado." }, { status: 403 });
  }
}
