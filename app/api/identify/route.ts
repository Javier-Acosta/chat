import type { NextRequest } from "next/server";
import { getRequestIp } from "@/lib/network";
import { findActiveComputerByIp } from "@/lib/store";

export async function GET(request: NextRequest) {
  const ipAddress = getRequestIp(request);
  const computer = await findActiveComputerByIp(ipAddress);

  return Response.json({
    ipAddress,
    configured: Boolean(computer),
    computer,
  });
}
