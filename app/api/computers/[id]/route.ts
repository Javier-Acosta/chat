import { getComputer, updateComputer } from "@/lib/store";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(_request: Request, context: RouteContext<"/api/computers/[id]">) {
  const { id } = await context.params;
  const computer = await getComputer(id);

  if (!computer) {
    return Response.json({ error: "Computadora no encontrada." }, { status: 404 });
  }

  return Response.json({ computer });
}

export async function PATCH(request: Request, context: RouteContext<"/api/computers/[id]">) {
  const unauthorized = requireAdmin(request);

  if (unauthorized) {
    return unauthorized;
  }

  try {
    const { id } = await context.params;
    const computer = await updateComputer(id, await request.json());
    return Response.json({ computer });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo actualizar la computadora." },
      { status: 400 },
    );
  }
}
