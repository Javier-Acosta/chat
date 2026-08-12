import type { NextRequest } from "next/server";

export function getRequestIp(request: NextRequest) {
  const url = new URL(request.url);
  const override = url.searchParams.get("ip");

  if (override) {
    return normalizeRequestIp(override);
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();

  return normalizeRequestIp(forwarded || realIp || "127.0.0.1");
}

function normalizeRequestIp(value: string) {
  const ip = value.trim();

  if (ip === "::1" || ip === "::ffff:127.0.0.1") {
    return "127.0.0.1";
  }

  if (ip.startsWith("::ffff:")) {
    return ip.slice("::ffff:".length);
  }

  return ip;
}
