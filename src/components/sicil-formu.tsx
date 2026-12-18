"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { EN_BUYUK_DOSYA, KABUL_EDILEN, buyukDosya } from "@/lib/dosya";
import { SICIL_NOTLARI, SICIL_OLCUTLERI } from "@/lib/teslim";

export function SicilFormu({ basvuruId, bugun, var: kayitli }: { basvuruId: string; bugun: string; var: boolean }) {
  const yonlendirici = useRouter();
  const [hata, setHata] = useState<string | null>(null);
  const [gidiyor, setGidiyor] = useState(false);
  const [yenileniyor, yenile] = useTransition();

  async function gonder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const veri = new FormData(form);
    const dosya = veri.get("dosya");
    setHata(null);
    if (dosya instanceof File && dosya.size > EN_BUYUK_DOSYA) return setHata(buyukDosya(EN_BUYUK_DOSYA));
    setGidiyor(true);
    try {
      const y = await fetch(`/api/basvuru/${basvuruId}/sicil`, { method: "POST", body: veri });
      if (y.ok) {
        form.reset();
        yenile(() => yonlendirici.refresh());
      } else setHata(((await y.json().catch(() => null)) as { hata?: string } | null)?.hata ?? "Kaydedilemedi. Biraz sonra yeniden dene.");
    } catch {
      setHata("Bağlantı koptu. İnternetini kontrol edip yeniden dene.");
    } finally {
      setGidiyor(false);
    }
  }

  return (
    <details className="sayfa p-5" open={!kayitli}>
      <summary className="cursor-pointer font-semibold">{kayitli ? "Sicil fişini düzelt" : "Sicil fişini arşivle"}</summary>
      <form onSubmit={gonder} className="mt-4 grid gap-3">
        <label className="alan"><span>Zarfın teslim alındığı gün</span><input className="girdi" type="date" name="teslimAlindi" required max={bugun} defaultValue={bugun} /></label>
        {SICIL_OLCUTLERI.map(([ad, etiket]) => (
          <label key={ad} className="alan"><span>{etiket}</span>
            <select className="girdi" name={ad} required defaultValue=""><option value="" disabled>Fişteki notu seç</option>{SICIL_NOTLARI.map(([d, m]) => <option key={d} value={d}>{m}</option>)}</select>
          </label>
        ))}
        <label className="alan"><span>Taranmış fiş</span><input className="girdi py-2" type="file" name="dosya" accept={KABUL_EDILEN} required /></label>
        <p aria-live="polite" className={hata ? "border-l-4 border-kase pl-3" : "sr-only"}>{hata}</p>
        <div><button className="dugme" disabled={gidiyor || yenileniyor}>{gidiyor || yenileniyor ? "Kaydediliyor" : "Arşive kaydet"}</button></div>
      </form>
    </details>
  );
}
