import { listMessages, sendMessage } from "@/lib/store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const computerId = url.searchParams.get("computerId") ?? undefined;
  return Response.json({ messages: await listMessages(computerId) });
}

export async function POST(request: Request) {
  try {
    const message = await sendMessage(await request.json());
    return Response.json({ message }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo enviar el mensaje." },
      { status: 400 },
    );
  }
}
