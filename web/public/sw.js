const CACHE_NAME = "night-harbor-v2";
const STATIC_ASSETS = ["/manifest.webmanifest", "/icon.svg"];

const OFFLINE_SANCTUARY_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>夜泊 Night Harbor · Offline</title>
  <style>
    :root {
      color-scheme: dark light;
      --bg: #090b12;
      --card: #121726;
      --fg: #eef1f7;
      --muted: #98a2b8;
      --accent: #e5b869;
      --border: rgba(255, 255, 255, 0.12);
    }
    @media (prefers-color-scheme: light) {
      :root {
        --bg: #faf9f5;
        --card: #ffffff;
        --fg: #1d2230;
        --muted: #61697c;
        --accent: #b87b24;
        --border: rgba(29, 34, 48, 0.12);
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: var(--bg);
      color: var(--fg);
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif;
    }
    .card {
      max-width: 420px;
      width: 100%;
      padding: 28px 24px;
      border-radius: 20px;
      background: var(--card);
      border: 1px solid var(--border);
      text-align: center;
    }
    .tag {
      display: inline-block;
      font-size: 12px;
      letter-spacing: 0.08em;
      color: var(--accent);
      margin-bottom: 10px;
    }
    h1 { font-size: 20px; line-height: 1.45; margin: 0 0 10px; font-weight: 600; }
    p { font-size: 14px; line-height: 1.65; color: var(--muted); margin: 0 0 18px; }
    button {
      border: 1px solid var(--border);
      background: transparent;
      color: var(--fg);
      padding: 10px 18px;
      border-radius: 999px;
      font-size: 14px;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="tag">夜泊 · NIGHT HARBOR</div>
    <h1>当前处于离线 · 先调暗屏幕安心呼吸，联网后自动同步</h1>
    <p>You're offline · Rest easy, changes sync when back online.</p>
    <button type="button" onclick="window.location.reload()">重新连接 / Retry</button>
  </main>
</body>
</html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

function isCacheableStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname === "/icon.svg" ||
    pathname === "/manifest.webmanifest"
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Personalized SSR HTML must always be network-first and NEVER cached across cookie switches.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(OFFLINE_SANCTUARY_HTML, {
            status: 503,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          }),
      ),
    );
    return;
  }

  // Immutable static assets use cache-first with background revalidation.
  if (isCacheableStaticAsset(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.status === 200 && response.type === "basic") {
              const copy = response.clone();
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(request, copy))
                .catch(() => undefined);
            }
            return response;
          })
          .catch(() => undefined);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        return networkPromise.then(
          (res) => res || new Response("", { status: 504, statusText: "Offline" }),
        );
      }),
    );
  }
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || "夜泊 · 轻声提醒";
  const body = data.body || "到点先停靠一下，留 15 分钟给今天自己吧。";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: "night-harbor-cue",
    }),
  );
});
