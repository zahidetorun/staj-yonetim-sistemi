import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DarSayfa } from "@/components/dar-sayfa";
import { Form, Gonder } from "@/components/form";
import { CihaziAyir } from "@/components/uygulama-kaydi";
import { microsoftAyari } from "@/lib/microsoft";
import { oturumdaki } from "@/lib/oturum";
import { ROL_BILGISI } from "@/lib/roller";
import { girisYap } from "./islemler";

export const metadata: Metadata = { title: "Giriş yap" };

export default async function Giris({ searchParams }: { searchParams: Promise<{ cikis?: string; dogrulandi?: string; microsoft?: string }> }) {
  const k = await oturumdaki();
  if (k) redirect(k.sifreDegistirmeli ? "/sifre" : ROL_BILGISI[k.rol].yol);
  const [p, microsoft] = [await searchParams, await microsoftAyari()];
  return (
    <>
    {p.cikis && <CihaziAyir />}
    <DarSayfa baslik="Giriş yap" aciklama="Öğrenci, danışman, komisyon ve büro aynı yerden girer.">
      {p.dogrulandi && <p className="mb-5 border-l-4 border-yesil pl-3">Üyeliğin tamamlandı. Şimdi giriş yapabilirsin.</p>}
      {p.microsoft && <p className="mb-5 border-l-4 border-kase pl-3">{p.microsoft === "kapali" ? "Hesabın kapalı. Komisyona yaz." : "Microsoft ile giriş tamamlanamadı. Numaran ve şifrenle girebilirsin."}</p>}
      <Form eylem={girisYap} className="grid gap-4">
        <label className="alan"><span>Öğrenci numarası ya da e-posta</span><input className="girdi" name="kullanici" autoCapitalize="none" autoComplete="username" required /></label>
        <label className="alan"><span>Şifre</span><input className="girdi" type="password" name="sifre" autoComplete="current-password" required /></label>
        <Gonder>Giriş yap</Gonder>
      </Form>
      {microsoft && <a href="/api/giris/microsoft" className="dugme dugme-ikincil mt-4 w-full">Microsoft ile gir</a>}
      <p className="mt-6">Öğrenciysen ve hesabın yoksa <Link className="bag" href="/kayit">üye ol</Link>.</p>
    </DarSayfa>
    </>
  );
}
