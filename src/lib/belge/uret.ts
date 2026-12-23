import type { BasvuruVerisi } from "../basvuru";
import { TUR_ADI } from "../durum";
import { ibanYaz } from "../kimlik";
import { ek3Doldur } from "./excel";
import { WordFormu } from "./word";

export type UretimGirdisi = {
  veri: BasvuruVerisi;
  bitis: string;
  gunSayisi: number;
  /** Örn. "Staj-I, 20 işgünü" */
  oncekiStajlar: string[];
};

const tarih = (g: string | null) => (g ? g.split("-").reverse().join(".") : "");
const eh = (b: boolean) => (b ? "E" : "H");
const para = (n: number) => new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2 }).format(n);
const adSoyad = (o: BasvuruVerisi["ogrenci"]) => `${o.ad} ${o.soyad}`;

/** EK-1 ve EK-1A aynı hücre düzenini kullanır; EK-1A'da ayrıca gün tablosu vardır. */
export function kabulFormu(sablon: Uint8Array, { veri: v, bitis, gunSayisi, oncekiStajlar }: UretimGirdisi) {
  const f = new WordFormu(sablon);
  f.paragraftaDegistir(2, /^[….\s]+/, "Bilgisayar ");
  const { ogrenci: o, firma: i, yetkili: y } = v;
  f.yaz(0, 0, 1, `${o.tc} / ${o.uyruk || "T.C."}`);
  f.yaz(0, 1, 1, adSoyad(o));
  f.yaz(0, 2, 1, tarih(o.dogumTarihi));
  f.yaz(0, 3, 1, o.ogrenciNo);
  f.yaz(0, 0, 3, oncekiStajlar.join("; ") || "Yok");
  f.yaz(0, 3, 3, `${o.eposta} / ${o.telefon ?? ""}`);

  [i.ad, i.faaliyetAlani, i.telefon, i.faks, i.eposta, String(i.calisanSayisi ?? ""), `${i.muhendisSayisi ?? ""} (${i.muhendisAlani ?? ""})`]
    .forEach((d, satir) => f.yaz(1, satir, 1, d ?? ""));
  f.yaz(1, 0, 3, eh(v.yurtdisi));
  f.yaz(1, 1, 3, tarih(v.baslangic));
  f.yaz(1, 2, 3, tarih(bitis));
  f.yaz(1, 3, 3, `${TUR_ADI[v.tur]}, ${gunSayisi} işgünü`);
  f.yaz(1, 5, 3, eh(v.cumartesiDahil));
  f.yaz(1, 6, 3, eh(v.ucretli));

  [y.adSoyad, y.unvan, y.eposta, y.telefon].forEach((d, satir) => f.yaz(2, satir, 1, d ?? ""));
  if (v.donem === "DONEM_ICI") for (const g of v.haftaGunleri) f.yaz(3, 1, g - 1, "X");
  return f.kaydet();
}

export function ek2Formu(sablon: Uint8Array, { veri: v, bitis, gunSayisi }: UretimGirdisi) {
  const f = new WordFormu(sablon);
  const { ogrenci: o, firma: i } = v;
  const aralik = `${tarih(v.baslangic)} - ${tarih(bitis)}`;
  f.paragraftaDegistir(0, /…\/…\/202…-…\/…\/202\.\.\./, aralik);
  [adSoyad(o), o.tc, tarih(o.dogumTarihi), o.ogrenciNo, "Bilgisayar Mühendisliği"].forEach((d, n) => f.yaz(0, n + 1, 1, ` ${d}`));
  f.yaz(0, 6, 1, `: ${o.telefon ?? ""}   E-posta: ${o.eposta}`, true);
  [i.vergiNo, i.sgkNo, i.vergiDairesi, i.ad, String(i.calisanSayisi ?? ""), [i.telefon, i.faks].filter(Boolean).join(" / "), i.adres, i.bankaAdi]
    .forEach((d, satir) => f.yaz(1, satir, 2, d ?? ""));
  f.yaz(1, 8, 2, i.iban ? ibanYaz(i.iban) : "", true);
  f.yaz(1, 9, 2, v.ucretTutari === null ? "" : `${para(v.ucretTutari)} TL`, true);
  f.yaz(1, 10, 2, aralik, true);
  f.yaz(1, 11, 2, `${gunSayisi} işgünü`);
  return f.kaydet();
}

/** EK-3'ün bir öğrenciye ait satırı; Faz 4'teki toplu liste de bunu kullanır. */
export function ek3Satiri(sira: number, { veri: v, bitis, gunSayisi }: UretimGirdisi): (string | number | null)[] {
  const { ogrenci: o, firma: i } = v;
  const ogrenci = [
    sira, adSoyad(o), o.tc, "Bilgisayar Mühendisliği", o.ogrenciNo, o.telefon, tarih(o.dogumTarihi), v.cumartesiDahil ? "Dahil" : "Değil",
    tarih(v.baslangic), tarih(bitis), gunSayisi, o.eposta, TUR_ADI[v.tur],
  ];
  // Firma sütunları yalnızca işsizlik fonu katkısı istenecekse doldurulur.
  const firma = v.devletKatkisi
    ? [i.ad, i.adres, i.calisanSayisi, v.yetkili.telefon, i.vergiNo, i.vergiDairesi, i.bankaAdi, i.iban && ibanYaz(i.iban)]
    : Array(8).fill(null);
  return [...ogrenci, ...firma];
}

export const ek3Listesi = (sablon: Uint8Array, girdiler: UretimGirdisi[]) =>
  ek3Doldur(sablon, girdiler.map((g, n) => ek3Satiri(n + 1, g)));
