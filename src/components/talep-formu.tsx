"use client";

import { useState } from "react";
import { talepAc } from "@/app/ogrenci/islemler";
import { NEDEN_ADI, TALEP_ADI } from "@/lib/durum";
import { Form, Gonder } from "./form";

/** Onaydan sonra iptal ya da tarih değişikliği isteği */
export function TalepFormu({ id, turler, enErken }: { id: string; turler: (keyof typeof TALEP_ADI)[]; enErken: string }) {
  const [tur, setTur] = useState(turler[0]);
  return (
    <Form eylem={talepAc.bind(null, id)} className="mt-4 grid max-w-xl gap-4">
      <label className="alan"><span>Ne istiyorsun?</span><select className="girdi" name="tur" value={tur} onChange={(e) => setTur(e.target.value as typeof tur)}>{turler.map((t) => <option key={t} value={t}>{TALEP_ADI[t]}</option>)}</select></label>
      <label className="alan"><span>Sebep</span><select className="girdi" name="neden" defaultValue="" required><option value="" disabled>Seç</option>{Object.entries(NEDEN_ADI).map(([d, ad]) => <option key={d} value={d}>{ad}</option>)}</select></label>
      {tur === "TARIH" && <label className="alan"><span>Yeni başlangıç tarihi</span><input className="girdi" type="date" name="yeniBaslangic" min={enErken} required /></label>}
      <label className="alan"><span>Açıklama</span><textarea className="girdi" name="aciklama" rows={4} required minLength={20} maxLength={1000} /><span className="ipucu">Yalnızca işyerinden kaynaklanan ya da sağlık gibi çok geçerli sebepler kabul edilir.</span></label>
      <div><Gonder onay={tur === "IPTAL" ? "Staj iptali istensin mi? Karar komisyonundur." : undefined}>İsteği komisyona gönder</Gonder></div>
    </Form>
  );
}
