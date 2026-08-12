import { authenticateUser, sessionCookie } from "@/lib/chat-auth";
import { redeemInvitation } from "@/lib/chat-store";
import { email, password } from "@/lib/chat-validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    await redeemInvitation({ token: body.token, email: body.email, password: body.password, name: body.name });
    const result = await authenticateUser(email(body.email), password(body.password));
    return Response.json({ user: result.user }, { status: 201, headers: { "Set-Cookie": sessionCookie(result.token) } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo activar la cuenta." }, { status: 400 });
  }
}
