import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { gizliOku, siteAdresi } from "./bildirim-kanallari/ayar";
import { jetonAnahtari } from "./jeton";

export const microsoftSemasi = z.object({
  kiraci: z.uuid("Kiracı kimliğini (Directory ID) yaz."),
  istemciId: z.uuid("Uygulama kimliğini (Application ID) yaz."),
  sir: z.string().trim().min(8, "İstemci sırrını yaz.").max(300),
});
export type MicrosoftAyari = z.infer<typeof microsoftSemasi>;

export const MS_CEREZ = "sys_ms";
export const microsoftAyari = async (): Promise<MicrosoftAyari | null> => {
  const a = await gizliOku("MICROSOFT");
  return a ? microsoftSemasi.parse(JSON.parse(a)) : null;
};
export const geriAdresi = async () => `${await siteAdresi()}/api/giris/microsoft/geri`;

const taban = (a: MicrosoftAyari) => `https://login.microsoftonline.com/${a.kiraci}`;
const rastgele = () => randomBytes(32).toString("base64url");

/** Microsoft giriş sayfasının adresi ve dönüşte karşılaştırılacak imzalı çerez */
export async function microsoftBaslat(a: MicrosoftAyari) {
  const [durum, nonce, dogrulayici] = [rastgele(), rastgele(), rastgele()];
  const cerez = await new SignJWT({ durum, nonce, dogrulayici }).setProtectedHeader({ alg: "HS256" }).setIssuer("sys-ms").setIssuedAt().setExpirationTime("10m").sign(jetonAnahtari());
  const adres = `${taban(a)}/oauth2/v2.0/authorize?${new URLSearchParams({
    client_id: a.istemciId, response_type: "code", response_mode: "query", redirect_uri: await geriAdresi(), scope: "openid profile email",
    state: durum, nonce, code_challenge: createHash("sha256").update(dogrulayici).digest("base64url"), code_challenge_method: "S256", prompt: "select_account",
  })}`;
  return { adres, cerez };
}

/** Dönen kodu doğrular ve kişinin okul adresini verir. Yalnızca ayardaki okulun hesapları kabul edilir. */
export async function microsoftBitir(a: MicrosoftAyari, g: { kod: string; durum: string; cerez: string }): Promise<string> {
  const c = z.object({ durum: z.string(), nonce: z.string(), dogrulayici: z.string() })
    .parse((await jwtVerify(g.cerez, jetonAnahtari(), { issuer: "sys-ms", algorithms: ["HS256"] })).payload);
  if (c.durum !== g.durum) throw new Error("Giriş isteği eşleşmedi.");
  const y = await fetch(`${taban(a)}/oauth2/v2.0/token`, {
    method: "POST", signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ client_id: a.istemciId, client_secret: a.sir, grant_type: "authorization_code", code: g.kod, redirect_uri: await geriAdresi(), code_verifier: c.dogrulayici }),
  });
  if (!y.ok) throw new Error(`Microsoft ${y.status} döndü`);
  const { id_token } = z.object({ id_token: z.string() }).parse(await y.json());
  const { payload } = await jwtVerify(id_token, createRemoteJWKSet(new URL(`${taban(a)}/discovery/v2.0/keys`)), { issuer: `${taban(a)}/v2.0`, audience: a.istemciId, algorithms: ["RS256"] });
  // `email` alanını kullanıcı değiştirebilir; kimlik için yalnızca okulun yönettiği kullanıcı adı kullanılır.
  const k = z.object({ nonce: z.literal(c.nonce), tid: z.literal(a.kiraci), preferred_username: z.string().trim().toLowerCase().pipe(z.email()) }).parse(payload);
  return k.preferred_username;
}
