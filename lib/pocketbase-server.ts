import PocketBase from "pocketbase";

const globalPb = globalThis as typeof globalThis & {
  __appChatPocketBase?: PocketBase;
};

export function isPocketBaseConfigured() {
  return Boolean(process.env.POCKETBASE_URL ?? process.env.NEXT_PUBLIC_POCKETBASE_URL);
}

export function getPocketBase() {
  const url = process.env.POCKETBASE_URL ?? process.env.NEXT_PUBLIC_POCKETBASE_URL;
  if (!url) {
    throw new Error("NEXT_PUBLIC_POCKETBASE_URL no esta configurada.");
  }

  globalPb.__appChatPocketBase ??= new PocketBase(url);
  globalPb.__appChatPocketBase.autoCancellation(false);
  return globalPb.__appChatPocketBase;
}

export async function getAdminPocketBase() {
  const pb = getPocketBase();
  const email = process.env.POCKETBASE_ADMIN_EMAIL;
  const password = process.env.POCKETBASE_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error("Credenciales admin de PocketBase no configuradas.");
  }

  if (!pb.authStore.isValid || !pb.authStore.isSuperuser) {
    await pb.collection("_superusers").authWithPassword(email, password);
  }

  return pb;
}

export function isPocketBaseUnavailable(error: unknown) {
  const details = stringifyError(error);

  return (
    details.includes("fetch failed") ||
    details.includes("Failed to connect") ||
    details.includes("EACCES") ||
    details.includes("ECONNREFUSED") ||
    details.includes("ClientResponseError 0") ||
    details.includes("NEXT_PUBLIC_POCKETBASE_URL")
  );
}

function stringifyError(error: unknown) {
  if (error instanceof Error) {
    const cause = "cause" in error ? String(error.cause) : "";
    return `${error.name} ${error.message} ${cause}`;
  }

  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}
