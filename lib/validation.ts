import type { MessageState } from "./types";

const PRIVATE_IP_PATTERNS = [
  /^10\.(25[0-5]|2[0-4]\d|1?\d?\d)\.(25[0-5]|2[0-4]\d|1?\d?\d)\.(25[0-5]|2[0-4]\d|1?\d?\d)$/,
  /^172\.(1[6-9]|2\d|3[0-1])\.(25[0-5]|2[0-4]\d|1?\d?\d)\.(25[0-5]|2[0-4]\d|1?\d?\d)$/,
  /^192\.168\.(25[0-5]|2[0-4]\d|1?\d?\d)\.(25[0-5]|2[0-4]\d|1?\d?\d)$/,
  /^127\.0\.0\.1$/,
  /^::1$/,
];

export function isPrivateIp(value: string) {
  const ip = value.trim();
  return PRIVATE_IP_PATTERNS.some((pattern) => pattern.test(ip));
}

export function normalizeIp(value: string) {
  return value.trim();
}

export function requireText(value: unknown, field: string) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${field} es obligatorio.`);
  }

  return value.trim();
}

export function validateComputerInput(input: {
  ipAddress?: unknown;
  alias?: unknown;
  sector?: unknown;
}) {
  const ipAddress = normalizeIp(requireText(input.ipAddress, "La IP privada"));
  const alias = requireText(input.alias, "El nombre");
  const sector = typeof input.sector === "string" ? input.sector.trim() : "";

  if (!isPrivateIp(ipAddress)) {
    throw new Error("La IP debe ser privada, por ejemplo 192.168.0.25.");
  }

  return { ipAddress, alias, sector };
}

export function validateMessageText(value: unknown) {
  return requireText(value, "El mensaje");
}

export function assertMessageState(value: string): asserts value is MessageState {
  if (!["sent", "received", "read"].includes(value)) {
    throw new Error("Estado de mensaje invalido.");
  }
}
