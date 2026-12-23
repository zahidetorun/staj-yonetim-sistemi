import type { Metadata } from "next";
import { Baslik, Kabuk } from "@/components/kabuk";
import { SoruCevap } from "@/components/soru-cevap";
import { rolGerekli } from "@/lib/oturum";

export const metadata: Metadata = { title: "Soru cevap" };

export default async function Sorular({ searchParams }: { searchParams: Promise<{ ara?: string | string[] }> }) {
  const k = await rolGerekli("OGRENCI");
  const { ara } = await searchParams;
  return <Kabuk kullanici={k}><Baslik>Soru cevap</Baslik><SoruCevap ara={typeof ara === "string" ? ara.trim().slice(0, 80) : ""} yol="/ogrenci/sorular" ogrenciId={k.id} /></Kabuk>;
}
