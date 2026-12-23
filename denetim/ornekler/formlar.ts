// Ölçüm için uydurma bilgilerle doldurulmuş formlar üretir: tsx denetim/ornekler/formlar.ts <klasör>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { BasvuruVerisi } from "../../src/lib/basvuru";
import { ek2Formu, kabulFormu } from "../../src/lib/belge/uret";

const klasor = process.argv[2] ?? "denetim/ornekler/cikti";
mkdirSync(klasor, { recursive: true });
const sablon = (ad: string) => new Uint8Array(readFileSync(`sablonlar/${ad}.docx`));

function tc(i: number) {
  const r = String(213450000 + i * 7919).split("").map(Number);
  const tek = r[0] + r[2] + r[4] + r[6] + r[8], cift = r[1] + r[3] + r[5] + r[7];
  r.push((((tek * 7 - cift) % 10) + 10) % 10);
  r.push(r.reduce((a, b) => a + b, 0) % 10);
  return r.join("");
}
const kisiler = [["Öykü", "Çağlayangil"], ["Işıl", "Şen"], ["Muhammed Yiğit", "Karahasanoğlu"], ["Can", "Ak"], ["Gülşah Nur", "Özgüven"], ["İlker", "Uğurlu"]];
const firmalar: [string, string, string][] = [
  ["Örnek Yazılım A.Ş.", "Web yazılımı", "Deneme Mah. 1. Sok. No: 5 Altıeylül / Balıkesir"],
  ["Uydurma Bilişim ve Danışmanlık Hizmetleri Sanayi Ticaret Limited Şirketi", "Kurumsal yazılım geliştirme ve bakım", "Uydurma Organize Sanayi Bölgesi 12. Cadde Kat: 3 Daire: 14 Karesi / Balıkesir"],
  ["Test Gömülü Ltd. Şti.", "Gömülü sistemler", "Test Cad. 9 Bandırma / Balıkesir"],
];
const liste = kisiler.map(([ad, soyad], i) => {
  const [firma, alan, adres] = firmalar[i % 3];
  const donemIci = i % 2 === 1;
  const veri: BasvuruVerisi = {
    tur: i % 3 ? "STAJ_I" : "STAJ_II", donem: donemIci ? "DONEM_ICI" : "YAZ", baslangic: donemIci ? "2027-02-08" : "2027-07-05", cumartesiDahil: false,
    haftaGunleri: donemIci ? [1, 2, 3] : [], yurtdisi: false, ucretli: true, devletKatkisi: true, ucretTutari: 9000 + i * 250, gunSayisi: 20,
    ek: { sorumluAdSoyad: null, sorumluUnvan: null, gerekce: null, dersDurumu: null, dersGunleri: [] },
    ogrenci: { ad, soyad, ogrenciNo: `2023137099${10 + i}`, tc: tc(i + 1), dogumTarihi: `200${3 + (i % 3)}-0${i + 1}-1${i}`, telefon: `0500 000 00 ${10 + i}`, eposta: `ornek${i + 1}@ornek.test`, oncekiStaj: null },
    firma: { ad: firma, faaliyetAlani: alan, telefon: "0266 000 00 00", faks: null, eposta: "bilgi@ornek.test", adres, calisanSayisi: 12 + i, muhendisSayisi: 2 + i, muhendisAlani: "Bilgisayar", kamuKurumu: false,
      vergiNo: "0123456789", vergiDairesi: "Kurtdereli", sgkNo: "1234567890", bankaAdi: "Örnek Bank / Merkez", iban: "TR330006100519786457841326" },
    yetkili: { adSoyad: "Ali Örnek", unvan: "Yazılım Müdürü", eposta: "ali@ornek.test", telefon: "0500 111 11 11" },
  };
  const bitis = donemIci ? "2027-03-29" : "2027-08-02";
  const girdi = { veri, bitis, gunSayisi: 20, oncekiStajlar: [] };
  writeFileSync(`${klasor}/kabul${i}.docx`, kabulFormu(sablon(donemIci ? "ek1a" : "ek1"), girdi));
  writeFileSync(`${klasor}/ek2_${i}.docx`, ek2Formu(sablon("ek2"), girdi));
  return { veri, bitis };
});
writeFileSync(`${klasor}/veri.json`, JSON.stringify(liste, null, 1));
