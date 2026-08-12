import { markMessageRead } from "@/lib/store";

export async function PATCH(_request: Request, context: RouteContext<"/api/messages/[id]/read">) {
  try {
    const { id } = await context.params;
    const message = await markMessageRead(id);
    return Response.json({ message });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo marcar como leido." },
      { status: 400 },
    );
  }
}
