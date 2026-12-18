"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { telegramKoduAl } from "@/app/bildirimler/islemler";
import { Yenile } from "./yenile";
import { kurulumIstemi, kurulumuIzle } from "./uygulama-kaydi";

export function TelegramBagla() {
  const [sonuc, setSonuc] = useState<Awaited<ReturnType<typeof telegramKoduAl>> | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const al = async () => {
    setBekliyor(true);
    setSonuc(await telegramKoduAl().catch(() => ({ hata: "Bağlantı alınamadı. Yeniden dene." })));
    setBekliyor(false);
  };
  if (sonuc && "adres" in sonuc)
    return (
      <div className="grid gap-2">
        <Yenile saniye={4} />
        <div><a className="dugme" href={sonuc.adres} target="_blank" rel="noopener noreferrer">Telegram&apos;da aç</a></div>
        <p className="ipucu">Açılan sohbette “Başlat”a bas. Bağlantı 10 dakika geçerli ve yalnızca senin için; kimseyle paylaşma.</p>
      </div>
    );
  return (
    <>
      <button type="button" className="dugme dugme-ikincil" disabled={bekliyor} onClick={al}>Telegram&apos;ı bağla</button>
      {sonuc && <p className="mt-2 border-l-4 border-kase pl-3">{sonuc.hata}</p>}
    </>
  );
}

type PushDurumu = "bakiliyor" | "yok" | "engelli" | "kapali" | "acik";
const bayt = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export function PushAyari({ anahtar }: { anahtar: string }) {
  const [durum, setDurum] = useState<PushDurumu>("bakiliyor");
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setDurum("yok");
      if (Notification.permission === "denied") return setDurum("engelli");
      const kayit = await navigator.serviceWorker.getRegistration();
      const abonelik = await kayit?.pushManager.getSubscription();
      if (!abonelik) return setDurum("kapali");
      // Bu tarayıcıda daha önce başka hesap açılmış olabilir; abonelik şimdiki hesaba bağlanır.
      setDurum((await sunucuyaYaz(abonelik)) ? "acik" : "kapali");
    })().catch(() => setDurum("kapali"));
  }, []);

  const calistir = async (is: () => Promise<void>) => {
    setMesgul(true); setHata(null);
    try { await is(); } catch { setHata("Olmadı. Tarayıcının bildirim iznini ve internetini kontrol edip yeniden dene."); }
    setMesgul(false);
  };

  const ac = () => calistir(async () => {
    const izin = await Notification.requestPermission();
    if (izin === "denied") return setDurum("engelli");
    if (izin !== "granted") return;
    const kayit = await navigator.serviceWorker.ready;
    const abonelik = await kayit.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bayt(anahtar) });
    if (!(await sunucuyaYaz(abonelik))) { await abonelik.unsubscribe(); throw new Error(); }
    setDurum("acik");
  });

  const kapat = () => calistir(async () => {
    const abonelik = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (abonelik) {
      await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adres: abonelik.endpoint }) });
      await abonelik.unsubscribe();
    }
    setDurum("kapali");
  });

  if (durum === "bakiliyor") return <p className="ipucu">Bakılıyor</p>;
  if (durum === "yok") return <p className="ipucu">Bu tarayıcı desteklemiyor. iPhone&apos;da önce siteyi ana ekrana ekleyip oradan aç.</p>;
  if (durum === "engelli") return <p className="ipucu">Tarayıcıda bildirim izni kapalı. Adres çubuğundaki site ayarlarından izin verip sayfayı yenile.</p>;
  return (
    <>
      <button type="button" className="dugme dugme-ikincil" disabled={mesgul} onClick={durum === "acik" ? kapat : ac}>{durum === "acik" ? "Bu cihazda kapat" : "Bu cihazda aç"}</button>
      {hata && <p className="mt-2 border-l-4 border-kase pl-3">{hata}</p>}
    </>
  );
}

async function sunucuyaYaz(a: PushSubscription) {
  const { keys } = a.toJSON();
  const y = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adres: a.endpoint, p256dh: keys?.p256dh, auth: keys?.auth }) });
  return y.ok;
}

export function KurDugmesi() {
  const istem = useSyncExternalStore(kurulumuIzle, kurulumIstemi, () => null);
  const kurulu = useSyncExternalStore(() => () => {}, () => matchMedia("(display-mode: standalone)").matches, () => false);
  if (kurulu) return <p className="ipucu">Zaten uygulama olarak açık.</p>;
  if (istem) return <button type="button" className="dugme dugme-ikincil" onClick={() => istem.prompt()}>Uygulamayı kur</button>;
  return <p className="ipucu">Tarayıcı menüsünden “Uygulamayı yükle” ya da “Ana ekrana ekle” seç. iPhone&apos;da paylaş düğmesinin altında.</p>;
}
