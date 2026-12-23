import type { Metadata } from "next";
import Link from "next/link";
import { DarSayfa } from "@/components/dar-sayfa";
import { Form, Gonder } from "@/components/form";
import { epostaDogrula } from "../islemler";

export const metadata: Metadata = { title: "E-postanı doğrula", referrer: "no-referrer" };

/** Posta tarayıcıları bağlantıları kendiliğinden açtığı için doğrulama düğmeyle yapılır. */
export default async function Dogrula({ searchParams }: { searchParams: Promise<{ j?: string | string[] }> }) {
  const { j } = await searchParams;
  return (
    <DarSayfa baslik="E-postanı doğrula" aciklama="Üyeliğini tamamlamak için düğmeye bas.">
      {typeof j === "string" && <Form eylem={epostaDogrula.bind(null, j)} className="grid gap-4"><Gonder>Üyeliğimi tamamla</Gonder></Form>}
      <p className="mt-6"><Link className="bag" href="/kayit">Üyelik sayfasına dön</Link></p>
    </DarSayfa>
  );
}
