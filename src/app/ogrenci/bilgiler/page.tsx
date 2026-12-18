import type { Metadata } from "next";
import { Baslik, Kabuk } from "@/components/kabuk";
import { db } from "@/lib/db";
import { tcMaskele } from "@/lib/kimlik";
import { rolGerekli } from "@/lib/oturum";
import { coz } from "@/lib/sifreleme";
import { gunden, uzunTarih } from "@/lib/tarih";

export const metadata: Metadata = { title: "Bilgilerim" };

export default async function Bilgilerim() {
  const k = await rolGerekli("OGRENCI");
  const o = await db.ogrenci.findUniqueOrThrow({ where: { kullaniciId: k.id }, include: { danisman: { select: { ad: true, soyad: true } } } });
  const satirlar = [
    ["Ad soyad", `${k.ad} ${k.soyad}`], ["Öğrenci numarası", o.ogrenciNo], ["TC kimlik numarası", tcMaskele(coz(o.tcSifreli))],
    ["Doğum tarihi", o.dogumTarihi ? uzunTarih(gunden(o.dogumTarihi)) : "Girilmedi"], ["E-posta", k.eposta], ["Telefon", k.telefon ?? "Girilmedi"],
    ["Danışman", o.danisman ? `${o.danisman.ad} ${o.danisman.soyad}` : "Atanmadı"],
  ];
  return (
    <Kabuk kullanici={k}>
      <Baslik aciklama="Belgelerin bu bilgilerle karşılaştırılır. Telefonunu başvuru formunda değiştirebilirsin; diğerlerinde yanlışlık varsa komisyona bildir.">Bilgilerim</Baslik>
      <dl className="sayfa grid max-w-2xl grid-cols-[9rem_1fr] gap-y-3 p-6 sm:grid-cols-[13rem_1fr]">
        {satirlar.map(([ad, d]) => <div key={ad} className="contents"><dt className="text-soluk">{ad}</dt><dd className="min-w-0 break-words">{d}</dd></div>)}
      </dl>
    </Kabuk>
  );
}
