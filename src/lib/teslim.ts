import type { TakvimGirdisi } from "./isgunu";
import { gunEkle, type Gun } from "./tarih";

export type TeslimKurallari = { yazSon: Gun; yazGun: number; donemIciGun: number; takvim: TakvimGirdisi[] };

/**
 * Defterin son teslim günü. Dönem içi stajda bitişten, yaz stajında güz dönemi başladıktan sonra sayılır.
 * Bölüm o yıl için bir tarih ilan ettiyse yaz stajında o geçerlidir. Takvimde dönem yoksa null.
 */
export function sonTeslimGunu(g: { donem: "YAZ" | "DONEM_ICI"; bitis: Gun | null }, k: TeslimKurallari): Gun | null {
  if (!g.bitis) return null;
  const bitis = g.bitis;
  if (g.donem === "DONEM_ICI") return gunEkle(bitis, k.donemIciGun);
  if (k.yazSon >= bitis && k.yazSon.slice(0, 4) === bitis.slice(0, 4)) return k.yazSon;
  const guz = k.takvim.filter((o) => o.tur === "DERS_DONEMI" && o.baslangic > bitis && o.baslangic.slice(0, 4) === bitis.slice(0, 4)).map((o) => o.baslangic).sort()[0];
  return guz ? gunEkle(guz, k.yazGun) : null;
}

/** Amir değerlendirmesindeki ölçütler; sicil fişindeki sırayla */
export const SICIL_OLCUTLERI = [
  ["devam", "Devam durumu"], ["sorumluluk", "Sorumluluk duygusu"], ["isiVaktindeYapma", "İşi vaktinde ve tam yapma"],
  ["grupCalismasi", "Grup çalışmasına yatkınlık"], ["kendiniGelistirme", "Kendisini geliştirme isteği"],
] as const;
export const SICIL_NOTLARI = [[4, "A (Pekiyi)"], [3, "B (İyi)"], [2, "C (Orta)"], [1, "D (Başarısız)"]] as const;

type Notlar = Record<(typeof SICIL_OLCUTLERI)[number][0], number>;
export const sicilOrtalamasi = (s: Notlar) => SICIL_OLCUTLERI.reduce((t, [a]) => t + s[a], 0) / SICIL_OLCUTLERI.length;

const sadeAdres = (a: string) => a.trim().replace(/\/+$/, "").replace(/^https?:\/\/(www\.)?/i, "").toLowerCase();
export const ayniAdres = (a: string, b: string) => sadeAdres(a) === sadeAdres(b);

export type DefterBulgulari = {
  gunlukSayfa: number; imzasiz: number[]; belirsiz: number[]; tarihsiz: number[]; benzer: number[]; karekodlar: string[]; elYazisi: boolean;
  kalemler: { ad: string; en: number; puan: number; aciklama: string }[]; konular: string[];
};
