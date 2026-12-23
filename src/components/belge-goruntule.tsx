"use client";

import { useState } from "react";

type Belge = { id: string; ad: string; pdf: boolean };

/** Komisyon ekranının belge tarafı: geçerli belgeler sekme olarak durur, seçilen belge yanda açılır. */
export function BelgeGoruntule({ belgeler }: { belgeler: Belge[] }) {
  const [secili, setSecili] = useState(belgeler[0].id);
  const b = belgeler.find((x) => x.id === secili) ?? belgeler[0];
  const adres = `/api/belge/${b.id}`;
  return (
    <div className="sayfa overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-cizgi p-3">
        {belgeler.map((x) => (
          <button key={x.id} onClick={() => setSecili(x.id)} aria-pressed={x.id === b.id} className="cursor-pointer rounded-full bg-buz px-3 py-1.5 text-sm font-medium text-lacivert hover:bg-sis aria-pressed:bg-lacivert aria-pressed:text-white">{x.ad}</button>
        ))}
        <a className="bag ml-auto text-sm" href={adres} target="_blank" rel="noopener">Yeni sekmede aç</a>
      </div>
      {b.pdf ? <iframe key={b.id} src={`${adres}#view=FitH`} title={b.ad} className="block h-[80vh] min-h-120 w-full" />
        // Belge yetki denetimli uçtan gelir; Next'in resim iyileştiricisi kullanılamaz.
        // eslint-disable-next-line @next/next/no-img-element
        : <div className="max-h-[80vh] overflow-auto"><img key={b.id} src={adres} alt={b.ad} className="w-full" /></div>}
    </div>
  );
}
