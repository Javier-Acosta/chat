import type { NextRequest } from "next/server";
import { getRequestIp } from "@/lib/network";
import { heartbeat, listMessages } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const ipAddress = typeof body.ipAddress === "string" ? body.ipAddress : getRequestIp(request);
  const since = typeof body.since === "string" ? new Date(body.since).getTime() : 0;
  const result = await heartbeat({ ipAddress, kind: "windows-notifier" });

  if (!result.computer) {
    return Response.json({
      configured: false,
      ipAddress,
      computer: null,
      messages: [],
    });
  }

  const messages = (await listMessages(result.computer.id)).filter(
    (message) => message.senderSide === "mesa" && new Date(message.created).getTime() > since,
  );

  return Response.json({
    configured: true,
    ipAddress,
    computer: result.computer,
    messages,
  });
}
