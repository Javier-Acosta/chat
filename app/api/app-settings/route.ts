import { requireChatAdmin } from "@/lib/chat-auth";
import { getChatSettings, updateChatSettings } from "@/lib/chat-store";

export async function GET() {
  try {
    return Response.json({ settings: await getChatSettings() });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo leer la configuración." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  try {
    await requireChatAdmin();
    return Response.json({ settings: await updateChatSettings(await request.json()) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo guardar la configuración." }, { status: 400 });
  }
}
