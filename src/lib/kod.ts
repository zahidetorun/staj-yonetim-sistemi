import { randomInt } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { ornekAdres, yerelSunucu } from "./bildirim-kanallari/kurallar";
import { jetonAnahtari } from "./jeton";
import { ozetle } from "./sifreleme";

export const KOD_DK = 10;
export const KOD_DENEME = 5;
export const CIHAZ_GUN = 30;

export const kodUret = () => String(randomInt(1_000_000)).padStart(6, "0");
/** Kod kısa olduğu için özeti anahtarlıdır ve satırın kimliğine bağlıdır. */
export const kodOzeti = (id: string, kod: string) => ozetle(`giris-kodu:${id}:${kod}`);
/** Postadan yapıştırılan boşluk ve tireleri atar. */
export const kodOku = (ham: unknown) => {
  const kod = String(ham ?? "").replace(/[\s-]/g, "");
  return /^\d{6}$/.test(kod) ? kod : null;
};

/**
 * Girişte kod, ancak posta gerçekten ulaşabiliyorsa sorulur; yoksa kimse giremezdi.
 * Bu yüzden sahte posta kutusunda ve .test adresli örnek hesaplarda sorulmaz. GIRIS_KODU=kapali acil çıkıştır.
 */
export const kodGerekli = (eposta: string, smtp: string | null) =>
  process.env.GIRIS_KODU !== "kapali" && !!smtp && !yerelSunucu(smtp) && !ornekAdres(eposta);

/** 202313709045@ogr.balikesir.edu.tr → 20***@ogr.balikesir.edu.tr */
export const epostaMaskele = (e: string) => e.replace(/^(.{1,2})[^@]*/, "$1***");

const uret = (yayinci: string, konu: string, sure: string, ek = {}) =>
  new SignJWT(ek).setProtectedHeader({ alg: "HS256" }).setSubject(konu).setIssuer(yayinci).setIssuedAt().setExpirationTime(sure).sign(jetonAnahtari());
async function oku(yayinci: string, jeton: string | undefined) {
  if (!jeton) return null;
  try {
    return (await jwtVerify(jeton, jetonAnahtari(), { issuer: yayinci, algorithms: ["HS256"] })).payload;
  } catch {
    return null;
  }
}

/** Kodu yalnızca onu isteyen tarayıcı kullanabilir. */
export const kodJetonu = (id: string) => uret("sys-kod", id, "1h");
export const kodJetonuOku = async (jeton: string | undefined) => (await oku("sys-kod", jeton))?.sub ?? null;

/** Hatırlanan cihaz. Şifre değişince oturum sürümü artar ve cihaz unutulur. */
export const cihazJetonu = (k: { id: string; oturumSurumu: number }) => uret("sys-cihaz", k.id, `${CIHAZ_GUN}d`, { surum: k.oturumSurumu });
export async function cihazTaniniyor(jeton: string | undefined, k: { id: string; oturumSurumu: number }) {
  const p = await oku("sys-cihaz", jeton);
  return p?.sub === k.id && p.surum === k.oturumSurumu;
}
