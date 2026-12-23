"use client";

import { useState } from "react";
import { sonucVer } from "@/app/komisyon/islemler";
import { Form, Gonder } from "./form";

const SECENEKLER = [
  ["kabul", "Stajı kabul et", "Danışmana stajın başarılı olduğu bildirilir."],
  ["geri", "Defteri geri çevir", "Öğrenci düzeltip yeniden teslim eder."],
  ["ret", "Stajı reddet", "Öğrenci stajı yeniden yapar."],
] as const;

export function SonucFormu({ id, gun, sicilVar }: { id: string; gun: number; sicilVar: boolean }) {
  const [sonuc, setSonuc] = useState("");
  const notGerek = sonuc === "geri" || sonuc === "ret";
  return (
    <Form eylem={sonucVer.bind(null, id)} className="sayfa grid gap-4 p-5">
      <fieldset className="grid gap-2">
        <legend className="sr-only">Sonuç</legend>
        {SECENEKLER.map(([deger, ad, aciklama]) => {
          const kapali = deger === "kabul" && !sicilVar;
          return (
            <label key={deger} className={`flex items-start gap-3 rounded-xl border border-cizgi p-3 has-checked:border-lacivert has-checked:bg-buz ${kapali ? "text-soluk" : "cursor-pointer"}`}>
              <input type="radio" name="sonuc" value={deger} required disabled={kapali} checked={sonuc === deger} onChange={() => setSonuc(deger)} className="mt-1 size-4 accent-lacivert" />
              <span><span className="font-semibold">{ad}</span><span className="ipucu block">{kapali ? "Önce sicil fişini arşivle." : aciklama}</span></span>
            </label>
          );
        })}
      </fieldset>
      {sonuc === "kabul" && <label className="alan"><span>Kabul edilen işgünü</span><input className="girdi" type="number" name="gun" min={1} max={gun} defaultValue={gun} required /></label>}
      <label className="alan"><span>Öğrenciye not{notGerek ? "" : " (isteğe bağlı)"}</span><textarea className="girdi" name="not" rows={3} maxLength={1000} required={notGerek} /></label>
      <div><Gonder onay={sonuc === "ret" ? "Staj reddedilsin mi? Bu karar geri alınamaz." : sonuc === "kabul" ? "Staj kabul edilsin mi? Bu karar geri alınamaz." : undefined}>{SECENEKLER.find(([d]) => d === sonuc)?.[1] ?? "Sonucu kaydet"}</Gonder></div>
    </Form>
  );
}
