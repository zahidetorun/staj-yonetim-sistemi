import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DarSayfa } from "@/components/dar-sayfa";
import { Form, Gonder } from "@/components/form";
import { db } from "@/lib/db";
import { oturumdaki } from "@/lib/oturum";
import { kayitAlanlari } from "@/lib/uyelik";
import { uyeOl } from "./islemler";

export const metadata: Metadata = { title: "Üye ol" };

export default async function Kayit({ searchParams }: { searchParams: Promise<{ eposta?: string | string[] }> }) {
  if (await oturumdaki()) redirect("/");
  const { eposta } = await searchParams;
  const danismanlar = await db.kullanici.findMany({ where: { rol: "DANISMAN", aktif: true }, orderBy: { ad: "asc" }, select: { id: true, ad: true, soyad: true } });
  return (
    <DarSayfa baslik="Üye ol" aciklama="Öğrenciler içindir. Kullanıcı adın öğrenci numaran olur; okul e-postana gelen 6 haneli kodu yazınca üyeliğin tamamlanır.">
      {eposta && <p className="mb-5 border-l-4 border-fosfor pl-3">Microsoft hesabınla eşleşen bir üyelik yok. Bir kez üye ol, sonra Microsoft ile girebilirsin.</p>}
      <Form eylem={uyeOl} className="grid gap-4">
        <label className="alan"><span>Öğrenci numarası</span><input className="girdi" name="ogrenciNo" inputMode="numeric" autoComplete="username" required maxLength={12} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="alan"><span>Ad</span><input className="girdi" name="ad" autoComplete="given-name" required maxLength={80} /></label>
          <label className="alan"><span>Soyad</span><input className="girdi" name="soyad" autoComplete="family-name" required maxLength={80} /></label>
        </div>
        <label className="alan"><span>Okul e-postası</span><input className="girdi" type="email" name="eposta" autoComplete="email" required defaultValue={typeof eposta === "string" ? eposta.slice(0, 200) : ""} /><span className="ipucu">{kayitAlanlari().map((a) => `@${a}`).join(" ya da ")} ile bitmeli; öğrenci alt adresleri de olur.</span></label>
        <label className="alan"><span>TC kimlik numarası</span><input className="girdi" name="tc" inputMode="numeric" autoComplete="off" required maxLength={11} /><span className="ipucu">SGK girişi için gerekir. Şifreli saklanır; yalnızca sen, komisyon ve staj bürosu görür.</span></label>
        <label className="alan"><span>Uyruk (yalnızca numaran 99 ile başlıyorsa)</span><input className="girdi" name="uyruk" maxLength={40} /></label>
        <label className="alan"><span>Doğum tarihi</span><input className="girdi" type="date" name="dogumTarihi" autoComplete="bday" required /></label>
        <label className="alan"><span>Danışmanın</span><select className="girdi" name="danismanId"><option value="">Bilmiyorum, sonra atansın</option>{danismanlar.map((d) => <option key={d.id} value={d.id}>{d.ad} {d.soyad}</option>)}</select></label>
        <label className="alan"><span>Şifre</span><input className="girdi" type="password" name="sifre" autoComplete="new-password" minLength={10} required /><span className="ipucu">En az 10 karakter</span></label>
        <label className="alan"><span>Şifre, tekrar</span><input className="girdi" type="password" name="tekrar" autoComplete="new-password" minLength={10} required /></label>
        <Gonder>Üye ol</Gonder>
      </Form>
      <p className="mt-6">Hesabın var mı? <Link className="bag" href="/giris">Giriş yap</Link></p>
    </DarSayfa>
  );
}
