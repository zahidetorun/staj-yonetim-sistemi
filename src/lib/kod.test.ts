import { randomBytes } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { jetonOku, jetonUret } from "./jeton";
import { cihazJetonu, cihazTaniniyor, epostaMaskele, kodGerekli, kodJetonu, kodJetonuOku, kodOku, kodOzeti, kodUret } from "./kod";

beforeAll(() => {
  process.env.JWT_ANAHTARI = randomBytes(32).toString("hex");
  process.env.OZET_ANAHTARI = randomBytes(32).toString("base64");
});
afterEach(() => { delete process.env.GIRIS_KODU; });

const GERCEK = "smtp://a:b@smtp.gmail.com:587?requireTLS=true";

describe("giriş kodu", () => {
  it("her zaman 6 hanelidir", () => { for (let i = 0; i < 500; i++) expect(kodUret()).toMatch(/^\d{6}$/); });
  it("boşluklu yazılanı okur, eksik ve harfliyi almaz", () => {
    expect(kodOku("012 345")).toBe("012345");
    expect(kodOku(" 012-345 ")).toBe("012345");
    for (const h of ["12345", "1234567", "12a456", "", null]) expect(kodOku(h)).toBeNull();
  });
  it("özet satıra bağlıdır", () => expect(kodOzeti("a", "123456")).not.toBe(kodOzeti("b", "123456")));
  it("yalnızca gerçek sunucuda ve gerçek adreste sorulur", () => {
    expect(kodGerekli("x@balikesir.edu.tr", GERCEK)).toBe(true);
    expect(kodGerekli("yonetici@ornek.test", GERCEK)).toBe(false);
    expect(kodGerekli("x@balikesir.edu.tr", "smtp://posta:1025")).toBe(false);
    expect(kodGerekli("x@balikesir.edu.tr", null)).toBe(false);
    process.env.GIRIS_KODU = "kapali";
    expect(kodGerekli("x@balikesir.edu.tr", GERCEK)).toBe(false);
  });
  it("adresi maskeler", () => expect(epostaMaskele("202313709045@ogr.balikesir.edu.tr")).toBe("20***@ogr.balikesir.edu.tr"));
});

describe("kod ve cihaz jetonları", () => {
  const k = { id: "u1", oturumSurumu: 3 };
  it("şifre değişince ve başka hesapta cihaz tanınmaz", async () => {
    const j = await cihazJetonu(k);
    expect(await cihazTaniniyor(j, k)).toBe(true);
    expect(await cihazTaniniyor(j, { ...k, oturumSurumu: 4 })).toBe(false);
    expect(await cihazTaniniyor(j, { ...k, id: "u2" })).toBe(false);
    expect(await cihazTaniniyor(undefined, k)).toBe(false);
  });
  it("jetonlar birbirinin yerine geçmez", async () => {
    const [kod, cihaz, oturum] = [await kodJetonu("u1"), await cihazJetonu(k), await jetonUret({ kullaniciId: "u1", rol: "OGRENCI", surum: 3 })];
    expect(await kodJetonuOku(kod)).toBe("u1");
    for (const j of [cihaz, oturum]) expect(await kodJetonuOku(j)).toBeNull();
    for (const j of [kod, oturum]) expect(await cihazTaniniyor(j, k)).toBe(false);
    for (const j of [kod, cihaz]) expect(await jetonOku(j)).toBeNull();
  });
});
