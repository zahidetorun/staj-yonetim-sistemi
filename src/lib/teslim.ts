import { gunEkle, type Gun } from "./tarih";

/** Defterin son teslim günü. Yaz stajında bölümün ilan ettiği tarih bu staj için güncel değilse null. */
export function sonTeslimGunu(g: { donem: "YAZ" | "DONEM_ICI"; bitis: Gun | null; yazSon: Gun; donemIciGun: number }): Gun | null {
  if (!g.bitis) return null;
  if (g.donem === "DONEM_ICI") return gunEkle(g.bitis, g.donemIciGun);
  return g.yazSon >= g.bitis && g.yazSon.slice(0, 4) === g.bitis.slice(0, 4) ? g.yazSon : null;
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
