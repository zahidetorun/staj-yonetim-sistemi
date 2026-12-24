import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { CEREZ, OTURUM_SANIYE, jetonOku, jetonUret } from "./jeton";
import { ROL_BILGISI, type Rol } from "./roller";

export async function oturumAc(k: { id: string; rol: Rol; oturumSurumu: number }) {
  const jeton = await jetonUret({ kullaniciId: k.id, rol: k.rol, surum: k.oturumSurumu });
  (await cookies()).set(CEREZ, jeton, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.CEREZ_GUVENLI === "1",
    path: "/",
    maxAge: OTURUM_SANIYE,
  });
}

export const oturumKapat = async () => (await cookies()).delete(CEREZ);

/** Jetonu doğrular ve kullanıcının hâlâ etkin olduğunu veritabanından teyit eder. */
export const oturumdaki = cache(async () => {
  const j = await jetonOku((await cookies()).get(CEREZ)?.value);
  if (!j) return null;
  const k = await db.kullanici.findUnique({
    where: { id: j.kullaniciId },
    omit: { sifreHash: true },
  });
  return k && k.aktif && k.oturumSurumu === j.surum && k.rol === j.rol ? k : null;
});

/** Her korumalı sayfa ve işlem bunu çağırır; proxy.ts yalnızca hızlı yönlendirme içindir. */
export async function rolGerekli(...roller: Rol[]) {
  const k = await oturumdaki();
  if (!k) redirect("/giris");
  if (k.sifreDegistirmeli) redirect("/sifre");
  if (!roller.includes(k.rol)) redirect(ROL_BILGISI[k.rol].yol);
  return k;
}

/** Staj kurallarını değiştirme ve süre esnetmelerini görme yetkisi komisyon başkanındadır. */
export async function baskanGerekli() {
  const k = await rolGerekli("KOMISYON");
  if (!k.baskan) redirect(ROL_BILGISI.KOMISYON.yol);
  return k;
}

export async function istekIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim().slice(0, 64) || "bilinmiyor";
}
