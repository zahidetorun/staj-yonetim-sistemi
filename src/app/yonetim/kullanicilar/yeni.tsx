"use client";

import { useState } from "react";
import { Form, Gonder } from "@/components/form";
import { ROL_BILGISI, ROLLER, type Rol } from "@/lib/roller";
import { kullaniciEkle } from "../islemler";

export function YeniKullanici({ danismanlar }: { danismanlar: { id: string; ad: string }[] }) {
  const [rol, setRol] = useState<Rol>("OGRENCI");
  return (
    <details className="sayfa mb-6 p-5">
      <summary className="cursor-pointer text-lg font-bold">Kullanıcı ekle</summary>
      <Form temizle eylem={kullaniciEkle} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="alan"><span>Rol</span>
          <select className="girdi" name="rol" value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
            {ROLLER.map((r) => <option key={r} value={r}>{ROL_BILGISI[r].ad}</option>)}
          </select>
        </label>
        <label className="alan"><span>Ad</span><input className="girdi" name="ad" required maxLength={80} /></label>
        <label className="alan"><span>Soyad</span><input className="girdi" name="soyad" required maxLength={80} /></label>
        <label className="alan"><span>E-posta</span><input className="girdi" name="eposta" type="email" required /></label>
        <label className="alan"><span>Telefon (isteğe bağlı)</span><input className="girdi" name="telefon" type="tel" /></label>
        {rol === "OGRENCI" && (
          <>
            <label className="alan"><span>Öğrenci numarası</span><input className="girdi" name="ogrenciNo" inputMode="numeric" required maxLength={12} placeholder="202313709045" /></label>
            <label className="alan"><span>TC kimlik numarası</span><input className="girdi" name="tc" inputMode="numeric" autoComplete="off" required maxLength={11} /><span className="ipucu">Şifrelenerek saklanır</span></label>
            <label className="alan"><span>Uyruk (yalnızca yabancı öğrencide)</span><input className="girdi" name="uyruk" maxLength={40} /><span className="ipucu">Numara 99 ile başlıyorsa gerekir; forma yazılır</span></label>
            <label className="alan"><span>Doğum tarihi (isteğe bağlı)</span><input className="girdi" name="dogumTarihi" type="date" /></label>
            <label className="alan"><span>Danışman (isteğe bağlı)</span>
              <select className="girdi" name="danismanId"><option value="">Sonra atanacak</option>{danismanlar.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}</select>
            </label>
          </>
        )}
        <div className="col-span-full"><Gonder>Kullanıcıyı ekle</Gonder></div>
      </Form>
    </details>
  );
}
