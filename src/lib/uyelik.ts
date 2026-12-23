import { SignJWT, jwtVerify } from "jose";
import { jetonAnahtari } from "./jeton";

const GECERLILIK = "24h";
/** Üyelikte kabul edilen e-posta alanları; alt alanlar da geçerlidir (ör. ogr.balikesir.edu.tr). */
export const kayitAlanlari = () => (process.env.KAYIT_EPOSTA_ALANI || "balikesir.edu.tr").toLowerCase().split(",").map((a) => a.trim().replace(/^@/, "")).filter(Boolean);

export function okulEpostasi(eposta: string, alanlar = kayitAlanlari()) {
  const alan = eposta.toLowerCase().split("@")[1] ?? "";
  return alanlar.some((a) => alan === a || alan.endsWith(`.${a}`));
}

/** Adresin başı bir öğrenci numarasıysa başka bir numarayla üyelik açılamaz. */
export function numaraUyumlu(eposta: string, ogrenciNo: string) {
  const bas = eposta.split("@")[0];
  return !/^\d{12}$/.test(bas) || bas === ogrenciNo;
}

export const dogrulamaJetonu = (kullaniciId: string) =>
  new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(kullaniciId).setIssuer("sys-dogrulama").setIssuedAt().setExpirationTime(GECERLILIK).sign(jetonAnahtari());

export async function dogrulamaOku(jeton: string): Promise<string | null> {
  try {
    return (await jwtVerify(jeton, jetonAnahtari(), { issuer: "sys-dogrulama", algorithms: ["HS256"] })).payload.sub ?? null;
  } catch {
    return null;
  }
}
