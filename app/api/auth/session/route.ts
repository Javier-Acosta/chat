import { authenticateUser, clearSessionCookie, getCurrentUser, sessionCookie } from "@/lib/chat-auth";
import { email, password } from "@/lib/chat-validation";

export async function GET() {
  return Response.json({ user: await getCurrentUser() });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = await authenticateUser(email(body.email), password(body.password));
    return Response.json({ user: result.user }, { headers: { "Set-Cookie": sessionCookie(result.token) } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo iniciar sesión." }, { status: 401 });
  }
}

export async function DELETE() {
  return Response.json({ user: null }, { headers: { "Set-Cookie": clearSessionCookie() } });
}
