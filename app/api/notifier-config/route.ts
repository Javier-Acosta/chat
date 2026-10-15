export const dynamic = "force-dynamic";

export async function GET() {
  const pocketBaseUrl = process.env.NEXT_PUBLIC_POCKETBASE_URL;
  if (!pocketBaseUrl) return Response.json({ error: "El servicio de identidad no está configurado." }, { status: 503 });
  return Response.json({ pocketBaseUrl });
}
