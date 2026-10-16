import "server-only";
import { createHash } from "node:crypto";
import webpush from "web-push";
import { z } from "zod";
import { getAdminPocketBase } from "./pocketbase-server";

// Restrict destinations: a submitted endpoint must never let the server contact
// arbitrary hosts or private network services.
const endpoint = z.string().url().max(2048).refine((value) => {
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password && !url.port &&
    (url.hostname === "fcm.googleapis.com" || url.hostname === "updates.push.services.mozilla.com" ||
      url.hostname.endsWith(".notify.windows.com") || url.hostname === "web.push.apple.com");
}, "El servicio de notificaciones no está admitido.");
const subscriptionSchema = z.object({
  endpoint,
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  }),
});

export function pushConfiguration() {
  return { publicKey: process.env.VAPID_PUBLIC_KEY ?? "", enabled: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT) };
}

const endpointHash = (value: string) => createHash("sha256").update(value).digest("hex");

export async function savePushSubscription(userId: string, input: unknown) {
  if (!pushConfiguration().enabled) throw new Error("Las notificaciones aún no están configuradas.");
  const subscription = subscriptionSchema.parse(input);
  const pb = await getAdminPocketBase();
  const hash = endpointHash(subscription.endpoint);
  const records = await pb.collection("push_subscriptions").getFullList({ filter: pb.filter("endpointHash = {:hash}", { hash }) });
  const data = { userId, endpointHash: hash, subscription };
  if (records[0]) await pb.collection("push_subscriptions").update(records[0].id, data);
  else await pb.collection("push_subscriptions").create(data);
}

export async function removePushSubscription(userId: string, input: unknown) {
  const value = endpoint.parse(input);
  const pb = await getAdminPocketBase();
  const records = await pb.collection("push_subscriptions").getFullList({
    filter: pb.filter("userId = {:userId} && endpointHash = {:hash}", { userId, hash: endpointHash(value) }),
  });
  await Promise.all(records.map((record) => pb.collection("push_subscriptions").delete(record.id)));
}

export async function notifyConversationMembers(conversationId: string, senderId: string, appName = "Mesa de Entrada") {
  if (!pushConfiguration().enabled) return;
  const pb = await getAdminPocketBase();
  const members = await pb.collection("conversation_members").getFullList({
    filter: pb.filter("conversationId = {:conversationId} && userId != {:senderId}", { conversationId, senderId }),
  });
  for (const member of members) {
    const user = await pb.collection("users").getOne(String(member.userId));
    if (user.active !== true) continue;
    const subscriptions = await pb.collection("push_subscriptions").getFullList({ filter: pb.filter("userId = {:id}", { id: user.id }) });
    await Promise.all(subscriptions.map(async (record) => {
      try {
        const subscription = subscriptionSchema.parse(record.subscription);
        // Generic content protects private messages on a locked screen.
        await webpush.sendNotification(subscription, JSON.stringify({ title: appName, body: "Tenés un mensaje nuevo. Abrí el chat para leerlo.", conversationId }), {
          vapidDetails: { subject: process.env.VAPID_SUBJECT!, publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! },
          TTL: 3600, timeout: 5000,
        });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await pb.collection("push_subscriptions").delete(record.id);
        else console.error("No se pudo entregar una notificación push.");
      }
    }));
  }
}
