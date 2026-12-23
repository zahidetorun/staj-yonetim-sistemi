import { readFileSync, writeFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { BasvuruVerisi } from "../basvuru";
import { ek2Formu, ek3Listesi, kabulFormu, type UretimGirdisi } from "./uret";

const sablon = (ad: string) => new Uint8Array(readFileSync(`sablonlar/${ad}`));
const metin = (b: Uint8Array, yol = "word/document.xml") => strFromU8(unzipSync(b)[yol]).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
export const ornekVeri: BasvuruVerisi = {
  tur: "STAJ_II", donem: "DONEM_ICI", baslangic: "2027-02-08", cumartesiDahil: false, haftaGunleri: [1, 2, 3], yurtdisi: false,
  ogrenci: { ad: "Öykü", soyad: "Öğrenci", ogrenciNo: "202313709901", tc: "10000000146", dogumTarihi: "2004-01-15", telefon: "0500 000 00 01", eposta: "ogrenci@ornek.test", oncekiStaj: null },
  firma: {
    ad: "Örnek & Deneme <Yazılım> Sanayi ve Ticaret Anonim Şirketi", faaliyetAlani: "Web yazılımı", telefon: "0266 000 00 00", faks: null, eposta: "bilgi@ornek.test",
    adres: "Örnek Mah. Deneme Cad. No: 1 Altıeylül / Balıkesir", calisanSayisi: 34, muhendisSayisi: 12, muhendisAlani: "Bilgisayar", kamuKurumu: false,
    vergiNo: "0123456789", vergiDairesi: "Kurtdereli", sgkNo: "1234567890", bankaAdi: "Örnek Bank / Merkez", iban: "TR330006100519786457841326",
  },
  yetkili: { adSoyad: "Ali Örnek", unvan: "Yazılım Müdürü", eposta: "ali@ornek.test", telefon: "0500 111 11 11" },
  ucretli: true, devletKatkisi: true, ucretTutari: 8500.5, gunSayisi: 20,
  ek: { sorumluAdSoyad: "S", sorumluUnvan: "Mühendis", gerekce: null, dersDurumu: null, dersGunleri: [] },
};
const girdi: UretimGirdisi = { veri: ornekVeri, bitis: "2027-03-29", gunSayisi: 20, oncekiStajlar: ["Staj-I, 20 işgünü"] };
const sakla = (ad: string, b: Uint8Array) => process.env.CIKTI && writeFileSync(`${process.env.CIKTI}/${ad}`, b);

describe("belge üretimi", () => {
  it("EK-1A'yı doldurur", () => {
    const b = kabulFormu(sablon("ek1a.docx"), girdi);
    sakla("ek1a.docx", b);
    const m = metin(b);
    for (const p of ["10000000146 / T.C.", "Öykü Öğrenci", "15.01.2004", "08.02.2027", "29.03.2027", "Staj-II, 20 işgünü", "Örnek &amp; Deneme &lt;Yazılım&gt;", "12 (Bilgisayar)"]) expect(m).toContain(p);
    expect(m).toContain("|X|X|X|");
    expect(m).toContain("Bilgisayar |Mühendisliği Bölümünde");
  });
  it("EK-1'i doldurur, gün tablosuna dokunmaz", () => {
    const b = kabulFormu(sablon("ek1.docx"), { ...girdi, veri: { ...ornekVeri, donem: "YAZ", haftaGunleri: [] } });
    sakla("ek1.docx", b);
    expect(metin(b)).not.toContain("|X|");
  });
  it("EK-2'yi doldurur", () => {
    const b = ek2Formu(sablon("ek2.docx"), girdi);
    sakla("ek2.docx", b);
    const m = metin(b);
    for (const p of ["8.500,50 TL", "TR33 0006 1005 1978 6457 8413 26", "08.02.2027 - 29.03.2027", "0123456789"]) expect(m).toContain(p);
  });
  it("EK-3'e birden çok öğrenci yazar; TC metin kalır, katkı yoksa firma sütunları boştur", () => {
    const b = ek3Listesi(sablon("ek3.xlsx"), [girdi, { ...girdi, veri: { ...ornekVeri, devletKatkisi: false } }]);
    sakla("ek3.xlsx", b);
    const x = strFromU8(unzipSync(b)["xl/worksheets/sheet1.xml"]);
    expect(x).toMatch(/<c r="C3"[^>]*t="inlineStr"><is><t xml:space="preserve">10000000146/);
    expect(x).toMatch(/<c r="N4"[^>]*\/>/);
    expect(x.match(/<row r="3"/g)).toHaveLength(1);
  });
});
