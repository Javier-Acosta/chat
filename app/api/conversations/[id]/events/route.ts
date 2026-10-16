import { requireUser } from "@/lib/chat-auth";
import { assertMembership } from "@/lib/chat-store";
import { getAdminPocketBase } from "@/lib/pocketbase-server";
import { EventSource } from "eventsource";

// PocketBase's server-side realtime client needs EventSource on Node 22.
globalThis.EventSource ??= EventSource as unknown as typeof globalThis.EventSource;

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: RouteContext<"/api/conversations/[id]/events">) {
  try {
    const current = await requireUser();
    const { id } = await params;
    await assertMembership(id, current.id);
    const pb = await getAdminPocketBase();
    const encoder = new TextEncoder();
    const subscriptions: Array<() => Promise<void>> = [];
    let closed = false;
    const cleanup = () => {
      closed = true;
      request.signal.removeEventListener("abort", stop);
      for (const unsubscribe of subscriptions.splice(0)) void unsubscribe().catch(() => {});
    };
    let stop = cleanup;
    const stream = new ReadableStream({
      async start(controller) {
        stop = () => { cleanup(); try { controller.close(); } catch { /* Already cancelled. */ } };
        const send = (event: string) => {
          if (!closed) controller.enqueue(encoder.encode(`event: ${event}\ndata: {}\n\n`));
        };
        request.signal.addEventListener("abort", stop, { once: true });
        if (request.signal.aborted) { stop(); return; }
        try {
          for (const [collection, kind] of [["messages", "message"], ["conversation_members", "read"]]) {
            const unsubscribe = await pb.collection(collection).subscribe("*", (event) => {
              if (String(event.record?.conversationId) === id) send(kind);
            });
            if (closed) { await unsubscribe(); return; }
            subscriptions.push(unsubscribe);
          }
          send("ready");
        } catch {
          cleanup();
          try { controller.error(new Error("No se pudo conectar al chat.")); } catch { /* Already closed. */ }
        }
      },
      cancel: cleanup,
    });
    return new Response(stream, { headers: { "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "Content-Type": "text/event-stream" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No autorizado." }, { status: 403 });
  }
}
