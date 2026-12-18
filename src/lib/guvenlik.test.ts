import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { jetonOku, jetonUret } from "./jeton";
import { tcGecerli, tcMaskele } from "./kimlik";
import { yolunRolu } from "./roller";
import { coz, ozetle, sifrele } from "./sifreleme";

beforeAll(() => {
  process.env.VERI_ANAHTARI = randomBytes(32).toString("base64");
  process.env.OZET_ANAHTARI = randomBytes(32).toString("base64");
  process.env.JWT_ANAHTARI = randomBytes(32).toString("hex");
});

describe("TC kimlik", () => {
  it("sağlamayı denetler", () => {
    expect(tcGecerli("10000000146")).toBe(true); // herkesçe bilinen örnek numara
    expect(tcGecerli("10000000147")).toBe(false);
    expect(tcGecerli("00000000000")).toBe(false);
    expect(tcGecerli("1000000014")).toBe(false);
  });
  it("maskeler", () => expect(tcMaskele("10000000146")).toBe("100******46"));
});

describe("şifreleme", () => {
  it("geri çözülür, her seferinde farklı metin üretir", () => {
    const a = sifrele("10000000146 ğüşİ");
    expect(coz(a)).toBe("10000000146 ğüşİ");
    expect(sifrele("10000000146 ğüşİ")).not.toBe(a);
  });
  it("kurcalanmış veriyi reddeder", () => {
    const p = sifrele("gizli").split(".");
    const veri = Buffer.from(p[3], "base64");
    veri[0] ^= 1;
    expect(() => coz([p[0], p[1], p[2], veri.toString("base64")].join("."))).toThrow();
  });
  it("özet kararlıdır", () => expect(ozetle("x")).toBe(ozetle("x")));
});

describe("oturum jetonu", () => {
  const icerik = { kullaniciId: "u1", rol: "KOMISYON" as const, surum: 2 };
  it("okunur", async () => expect(await jetonOku(await jetonUret(icerik))).toEqual(icerik));
  it("başka anahtarla ya da süresi geçmiş imzayı reddeder", async () => {
    const uret = (anahtar: string, son: number) =>
      new SignJWT({ rol: "YONETICI", surum: 0 }).setProtectedHeader({ alg: "HS256" }).setSubject("u1").setIssuer("sys")
        .setExpirationTime(son).sign(new TextEncoder().encode(anahtar));
    const simdi = Math.floor(Date.now() / 1000);
    expect(await jetonOku(await uret("y".repeat(40), simdi + 99))).toBeNull();
    expect(await jetonOku(await uret(process.env.JWT_ANAHTARI!, simdi - 99))).toBeNull();
    expect(await jetonOku("bozuk")).toBeNull();
  });
});

it("yol-rol eşlemesi önek hatası yapmaz", () => {
  expect(yolunRolu("/yonetim/ayarlar")).toBe("YONETICI");
  expect(yolunRolu("/ogrenci")).toBe("OGRENCI");
  expect(yolunRolu("/ogrenciler")).toBeNull();
  expect(yolunRolu("/")).toBeNull();
});
