import type { Metadata } from "next";
import { Kabuk } from "@/components/kabuk";
import { TakvimYonetimi } from "@/components/takvim-yonetimi";
import { rolGerekli } from "@/lib/oturum";

export const metadata: Metadata = { title: "Takvim" };

export default async function Takvim() {
  const k = await rolGerekli("KOMISYON");
  return <Kabuk kullanici={k}><TakvimYonetimi /></Kabuk>;
}
