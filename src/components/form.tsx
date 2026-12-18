"use client";

import { Fragment, createContext, startTransition, useActionState, useContext, useState } from "react";
import type { FormDurumu } from "@/lib/form";

type Eylem = (onceki: FormDurumu, veri: FormData) => Promise<FormDurumu>;
const Bekliyor = createContext(false);

/**
 * Sunucu işlemini çalıştırır, sonucu formun altında gösterir.
 * React, action bitince formu sıfırlar; hatalı girişte yazılanlar silinmesin diye gönderimi kendimiz yapıyoruz.
 * `temizle`: işlem başarılı olunca alanlar boşaltılır.
 */
export function Form({ eylem, className, temizle, children }: {
  eylem: Eylem; className?: string; temizle?: boolean; children: React.ReactNode;
}) {
  const [tur, setTur] = useState(0);
  const [durum, gonder, bekliyor] = useActionState(async (onceki: FormDurumu, veri: FormData) => {
    const sonuc = await eylem(onceki, veri);
    if (temizle && sonuc?.tamam) startTransition(() => setTur((t) => t + 1));
    return sonuc;
  }, null);
  return (
    <form
      action={gonder} className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const veri = new FormData(e.currentTarget);
        startTransition(() => gonder(veri));
      }}
    >
      <Bekliyor value={bekliyor}>
        <Fragment key={tur}>{children}</Fragment>
      </Bekliyor>
      <div aria-live="polite" className="col-span-full empty:hidden">
        {durum?.hata && <p className="border-l-4 border-kase pl-3">{durum.hata}</p>}
        {durum?.tamam && <p className="border-l-4 border-yesil pl-3">{durum.tamam}</p>}
        {durum?.geciciSifre && (
          <p className="mt-2 pl-4">
            Geçici şifre: <strong className="select-all">{durum.geciciSifre}</strong>
            <span className="ipucu block">Yalnızca şimdi görünür. Kullanıcı ilk girişte değiştirir.</span>
          </p>
        )}
      </div>
    </form>
  );
}

export function Gonder({ children, ikincil, onay }: { children: React.ReactNode; ikincil?: boolean; onay?: string }) {
  const bekliyor = useContext(Bekliyor);
  return (
    <button
      className={ikincil ? "dugme dugme-ikincil" : "dugme"} disabled={bekliyor}
      onClick={(e) => { if (onay && !window.confirm(onay)) e.preventDefault(); }}
    >
      {children}
    </button>
  );
}
