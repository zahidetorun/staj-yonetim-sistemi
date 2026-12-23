"use client";

import { useState } from "react";
import { kararVer } from "@/app/komisyon/islemler";
import { KAPSAMLAR } from "@/lib/basvuru";
import { Form, Gonder } from "./form";

const SECENEKLER = [
  ["onayla", "Onayla", "SGK girişi için büroya gönderilecekler listesine eklenir."],
  ["duzeltme", "Düzeltme iste", "Öğrenci yalnızca seçtiğin bölümü düzeltip yeniden gönderir."],
  ["reddet", "Reddet", "Başvuru kapanır. Öğrenci yeni başvuru yapabilir."],
] as const;

export function KararFormu({ id, sorun, donemIci }: { id: string; sorun: number; donemIci: boolean }) {
  const [karar, setKarar] = useState<string>("");
  const dugme = SECENEKLER.find(([d]) => d === karar)?.[1] ?? "Kararı kaydet";
  return (
    <Form eylem={kararVer.bind(null, id)} className="sayfa grid gap-4 p-5">
      <fieldset className="grid gap-2">
        <legend className="sr-only">Karar</legend>
        {SECENEKLER.map(([deger, ad, aciklama]) => (
          <label key={deger} className="flex cursor-pointer items-start gap-3 rounded-xl border border-cizgi p-3 has-checked:border-lacivert has-checked:bg-buz">
            <input type="radio" name="karar" value={deger} required checked={karar === deger} onChange={() => setKarar(deger)} className="mt-1 size-4 accent-lacivert" />
            <span><span className="font-semibold">{ad}</span><span className="ipucu block">{aciklama}</span></span>
          </label>
        ))}
      </fieldset>
      {karar === "duzeltme" && (
        <fieldset className="grid gap-1.5">
          <legend className="mb-1 font-semibold">Düzeltilecek bölüm</legend>
          {Object.entries(KAPSAMLAR).filter(([k]) => donemIci || k !== "dersbelge").map(([k, ad]) => (
            <label key={k} className="flex items-center gap-2.5"><input type="checkbox" name="kapsam" value={k} className="size-4.5 accent-lacivert" />{ad}</label>
          ))}
          <p className="ipucu">Bilgi değişirse imzalı form da yenilenir; onu ayrıca seçmen gerekmez.</p>
        </fieldset>
      )}
      <label className="alan">
        <span>Öğrenciye not{karar === "duzeltme" || karar === "reddet" ? "" : " (isteğe bağlı)"}</span>
        <textarea className="girdi" name="not" rows={3} maxLength={1000} required={karar === "duzeltme" || karar === "reddet"} />
      </label>
      <div>
        <Gonder onay={karar === "reddet" ? "Başvuru reddedilsin mi? Bu karar geri alınamaz." : karar === "onayla" && sorun ? `Denetim ${sorun} sorun buldu. Belgeyi inceledin ve yine de onaylıyor musun?` : undefined}>{dugme}</Gonder>
      </div>
    </Form>
  );
}
