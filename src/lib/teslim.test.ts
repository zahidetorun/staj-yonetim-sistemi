import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { excelYaz } from "./belge/basit-excel";
import { maskele } from "./maske";
import { ayniAdres, sicilOrtalamasi, sonTeslimGunu } from "./teslim";

describe("son teslim günü", () => {
  const donem = (baslangic: string, bitis: string) => ({ ad: "Güz dönemi", tur: "DERS_DONEMI" as const, baslangic, bitis });
  const g = { yazSon: "2026-10-30", yazGun: 30, donemIciGun: 30, takvim: [donem("2026-09-14", "2027-01-03"), donem("2027-09-13", "2028-01-02")] };
  it("yaz stajında ilan edilen tarih, yalnızca o yıl için", () => expect(sonTeslimGunu({ donem: "YAZ", bitis: "2026-08-14" }, g)).toBe("2026-10-30"));
  it("ilan yoksa güz dönemi başladıktan 30 gün sonra", () => expect(sonTeslimGunu({ donem: "YAZ", bitis: "2027-08-02" }, g)).toBe("2027-10-13"));
  it("takvimde güz dönemi yoksa tarih uydurmaz", () => expect(sonTeslimGunu({ donem: "YAZ", bitis: "2028-08-02" }, g)).toBeNull());
  it("dönem içinde bitişten 30 gün sonra", () => expect(sonTeslimGunu({ donem: "DONEM_ICI", bitis: "2026-12-04" }, g)).toBe("2027-01-03"));
});

describe("maskeleme", () => {
  const m = maskele("Zeynep Defterli olarak başladım. ZEYNEP'in işi; Örnek Yazılım A.Ş. ekibi. Tel 0532 123 45 67, +90 532 123 45 67, TC 10000000146, a.b@firma.com.tr https://x.y/z 2026 yılında 20 gün", ["Zeynep Defterli", "Zeynep", "Defterli", "Örnek Yazılım A.Ş.", null]);
  it("kişisel bilgileri çıkarır", () => expect(m).not.toMatch(/Zeynep|ZEYNEP|Defterli|0532|532 123|10000000146|firma\.com|x\.y|Örnek/));
  it("anlamı taşıyan sayıları korur", () => expect(m).toContain("2026 yılında 20 gün"));
  it("sözcük içindeki benzerliğe dokunmaz", () => expect(maskele("Candaş canlı sistemde çalıştı, Can geldi", ["Can"])).toBe("Candaş canlı sistemde çalıştı, [ad] geldi"));
});

it("adres karşılaştırması", () => {
  expect(ayniAdres("https://www.video.test/a/", "http://video.test/a")).toBe(true);
  expect(ayniAdres("https://video.test/a", "https://video.test/b")).toBe(false);
});
it("sicil ortalaması", () => expect(sicilOrtalamasi({ devam: 4, sorumluluk: 4, isiVaktindeYapma: 3, grupCalismasi: 3, kendiniGelistirme: 4 })).toBe(3.6));
it("Excel: formül gibi başlayan metin metin kalır", () => {
  const x = strFromU8(unzipSync(excelYaz("A & B", [{ ad: "Ad", en: 10 }], [["=1+1"], ["<x>"]]))["xl/worksheets/sheet1.xml"]);
  expect(x).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1');
  expect(x).toContain("&lt;x&gt;");
});
