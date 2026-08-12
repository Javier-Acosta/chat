import assert from "node:assert/strict";
import test from "node:test";

const requiredString = (value, label, maxLength = 1000) => {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} es obligatorio.`);
  const text = value.trim();
  if (text.length > maxLength) throw new Error(`${label} supera el máximo permitido.`);
  return text;
};
const email = (value) => {
  const result = requiredString(value, "El correo", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) throw new Error("El correo no es válido.");
  return result;
};

test("normaliza un correo invitado", () => assert.equal(email("  Persona@Ejemplo.com "), "persona@ejemplo.com"));
test("rechaza un correo inválido", () => assert.throws(() => email("sin-arroba"), /no es válido/));
test("rechaza mensajes vacíos", () => assert.throws(() => requiredString("  ", "El mensaje"), /obligatorio/));
