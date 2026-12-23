import "server-only";
import { cache } from "react";
import { db } from "./db";
import type { StajKurallari, TakvimGirdisi } from "./isgunu";
import { gunden } from "./tarih";

export const ayarlar = cache(async () => new Map((await db.ayar.findMany()).map((a) => [a.anahtar, a.deger])));

export async function stajKurallari(): Promise<StajKurallari> {
  const a = await ayarlar();
  const al = (ad: string) => {
    const d = a.get(ad);
    if (d === undefined) throw new Error(`"${ad}" ayarı yok. "npm run db:ornek" komutunu çalıştır.`);
    return d;
  };
  return {
    isgunu: Number(al("staj.isgunu")),
    oncedenGun: Number(al("basvuru.onceden_gun")),
    yazBaslangic: al("basvuru.yaz_baslangic"),
    yazSon: al("basvuru.yaz_son"),
    yazEkGun: Number(al("basvuru.yaz_ek_gun")),
    donemIciSonGun: Number(al("basvuru.donem_ici_son_gun")),
    haftalikEnAz: Number(al("staj.haftalik_en_az")),
    pazartesiBaslar: al("staj.pazartesi_baslar") === "evet",
    yarimGunSayilir: al("staj.yarim_gun_sayilir") === "evet",
  };
}

/** Defter teslim süresinin ayarları; `sonTeslimGunu` ile kullanılır */
export async function teslimKurallari() {
  const [a, takvim] = await Promise.all([ayarlar(), takvimOku()]);
  return { yazSon: a.get("teslim.yaz_son") ?? "", yazGun: Number(a.get("teslim.yaz_gun") ?? 30), donemIciGun: Number(a.get("teslim.donem_ici_gun") ?? 30), takvim };
}

export async function takvimOku(): Promise<TakvimGirdisi[]> {
  const o = await db.takvimOlayi.findMany({ orderBy: { baslangic: "asc" } });
  return o.map((x) => ({ ad: x.ad, tur: x.tur, baslangic: gunden(x.baslangic), bitis: gunden(x.bitis) }));
}
