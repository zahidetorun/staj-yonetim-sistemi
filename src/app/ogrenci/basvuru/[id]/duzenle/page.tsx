import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Baslik, Kabuk } from "@/components/kabuk";
import { uuidMi } from "@/lib/api";
import { stajKurallari, takvimOku } from "@/lib/ayarlar";
import { basvuruOku, duzenlenebilir, veriyeCevir } from "@/lib/basvuru-kaydi";
import { rolGerekli } from "@/lib/oturum";
import { bugun } from "@/lib/tarih";
import { BasvuruFormu } from "../../formu";

export const metadata: Metadata = { title: "Başvuruyu düzenle" };

export default async function Duzenle({ params }: { params: Promise<{ id: string }> }) {
  const k = await rolGerekli("OGRENCI");
  const { id } = await params;
  const b = uuidMi(id) ? await basvuruOku(id, k.id) : null;
  if (!b) notFound();
  if (!duzenlenebilir(b.durum)) redirect(`/ogrenci/basvuru/${id}`);
  const [takvim, kurallar] = await Promise.all([takvimOku(), stajKurallari()]);
  const veri = veriyeCevir(b);
  // TC tarayıcıya gönderilmez; formda kullanılmıyor.
  const ilk = { ...veri, ogrenci: { ...veri.ogrenci, tc: "" } };
  const yuklu = b.belgeler.some((x) => x.gecerli);
  return (
    <Kabuk kullanici={k}>
      <p className="mb-3"><Link className="bag" href={`/ogrenci/basvuru/${id}`}>Başvuruya dön</Link></p>
      <Baslik aciklama={yuklu ? "Dikkat: Bir bilgiyi değiştirirsen formu yeniden imzalatıp yüklemen gerekir." : undefined}>Başvuruyu düzenle</Baslik>
      <BasvuruFormu id={id} ilk={ilk} takvim={takvim} kurallar={kurallar} bugun={bugun()} />
    </Kabuk>
  );
}
