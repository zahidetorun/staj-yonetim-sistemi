import { apiKullanicisi, dosyaYaniti, hataYaniti } from "@/lib/api";
import { excelYaz } from "@/lib/belge/basit-excel";
import { db } from "@/lib/db";
import { DONEM_ADI, TUR_ADI } from "@/lib/durum";
import { kaydet } from "@/lib/kayit";
import { bugun, gunden } from "@/lib/tarih";

const SUTUNLAR = [["Öğrenci No", 14], ["Ad Soyad", 28], ["Staj", 9], ["Dönem", 16], ["Firma", 36], ["Başlangıç", 12], ["Bitiş", 12], ["Kabul Edilen İşgünü", 20], ["Sonuç", 12]].map(([ad, en]) => ({ ad: ad as string, en: en as number }));
const tarih = (d: Date | null) => (d ? gunden(d).split("-").reverse().join(".") : null);

/** Danışmanın OBS'ye gireceği stajlar */
export async function GET() {
  const k = await apiKullanicisi("DANISMAN");
  if (!k) return hataYaniti("Bu listeyi görme yetkin yok.", 403);
  const liste = await db.stajBasvurusu.findMany({
    where: { durum: "KABUL", obsGirildi: null, ogrenci: { danismanId: k.id } }, orderBy: { ogrenci: { ogrenciNo: "asc" } },
    include: { firma: { select: { ad: true } }, ogrenci: { select: { ogrenciNo: true, kullanici: { select: { ad: true, soyad: true } } } } },
  });
  await kaydet(k.id, "Not listesi indirildi", undefined, `${liste.length} staj`);
  const dosya = excelYaz("Staj notları", SUTUNLAR, liste.map((b) => [
    b.ogrenci.ogrenciNo, `${b.ogrenci.kullanici.ad} ${b.ogrenci.kullanici.soyad}`, TUR_ADI[b.tur], DONEM_ADI[b.donem], b.firma?.ad ?? null, tarih(b.baslangic), tarih(b.bitis), b.kabulEdilenGun, "Başarılı",
  ]));
  return dosyaYaniti(dosya, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `staj-not-listesi-${bugun()}.xlsx`, true);
}
