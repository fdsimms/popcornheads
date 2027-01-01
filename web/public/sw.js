// Keeps Popcornheads's own files (the page and its scripts, styles and icons) so the app opens with no signal.
// It never touches the server's answers, which go straight to the network.
const CACHE = "popcornheads-v2";
const SCOPE = new URL(self.registration.scope).pathname;

// The page and what it loads are kept right away, so the app opens with no signal after a single visit.
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    fetch(SCOPE)
      .then(async (res) => {
        if (!res.ok) return;
        const cache = await caches.open(CACHE);
        await cache.put(SCOPE, res.clone());
        await cache.addAll([...(await res.text()).matchAll(/"(\/assets\/[^"]+)"/g)].map((m) => m[1]));
      })
      .catch(() => {}),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

/** After a new page is cached, drops cached scripts and styles it no longer uses, so old builds don't pile up. */
async function prune(html) {
  const cache = await caches.open(CACHE);
  const used = new Set([...html.matchAll(/["'(](\/[^"')\s]*assets\/[^"')\s]+)/g)].map((m) => m[1]));
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (path.includes("/assets/") && !used.has(path)) await cache.delete(request);
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE) || /^\/(api|calendar)\//.test(url.pathname)) return;

  if (request.mode === "navigate") {
    // The page: the network first, so a new version shows up, and the last copy when there's no signal.
    event.respondWith(
      fetch(request).then(
        async (res) => {
          // The server is starting again, as it does for each new version. The page tries by itself until it's back.
          if (res.status >= 500) return (await caches.match(SCOPE)) ?? res;
          if (res.ok) {
            const copy = res.clone();
            event.waitUntil(
              caches.open(CACHE).then(async (cache) => {
                await cache.put(SCOPE, copy.clone());
                await prune(await copy.text());
              }),
            );
          }
          return res;
        },
        async () => (await caches.match(SCOPE)) ?? Response.error(),
      ),
    );
    return;
  }

  // Scripts, styles and icons have a new name whenever they change, so a copy can be used as it is.
  if (url.pathname.includes("/assets/") || /\.png$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
            }
            return res;
          }),
      ),
    );
  }
});

// A notification from the server (server/src/push.ts): a title, a line of text and where tapping it goes.
self.addEventListener("push", (event) => {
  let note = {};
  try {
    note = event.data ? event.data.json() : {};
  } catch {
    // Not what the server sends: show nothing special.
  }
  event.waitUntil(
    self.registration.showNotification(note.title || "Popcornheads", {
      body: note.body || "",
      icon: SCOPE + "icon-192.png",
      data: { url: note.url || self.registration.scope },
    }),
  );
});

/** Asks the page that's open to go there by itself (openFromWorker, web/src/push.ts), which keeps what's being typed on it. False when it doesn't answer. */
const goesThere = (page, url) =>
  new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => done(true);
    setTimeout(() => done(false), 1000);
    page.postMessage({ go: url }, [port2]);
  });
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || self.registration.scope;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      // The demo is somebody else's group, so a notification never opens in it.
      const open = windows.find((w) => !/^\/demo(\/|$)/.test(new URL(w.url).pathname)) ?? windows[0];
      if (!open) return self.clients.openWindow(url);
      const page = (await open.focus()) ?? open;
      if (!(await goesThere(page, url))) await page.navigate(url);
    }),
  );
});
