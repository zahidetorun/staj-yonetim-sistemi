import type { Metadata } from "next";
import { Baslik, Kabuk } from "@/components/kabuk";
import { Adimlar, Formlar } from "@/components/rehber";
import { ayarlar, stajKurallari } from "@/lib/ayarlar";
import { db } from "@/lib/db";
import { rolGerekli } from "@/lib/oturum";
import { surec } from "@/lib/surec";

export const metadata: Metadata = { title: "Adımlar ve formlar" };

export default async function Rehber() {
  const k = await rolGerekli("OGRENCI");
  const [kurallar, ayar, sablonlar] = await Promise.all([stajKurallari(), ayarlar(), db.belgeSablonu.findMany({ where: { aktif: true }, orderBy: { sira: "asc" } })]);
  return (
    <Kabuk kullanici={k}>
      <Baslik>Baştan sona 17 adım</Baslik>
      <Adimlar asamalar={surec(kurallar, ayar)} />
      <h2 className="mt-12 mb-4 text-2xl">Formlar ve belgeler</h2>
      <Formlar sablonlar={sablonlar} />
    </Kabuk>
  );
}
