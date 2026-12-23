// Yalnızca çevrimdışı sayfası saklanır. Kişisel sayfalar ve belgeler cihazda önbelleğe alınmaz.
const DEPO = "sys-2";
const DOSYALAR = ["/cevrimdisi.html", "/simgeler/simge-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(DEPO).then((d) => d.addAll(DOSYALAR)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((a) => a !== DEPO).map((a) => caches.delete(a)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const yol = new URL(e.request.url).pathname;
  if (e.request.mode === "navigate" && !yol.startsWith("/api/")) e.respondWith(fetch(e.request).catch(() => caches.match("/cevrimdisi.html")));
  else if (DOSYALAR.includes(yol)) e.respondWith(caches.match(yol).then((y) => y ?? fetch(e.request)));
});

self.addEventListener("push", (e) => {
  let b = {};
  try { b = e.data.json(); } catch { /* boş bildirim */ }
  e.waitUntil(self.registration.showNotification(b.baslik ?? "Staj Yönetim Sistemi", {
    body: b.metin ?? "Yeni bir bildirimin var.", icon: "/simgeler/simge-192.png", badge: "/simgeler/rozet.png", lang: "tr", tag: b.kimlik, data: { yol: b.yol ?? "/bildirimler" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const hedef = new URL(e.notification.data?.yol ?? "/bildirimler", self.location.origin);
  if (hedef.origin !== self.location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(async (l) => {
    const acik = l.find((c) => "navigate" in c);
    if (!acik) return self.clients.openWindow(hedef.href);
    await acik.navigate(hedef.href).catch(() => self.clients.openWindow(hedef.href));
    return acik.focus();
  }));
});
