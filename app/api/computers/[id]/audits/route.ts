import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { listAudits } from "@/lib/store";

export async function GET(request: NextRequest, context: RouteContext<"/api/computers/[id]/audits">) {
  const unauthorized = requireAdmin(request);

  if (unauthorized) {
    return unauthorized;
  }

  const { id } = await context.params;
  return Response.json({ audits: await listAudits(id) });
}
