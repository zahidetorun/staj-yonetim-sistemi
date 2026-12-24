import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DarSayfa } from "@/components/dar-sayfa";
import { Form, Gonder } from "@/components/form";
import { bekleyenKod } from "@/lib/giris-kodu";
import { CIHAZ_GUN, epostaMaskele, KOD_DK } from "@/lib/kod";
import { kodlaGir, yeniKod } from "../islemler";

export const metadata: Metadata = { title: "Kodu yaz" };

export default async function Kod() {
  const i = await bekleyenKod();
  if (!i) redirect("/giris");
  return (
    <DarSayfa baslik="E-postana gelen kodu yaz" aciklama={`${epostaMaskele(i.eposta)} adresine 6 haneli bir kod gönderdik. ${KOD_DK} dakika geçerli.`}>
      <Form eylem={kodlaGir} className="grid gap-4">
        <label className="alan"><span>Kod</span><input className="girdi text-center text-2xl tracking-[0.4em]" name="kod" inputMode="numeric" autoComplete="one-time-code" maxLength={9} autoFocus required /></label>
        <label className="flex items-start gap-3"><input type="checkbox" name="hatirla" value="evet" className="mt-1 size-4.5 accent-lacivert" /><span>Bu cihazda {CIHAZ_GUN} gün kod sorma<span className="ipucu block">Ortak bilgisayarda işaretleme.</span></span></label>
        <Gonder>{i.uyelik ? "Üyeliğimi tamamla" : "Giriş yap"}</Gonder>
      </Form>
      <p className="mt-6 mb-3 text-soluk">Posta gelmediyse istenmeyen (spam) klasörüne de bak.</p>
      <Form eylem={yeniKod} className="grid gap-3"><Gonder ikincil>Yeni kod gönder</Gonder></Form>
      <p className="mt-6"><Link className="bag" href={i.uyelik ? "/kayit" : "/giris"}>Başka bir hesapla dene</Link></p>
    </DarSayfa>
  );
}
