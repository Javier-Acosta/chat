import type { NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSnapshot } from "@/lib/store";

export async function GET(request: NextRequest) {
  const snapshot = await getSnapshot();

  if (!isAdminRequest(request)) {
    snapshot.audits = [];
    snapshot.computers = snapshot.computers.filter((computer) => computer.active);
  }

  return Response.json(snapshot);
}
