"use client";

import { useEffect, useState } from "react";

const BIRIMLER = [["gün", 86_400], ["saat", 3_600], ["dk", 60], ["sn", 1]] as const;

/** Verilen ana kadar kalan süre; sunucuda ve ilk çizimde boş kutularla başlar. */
export function GeriSayim({ hedef, baslik }: { hedef: string; baslik: string }) {
  const [kalan, setKalan] = useState<number | null>(null);
  useEffect(() => {
    const hesapla = () => setKalan(Math.max(0, Math.floor((Date.parse(hedef) - Date.now()) / 1000)));
    hesapla();
    const z = setInterval(hesapla, 1000);
    return () => clearInterval(z);
  }, [hedef]);
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{baslik}</p>
      <div className="flex gap-2" role="timer" aria-live="off">
        {BIRIMLER.map(([ad, sn], i) => {
          const deger = kalan === null ? null : i === 0 ? Math.floor(kalan / sn) : Math.floor((kalan % BIRIMLER[i - 1][1]) / sn);
          return (
            <div key={ad} className="grid w-16 justify-items-center rounded-xl py-2 ring-1 ring-cizgi sm:w-[4.5rem]">
              <span className="font-baslik text-2xl font-bold tabular-nums">{deger === null ? "--" : String(deger).padStart(2, "0")}</span>
              <span className="text-xs text-soluk">{ad}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
