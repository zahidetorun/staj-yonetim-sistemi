import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DarSayfa } from "@/components/dar-sayfa";
import { Form, Gonder } from "@/components/form";
import { oturumdaki } from "@/lib/oturum";
import { sifreDegistir } from "../giris/islemler";

export const metadata: Metadata = { title: "Şifre değiştir" };

export default async function Sifre() {
  const k = await oturumdaki();
  if (!k) redirect("/giris");
  return (
    <DarSayfa
      baslik="Şifre değiştir"
      aciklama={k.sifreDegistirmeli ? "Geçici şifreyle girdin. Devam etmek için kendi şifreni belirle." : "Diğer cihazlardaki oturumların kapanır."}
    >
      <Form eylem={sifreDegistir} className="grid gap-4">
        <label className="alan"><span>Şu anki şifre</span><input className="girdi" type="password" name="eski" autoComplete="current-password" required /></label>
        <label className="alan"><span>Yeni şifre</span><input className="girdi" type="password" name="yeni" autoComplete="new-password" minLength={10} required /><span className="ipucu">En az 10 karakter</span></label>
        <label className="alan"><span>Yeni şifre, tekrar</span><input className="girdi" type="password" name="tekrar" autoComplete="new-password" minLength={10} required /></label>
        <Gonder>Şifreyi değiştir</Gonder>
      </Form>
    </DarSayfa>
  );
}
