import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DarSayfa } from "@/components/dar-sayfa";
import { Form, Gonder } from "@/components/form";
import { CihaziAyir } from "@/components/uygulama-kaydi";
import { oturumdaki } from "@/lib/oturum";
import { ROL_BILGISI } from "@/lib/roller";
import { girisYap } from "./islemler";

export const metadata: Metadata = { title: "Giriş yap" };

export default async function Giris({ searchParams }: { searchParams: Promise<{ cikis?: string }> }) {
  const k = await oturumdaki();
  if (k) redirect(k.sifreDegistirmeli ? "/sifre" : ROL_BILGISI[k.rol].yol);
  return (
    <>
    {(await searchParams).cikis && <CihaziAyir />}
    <DarSayfa baslik="Giriş yap" aciklama="Öğrenci, danışman, komisyon ve büro aynı yerden girer.">
      <Form eylem={girisYap} className="grid gap-4">
        <label className="alan"><span>E-posta</span><input className="girdi" type="email" name="eposta" autoComplete="username" required /></label>
        <label className="alan"><span>Şifre</span><input className="girdi" type="password" name="sifre" autoComplete="current-password" required /></label>
        <Gonder>Giriş yap</Gonder>
      </Form>
    </DarSayfa>
    </>
  );
}
