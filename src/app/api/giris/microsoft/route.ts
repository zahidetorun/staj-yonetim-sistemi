import { cookies } from "next/headers";
import { siteAdresi } from "@/lib/bildirim-kanallari/ayar";
import { MS_CEREZ, microsoftAyari, microsoftBaslat } from "@/lib/microsoft";

export const dynamic = "force-dynamic";

export async function GET() {
  const a = await microsoftAyari();
  if (!a) return Response.redirect(`${await siteAdresi()}/giris`);
  const { adres, cerez } = await microsoftBaslat(a);
  (await cookies()).set(MS_CEREZ, cerez, { httpOnly: true, sameSite: "lax", secure: process.env.CEREZ_GUVENLI === "1", path: "/api/giris/microsoft", maxAge: 600 });
  return Response.redirect(adres);
}
