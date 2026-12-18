"use client";

import { useEffect } from "react";

type KurulumIstemi = Event & { prompt: () => Promise<unknown> };
let istem: KurulumIstemi | null = null;
const dinleyenler = new Set<() => void>();
const degisti = (yeni: KurulumIstemi | null) => { istem = yeni; dinleyenler.forEach((d) => d()); };

export const kurulumIstemi = () => istem;
export const kurulumuIzle = (d: () => void) => { dinleyenler.add(d); return () => void dinleyenler.delete(d); };

/** Servis çalışanını kaydeder ve tarayıcının kurulum istemini saklar; istem sayfa açılırken bir kez gelir. */
export function UygulamaKaydi() {
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    const gelince = (e: Event) => { e.preventDefault(); degisti(e as KurulumIstemi); };
    const kurulunca = () => degisti(null);
    addEventListener("beforeinstallprompt", gelince);
    addEventListener("appinstalled", kurulunca);
    return () => { removeEventListener("beforeinstallprompt", gelince); removeEventListener("appinstalled", kurulunca); };
  }, []);
  return null;
}

/** Çıkış yapılınca bu cihaza bildirim gelmesin: ortak bilgisayarda başkası görebilir. */
export function CihaziAyir() {
  useEffect(() => {
    navigator.serviceWorker?.getRegistration().then((k) => k?.pushManager?.getSubscription()).then((a) => a?.unsubscribe()).catch(() => {});
  }, []);
  return null;
}
