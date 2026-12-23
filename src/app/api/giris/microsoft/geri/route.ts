import { cookies } from "next/headers";
import { siteAdresi } from "@/lib/bildirim-kanallari/ayar";
import { db } from "@/lib/db";
import { kaydet } from "@/lib/kayit";
import { MS_CEREZ, microsoftAyari, microsoftBitir } from "@/lib/microsoft";
import { oturumAc } from "@/lib/oturum";
import { ROL_BILGISI } from "@/lib/roller";

export const dynamic = "force-dynamic";

export async function GET(istek: Request) {
  const site = await siteAdresi();
  const p = new URL(istek.url).searchParams;
  const kutu = await cookies();
  const cerez = kutu.get(MS_CEREZ)?.value;
  kutu.delete({ name: MS_CEREZ, path: "/api/giris/microsoft" });
  const a = await microsoftAyari();
  const [kod, durum] = [p.get("code"), p.get("state")];
  if (!a || !kod || !durum || !cerez) return Response.redirect(`${site}/giris?microsoft=hata`);
  let eposta: string;
  try {
    eposta = await microsoftBitir(a, { kod, durum, cerez });
  } catch (e) {
    console.error("Microsoft ile giriş tamamlanamadı:", e instanceof Error ? e.message : e);
    return Response.redirect(`${site}/giris?microsoft=hata`);
  }
  const k = await db.kullanici.findUnique({ where: { eposta } });
  // Doğrulanmamış üyeliği başkası açmış olabilir; Microsoft girişi o hesabı etkinleştirmez.
  if (!k || !k.epostaDogrulandi) return Response.redirect(`${site}/kayit?${new URLSearchParams({ eposta })}`);
  if (!k.aktif) return Response.redirect(`${site}/giris?microsoft=kapali`);
  await oturumAc(k);
  await kaydet(k.id, "Microsoft ile giriş yapıldı");
  return Response.redirect(`${site}${k.sifreDegistirmeli ? "/sifre" : ROL_BILGISI[k.rol].yol}`);
}
