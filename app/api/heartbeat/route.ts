import type { NextRequest } from "next/server";
import { getRequestIp } from "@/lib/network";
import { heartbeat } from "@/lib/store";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const ipAddress = typeof body.ipAddress === "string" ? body.ipAddress : getRequestIp(request);
    const kind = body.kind === "windows-notifier" ? "windows-notifier" : "browser";
    const result = await heartbeat({ ipAddress, kind });

    return Response.json({
      ipAddress,
      configured: Boolean(result.computer),
      computer: result.computer,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo registrar presencia." },
      { status: 400 },
    );
  }
}
