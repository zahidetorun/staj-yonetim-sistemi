"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { buyukDosya, EN_BUYUK_DOSYA, KABUL_EDILEN } from "@/lib/dosya";

export function BelgeYukle({ adres, tur, ad, yuklu, etiket = "İmzalı taramayı yükle", sinir = EN_BUYUK_DOSYA, kabul = KABUL_EDILEN }: { adres: string; tur: string; ad: string; yuklu: boolean; etiket?: string; sinir?: number; kabul?: string }) {
  const yonlendirici = useRouter();
  const girdi = useRef<HTMLInputElement>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [yenileniyor, yenile] = useTransition();
  const mesgul = yukleniyor || yenileniyor;

  async function yukle(dosya: File | undefined) {
    if (!dosya) return;
    setHata(null);
    if (dosya.size > sinir) return setHata(buyukDosya(sinir));
    setYukleniyor(true);
    try {
      const veri = new FormData();
      veri.set("tur", tur);
      veri.set("dosya", dosya);
      const y = await fetch(adres, { method: "POST", body: veri });
      if (y.ok) yenile(() => yonlendirici.refresh());
      else setHata(((await y.json().catch(() => null)) as { hata?: string } | null)?.hata ?? "Yüklenemedi. Biraz sonra yeniden dene.");
    } catch {
      setHata("Bağlantı koptu. İnternetini kontrol edip yeniden dene.");
    } finally {
      setYukleniyor(false);
      if (girdi.current) girdi.current.value = "";
    }
  }

  return (
    <div>
      <label className={`dugme ${yuklu ? "dugme-ikincil" : ""} has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-murekkep-acik ${mesgul ? "pointer-events-none opacity-55" : ""}`}>
        <input ref={girdi} type="file" accept={kabul} className="sr-only" disabled={mesgul} aria-label={`${ad}: tarama yükle`} onChange={(e) => yukle(e.target.files?.[0])} />
        {mesgul ? "Yükleniyor" : yuklu ? "Başka tarama yükle" : etiket}
      </label>
      <p aria-live="polite" className={hata ? "mt-2 border-l-4 border-kase pl-3" : "sr-only"}>{hata}</p>
    </div>
  );
}
