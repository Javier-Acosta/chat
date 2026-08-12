import type { NextRequest } from "next/server";
import { clearAdminCookie, createAdminCookie, hasAdminCredentials, isAdminRequest, verifyAdminCredentials } from "@/lib/admin-auth";

export async function GET(request: NextRequest) {
  return Response.json({
    authenticated: isAdminRequest(request),
    configured: hasAdminCredentials(),
  });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));

  if (!verifyAdminCredentials(body.email, body.password)) {
    return Response.json({ error: "Credenciales invalidas." }, { status: 401 });
  }

  return Response.json(
    { authenticated: true },
    {
      headers: {
        "Set-Cookie": createAdminCookie(),
      },
    },
  );
}

export async function DELETE() {
  return Response.json(
    { authenticated: false },
    {
      headers: {
        "Set-Cookie": clearAdminCookie(),
      },
    },
  );
}
