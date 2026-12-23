import { SignJWT, jwtVerify } from "jose";
import { ROLLER, type Rol } from "./roller";

export const CEREZ = "sys_oturum";
export const OTURUM_SANIYE = 8 * 60 * 60;

export type JetonIcerigi = { kullaniciId: string; rol: Rol; surum: number };

export function jetonAnahtari() {
  const a = process.env.JWT_ANAHTARI ?? "";
  if (a.length < 32) throw new Error("JWT_ANAHTARI tanımlı değil ya da çok kısa.");
  return new TextEncoder().encode(a);
}

export const jetonUret = (i: JetonIcerigi) =>
  new SignJWT({ rol: i.rol, surum: i.surum })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(i.kullaniciId)
    .setIssuer("sys")
    .setIssuedAt()
    .setExpirationTime(`${OTURUM_SANIYE}s`)
    .sign(jetonAnahtari());

export async function jetonOku(jeton: string | undefined): Promise<JetonIcerigi | null> {
  if (!jeton) return null;
  const a = jetonAnahtari();
  try {
    const { payload } = await jwtVerify(jeton, a, { issuer: "sys", algorithms: ["HS256"] });
    const rol = ROLLER.find((r) => r === payload.rol);
    if (!payload.sub || !rol || typeof payload.surum !== "number") return null;
    return { kullaniciId: payload.sub, rol, surum: payload.surum };
  } catch {
    return null;
  }
}
