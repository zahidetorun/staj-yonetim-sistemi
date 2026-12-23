import type { Metadata } from "next";
import { TakvimYonetimi } from "@/components/takvim-yonetimi";
import { rolGerekli } from "@/lib/oturum";

export const metadata: Metadata = { title: "Takvim" };

export default async function Takvim() {
  await rolGerekli("YONETICI");
  return <TakvimYonetimi />;
}
