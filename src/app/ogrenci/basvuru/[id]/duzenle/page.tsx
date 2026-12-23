import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Baslik, Kabuk } from "@/components/kabuk";
import { uuidMi } from "@/lib/api";
import { stajKurallari, takvimOku } from "@/lib/ayarlar";
import { basvuruOku, duzenlenebilir, veriyeCevir } from "@/lib/basvuru-kaydi";
import { tcMaskele } from "@/lib/kimlik";
import { rolGerekli } from "@/lib/oturum";
import { bugun } from "@/lib/tarih";
import { Adimlar } from "@/components/basvuru-adimlari";
import { BasvuruFormu } from "../../formu";

export const metadata: Metadata = { title: "Başvuruyu düzenle" };

export default async function Duzenle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ adim?: string | string[] }> }) {
  const k = await rolGerekli("OGRENCI");
  const { id } = await params;
  const b = uuidMi(id) ? await basvuruOku(id, k.id) : null;
  if (!b) notFound();
  if (!duzenlenebilir(b.durum)) redirect(`/ogrenci/basvuru/${id}`);
  const [takvim, kurallar] = await Promise.all([takvimOku(), stajKurallari()]);
  const veri = veriyeCevir(b);
  const istenen = Number((await searchParams).adim);
  const adim = istenen >= 1 && istenen <= 4 ? istenen : 1;
  // TC tarayıcıya yalnızca maskeli gider.
  const ilk = { ...veri, ogrenci: { ...veri.ogrenci, tc: tcMaskele(veri.ogrenci.tc) } };
  const yuklu = b.belgeler.some((x) => x.gecerli);
  return (
    <Kabuk kullanici={k}>
      <p className="mb-3"><Link className="bag" href={`/ogrenci/basvuru/${id}`}>Başvuruya dön</Link></p>
      <Baslik aciklama={yuklu ? "Dikkat: Bir bilgiyi değiştirirsen formu yeniden imzalatıp yüklemen gerekir." : undefined}>Başvuruyu düzenle</Baslik>
      <Adimlar id={id} etkin={adim} />
      <BasvuruFormu key={adim} id={id} adim={adim} kapsam={b.durum === "DUZELTME_GEREKLI" ? b.duzeltmeKapsami : []} ilk={ilk} takvim={takvim} kurallar={kurallar} bugun={bugun()} />
    </Kabuk>
  );
}
