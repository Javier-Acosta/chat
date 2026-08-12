import { createComputer, listComputers } from "@/lib/store";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET() {
  return Response.json({ computers: await listComputers() });
}

export async function POST(request: Request) {
  const unauthorized = requireAdmin(request);

  if (unauthorized) {
    return unauthorized;
  }

  try {
    const body = await request.json();
    const computer = await createComputer(body);
    return Response.json({ computer }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo registrar la computadora." },
      { status: 400 },
    );
  }
}
