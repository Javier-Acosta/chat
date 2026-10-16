self.addEventListener("install", (event) => {
  // This worker only handles notifications, so it can replace the old version
  // without waiting for every open chat tab to close.
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(data.title || "Mesa de Entrada", {
    body: data.body || "Tenés un mensaje nuevo.",
    tag: data.conversationId || "chat",
    renotify: true,
    data: { url: "/" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) return client.focus();
    }
    return self.clients.openWindow("/");
  })());
});
