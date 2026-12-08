const CACHE_PREFIX = "sleep-app-";
const CACHE_NAME = "sleep-app-v1";
const STATIC_ASSETS = [
  "/sleep/manifest.webmanifest",
  "/sleep/icon-192.png",
  "/sleep/icon-512.png",
  "/sleep/icon-maskable-512.png",
  "/icon.svg",
];

const OFFLINE_SLEEP_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>晚安小记 - 离线安心页</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #faf9f5;
      --card: #ffffff;
      --sub: #f3f1e9;
      --fg: #1c1b18;
      --muted: #6e6a63;
      --accent: #2f5e40;
      --accent-soft: #e6efe8;
      --border: #e5e1d8;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #131519;
        --card: #181b21;
        --sub: #1f232b;
        --fg: #efece6;
        --muted: #9d9890;
        --accent: #7ea98c;
        --accent-soft: #1a3528;
        --border: #2b303a;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: var(--bg);
      color: var(--fg);
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Helvetica Neue", sans-serif;
    }
    .card {
      width: 100%;
      max-width: 400px;
      padding: 26px 22px;
      border-radius: 24px;
      background: var(--card);
      border: 1px solid var(--border);
      text-align: center;
    }
    .tag {
      display: inline-block;
      font-size: 12px;
      font-weight: 600;
      color: var(--accent);
      background: var(--accent-soft);
      padding: 4px 12px;
      border-radius: 999px;
      margin-bottom: 14px;
    }
    h1 {
      font-size: 19px;
      line-height: 1.45;
      margin: 0 0 8px;
      font-weight: 600;
    }
    .lead {
      font-size: 13px;
      line-height: 1.65;
      color: var(--muted);
      margin: 0 0 18px;
    }
    .breath-box {
      background: var(--sub);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 16px 14px;
      margin-bottom: 18px;
    }
    .orb {
      width: 72px;
      height: 72px;
      margin: 4px auto 12px;
      border-radius: 999px;
      background: var(--accent-soft);
      border: 2px solid var(--accent);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      font-weight: 600;
      color: var(--accent);
      transition: transform 0.8s ease;
    }
    .orb.inhale { transform: scale(1.14); }
    .orb.hold { transform: scale(1.14); }
    .orb.exhale { transform: scale(0.92); }
    .phase {
      font-size: 14px;
      font-weight: 600;
      margin: 0 0 4px;
    }
    .rhythm {
      font-size: 12px;
      color: var(--muted);
      margin: 0 0 12px;
      line-height: 1.5;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    button {
      width: 100%;
      border-radius: 14px;
      padding: 11px 16px;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
    }
    .btn-primary {
      border: 1px solid var(--accent);
      background: var(--accent);
      color: #ffffff;
    }
    @media (prefers-color-scheme: dark) {
      .btn-primary { color: #0f1411; }
    }
    .btn-soft {
      border: 1px solid var(--border);
      background: transparent;
      color: var(--fg);
      font-size: 13px;
      padding: 9px 14px;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="tag">晚安小记 离线模式</div>
    <h1>暂时没有连上网，先放慢呼吸吧</h1>
    <p class="lead">你的记录会在重新联网后继续同步。如果现在已经准备睡了，可以先跟着做一轮 15 秒 4-4-7 慢呼吸。</p>
    <section class="breath-box" aria-live="polite">
      <div id="orb" class="orb">15s</div>
      <p id="phase" class="phase">4-4-7 慢呼吸（共 15 秒）</p>
      <p id="rhythm" class="rhythm">吸气 4 秒 / 屏息 4 秒 / 慢呼 7 秒</p>
      <button id="breathBtn" type="button" class="btn-soft">开始 15 秒 4-4-7 呼吸</button>
    </section>
    <div class="actions">
      <button type="button" class="btn-primary" onclick="window.location.reload()">重新连接</button>
    </div>
  </main>
  <script>
    (function () {
      var timer = null;
      var orb = document.getElementById("orb");
      var phase = document.getElementById("phase");
      var btn = document.getElementById("breathBtn");
      var elapsed = 0;

      function render(sec) {
        if (sec < 4) {
          orb.className = "orb inhale";
          orb.textContent = (4 - sec) + "s";
          phase.textContent = "慢慢用鼻吸气（4 秒）";
        } else if (sec < 8) {
          orb.className = "orb hold";
          orb.textContent = (8 - sec) + "s";
          phase.textContent = "轻柔屏息停一下（4 秒）";
        } else if (sec < 15) {
          orb.className = "orb exhale";
          orb.textContent = (15 - sec) + "s";
          phase.textContent = "缓缓吐气放松肩膀（7 秒）";
        } else {
          orb.className = "orb";
          orb.textContent = "完成";
          phase.textContent = "这一轮 15 秒慢呼吸已完成，安心休息吧";
          btn.textContent = "再来一轮 15 秒呼吸";
          clearInterval(timer);
          timer = null;
        }
      }

      btn.addEventListener("click", function () {
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
        elapsed = 0;
        btn.textContent = "重新开始 15 秒";
        render(0);
        timer = setInterval(function () {
          elapsed += 1;
          render(elapsed);
        }, 1000);
      });
    })();
  </script>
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
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isCacheableStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname === "/sleep/icon-192.png" ||
    pathname === "/sleep/icon-512.png" ||
    pathname === "/sleep/icon-maskable-512.png" ||
    pathname === "/sleep/manifest.webmanifest" ||
    pathname === "/icon.svg"
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache or intercept /api/ responses across visitor cookies.
  if (url.pathname.startsWith("/api/")) return;

  // Navigation requests are strictly network-first and never cached in SW.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(OFFLINE_SLEEP_HTML, {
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

  // Only cache immutable build chunks and static icon/manifest assets.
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
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "晚安小记 轻声提醒";
  const body = data.body || "我们一起来完成今晚最后的收尾动作吧。";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/sleep/icon-192.png",
      badge: "/sleep/icon-192.png",
      tag: "sleep-app-cue",
      data: { url: "/sleep" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/sleep";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes("/sleep") && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
