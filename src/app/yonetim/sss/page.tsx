import type { Metadata } from "next";
import { Baslik } from "@/components/kabuk";
import { SssYonetimi } from "@/components/sss-yonetimi";
import { rolGerekli } from "@/lib/oturum";

export const metadata: Metadata = { title: "Chatbot SSS" };

export default async function Sss() {
  await rolGerekli("YONETICI");
  return (
    <>
      <Baslik aciklama="Chatbotun yönergeye ek olarak bildiği yanıtlar. Sayı ve tarihleri buraya değil, Staj kuralları sayfasına yaz; chatbot onları oradan alır.">Chatbot SSS</Baslik>
      <SssYonetimi />
    </>
  );
}
