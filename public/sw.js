// Minimal service worker: lets phones and desktops install the app.
// It always goes to the network (your data is live), and shows a simple page if you're offline.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          "<!doctype html><meta name=viewport content='width=device-width'><body style='font-family:system-ui;padding:2rem;text-align:center'><h2>You're offline</h2><p>The Whole Shebang needs a connection. Try again in a moment.</p>",
          { headers: { "Content-Type": "text/html" } },
        ),
    ),
  );
});
