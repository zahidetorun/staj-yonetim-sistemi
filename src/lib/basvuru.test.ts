import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { takvimVerileri } from "../../prisma/veriler";
import { basvuruyuDenetle, donemEngeli, eksikAlanlar, gerekenBelgeler, type BasvuruVerisi } from "./basvuru";
import { dosyaAdiTemizle, dosyayiTani, EN_BUYUK_DOSYA } from "./dosya";
import { ibanGecerli } from "./kimlik";
import { dosyaCoz, dosyaSifrele } from "./sifreleme";

const tam: BasvuruVerisi = {
  tur: "STAJ_I", donem: "YAZ", baslangic: "2027-07-05", cumartesiDahil: false, haftaGunleri: [], yurtdisi: false,
  ogrenci: { ad: "A", soyad: "B", ogrenciNo: "1", tc: "1", dogumTarihi: "2004-01-01", telefon: "05000000000", eposta: "a@ornek.test", oncekiStaj: null },
  firma: { ad: "F", faaliyetAlani: "Yazılım", telefon: "1", faks: null, eposta: "f@ornek.test", adres: "X", calisanSayisi: 5, muhendisSayisi: 1, muhendisAlani: "Bilgisayar", kamuKurumu: false, vergiNo: null, vergiDairesi: null, sgkNo: null, bankaAdi: null, iban: null },
  yetkili: { adSoyad: "Y", unvan: "Müdür", eposta: "y@ornek.test", telefon: "1" }, ucretli: false, devletKatkisi: false, ucretTutari: null, gunSayisi: 20,
  ek: { sorumluAdSoyad: "S", sorumluUnvan: "Mühendis", gerekce: null, dersDurumu: null, dersGunleri: [] },
};
const kurallar = { isgunu: 20, oncedenGun: 20, yazBaslangic: "06-01", yazSon: "07-15", yazEkGun: 1, donemIciSonGun: 10, haftalikEnAz: 3, pazartesiBaslar: true, yarimGunSayilir: true };
const takvim = takvimVerileri.map(([ad, tur, baslangic, bitis]) => ({ ad, tur, baslangic, bitis: bitis ?? baslangic }));
const hatalar = (veri: BasvuruVerisi, ek = {}) =>
  basvuruyuDenetle({ veri, takvim, kurallar, basvuruGunu: "2027-06-01", bugun: "2027-06-01", digerStajlar: [], ...ek }).bulgular.filter((b) => b.tur === "hata").map((b) => b.metin).join(" ");

describe("başvuru denetimi", () => {
  it("tam başvuruda eksik ve hata yok", () => { expect(eksikAlanlar(tam)).toEqual([]); expect(hatalar(tam)).toBe(""); });
  it("sıfır mühendisi dolu sayar ama firmayı reddeder", () => {
    const v = { ...tam, firma: { ...tam.firma, muhendisSayisi: 0 } };
    expect(eksikAlanlar(v)).toEqual([]);
    expect(hatalar(v)).toContain("mühendis");
  });
  it("katkı istenince firma ödeme bilgilerini ister", () => expect(eksikAlanlar({ ...tam, ucretli: true, devletKatkisi: true })).toHaveLength(6));
  it("ücretli stajda EK-1 ve EK-2 yüklenir, ücretsizde yalnızca EK-1", () => {
    expect(gerekenBelgeler(tam)).toEqual(["EK1"]);
    expect(gerekenBelgeler({ donem: "YAZ", devletKatkisi: true })).toEqual(["EK1", "EK2"]);
    expect(gerekenBelgeler({ donem: "DONEM_ICI", devletKatkisi: false })).toEqual(["EK1A"]);
  });
  it("kamu kurumunda katkıyı reddeder", () => expect(hatalar({ ...tam, devletKatkisi: true, firma: { ...tam.firma, kamuKurumu: true } })).toContain("Kamu"));
  it("diğer stajla çakışmayı bulur", () => {
    expect(hatalar(tam, { digerStajlar: [{ ad: "Staj-II", baslangic: "2027-08-02", bitis: "2027-08-30" }] })).toContain("Staj-II");
    expect(hatalar(tam, { digerStajlar: [{ ad: "Staj-II", baslangic: "2027-08-03", bitis: "2027-08-30" }] })).toBe("");
  });
  it("düzeltmede süre ilk gönderime göre sayılır, ama başlangıç geçmişse reddedilir", () => {
    expect(hatalar(tam, { bugun: "2027-06-25" })).toBe("");
    expect(hatalar(tam, { bugun: "2027-07-05" })).toContain("geçmiş");
  });
});

it("yaz başvurusu dönem açılmadan gönderilemez", () => {
  expect(donemEngeli(tam, kurallar, "2027-05-31")).toContain("1 Haziran 2027");
  expect(donemEngeli(tam, kurallar, "2027-06-01")).toBeNull();
  expect(donemEngeli({ ...tam, donem: "DONEM_ICI" }, kurallar, "2026-12-17")).toBeNull();
});

describe("dosya denetimi", () => {
  const b = (s: string) => new Uint8Array(Buffer.from(s, "latin1"));
  it("içeriğe bakar, ada değil", () => {
    expect(dosyayiTani(b("%PDF-1.7\n1 0 obj\n%%EOF"))).toMatchObject({ mime: "application/pdf" });
    expect(dosyayiTani(b("\x89PNG\r\n\x1a\nxx"))).toMatchObject({ mime: "image/png" });
    for (const k of ["", "<html><script>", "PK\x03\x04 word", "%PDF-1.7 yarim", "%PDF-1.7 trailer /Encrypt 5 0 R %%EOF"]) expect(dosyayiTani(b(k))).toHaveProperty("hata");
    expect(dosyayiTani(new Uint8Array(EN_BUYUK_DOSYA + 1))).toHaveProperty("hata");
  });
  it("dosya adını temizler", () => {
    expect(dosyaAdiTemizle('../../etc/"x"\r\n.pdf.exe', "pdf")).not.toMatch(/[/"\r\n\\]/);
    expect(dosyaAdiTemizle("Öykü imzalı form.PDF", "pdf")).toBe("Öykü imzalı form.pdf");
    expect(dosyaAdiTemizle("???", "png")).toBe("belge.png");
  });
});

it("IBAN sağlaması", () => {
  expect(ibanGecerli("TR33 0006 1005 1978 6457 8413 26")).toBe(true);
  expect(ibanGecerli("TR34 0006 1005 1978 6457 8413 26")).toBe(false);
  expect(ibanGecerli("DE89370400440532013000")).toBe(false);
});

describe("dosya şifreleme", () => {
  beforeAll(() => { process.env.VERI_ANAHTARI = randomBytes(32).toString("base64"); });
  it("yalnızca aynı belge kimliğiyle açılır", () => {
    const s = dosyaSifrele(new Uint8Array([1, 2, 3]), "belge-1");
    expect([...dosyaCoz(s, "belge-1")]).toEqual([1, 2, 3]);
    expect(() => dosyaCoz(s, "belge-2")).toThrow();
  });
});
