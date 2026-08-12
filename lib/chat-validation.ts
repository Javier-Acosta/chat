export function requiredString(value: unknown, label: string, maxLength = 1000) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} es obligatorio.`);
  const text = value.trim();
  if (text.length > maxLength) throw new Error(`${label} supera el máximo permitido.`);
  return text;
}

export function email(value: unknown) {
  const result = requiredString(value, "El correo", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) throw new Error("El correo no es válido.");
  return result;
}

export function password(value: unknown) {
  const result = requiredString(value, "La contraseña", 256);
  if (result.length < 10) throw new Error("La contraseña debe tener al menos 10 caracteres.");
  return result;
}
