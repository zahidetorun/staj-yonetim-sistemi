import type { Metadata } from "next";
import Link from "next/link";
import { Baslik, Kabuk } from "@/components/kabuk";
import { Planlayici } from "@/components/planlayici";
import { stajKurallari, takvimOku } from "@/lib/ayarlar";
import { onerilenYazBaslangici } from "@/lib/isgunu";
import { rolGerekli } from "@/lib/oturum";
import { bugun } from "@/lib/tarih";

export const metadata: Metadata = { title: "Staj planla" };

export default async function Planla() {
  const k = await rolGerekli("OGRENCI");
  const [kurallar, takvim] = await Promise.all([stajKurallari(), takvimOku()]);
  const gun = bugun();
  return (
    <Kabuk kullanici={k}>
      <Baslik aciklama="Tarihleri dene; burada seçtiklerin kaydedilmez. Uygun tarihi bulunca başvuru formuna yaz.">Staj planla</Baslik>
      <Planlayici takvim={takvim} kurallar={kurallar} bugun={gun} ilkBaslangic={onerilenYazBaslangici({ cumartesi: false, haftaGunleri: [], takvim, kurallar, bugun: gun })} />
      <p className="mt-6"><Link className="dugme" href="/ogrenci">Stajlarıma dön</Link></p>
    </Kabuk>
  );
}
