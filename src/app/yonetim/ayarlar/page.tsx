import type { Metadata } from "next";
import { Baslik } from "@/components/kabuk";
import { KuralFormu } from "@/components/kural-formu";
import { rolGerekli } from "@/lib/oturum";

export const metadata: Metadata = { title: "Staj kuralları" };

export default async function Ayarlar() {
  await rolGerekli("YONETICI");
  return (
    <>
      <Baslik aciklama="Planlayıcı, adım listesi ve denetim bu değerleri kullanır. Değişiklik yeni hesaplamalara hemen yansır.">Staj kuralları</Baslik>
      <KuralFormu />
    </>
  );
}
