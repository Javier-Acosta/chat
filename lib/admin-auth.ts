import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE = "app_chat_admin";

function adminToken() {
  const email = process.env.POCKETBASE_ADMIN_EMAIL ?? "";
  const password = process.env.POCKETBASE_ADMIN_PASSWORD ?? "";
  return createHash("sha256").update(`${email}:${password}:app-chat-admin`).digest("hex");
}

export function hasAdminCredentials() {
  return Boolean(process.env.POCKETBASE_ADMIN_EMAIL && process.env.POCKETBASE_ADMIN_PASSWORD);
}

export function verifyAdminCredentials(email: unknown, password: unknown) {
  if (typeof email !== "string" || typeof password !== "string") {
    return false;
  }

  const expectedEmail = process.env.POCKETBASE_ADMIN_EMAIL ?? "";
  const expectedPassword = process.env.POCKETBASE_ADMIN_PASSWORD ?? "";
  const emailMatch = safeEqual(email, expectedEmail);
  const passwordMatch = safeEqual(password, expectedPassword);

  return emailMatch && passwordMatch;
}

export function createAdminCookie() {
  return `${ADMIN_COOKIE}=${adminToken()}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800`;
}

export function clearAdminCookie() {
  return `${ADMIN_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

export function isAdminRequest(request: NextRequest | Request) {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const token = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ADMIN_COOKIE}=`))
    ?.slice(ADMIN_COOKIE.length + 1);

  return typeof token === "string" && safeEqual(token, adminToken());
}

export function requireAdmin(request: NextRequest | Request) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "Se requiere login de administrador." }, { status: 401 });
  }

  return null;
}

function safeEqual(actual: string, expected: string) {
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);

  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(actualBuffer, expectedBuffer);
}
