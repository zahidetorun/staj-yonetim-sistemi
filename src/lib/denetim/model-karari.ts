import type { BasvuruVerisi } from "../basvuru";
import { agirOlan, type Sonuc, type Sonuclar } from "./kurallar";

/** Görsel dil modelinin yanıtları (alan adları istemdekiyle aynı) */
export type AltYanit = {
  ust_gorulen: string; kase_var: boolean; firma_imza_var: boolean; ust_yapistirilmis: boolean;
  alt_gorulen: string; ogrenci_imza_var: boolean; alt_yapistirilmis: boolean; tarih: string;
};
export type UstYanit = {
  baslik: string; kose: string; dokuman_no: string; ilk_yayin: string; revizyon_tarihi: string; revizyon_no: string; sayfa_no: string;
  calisan: string; muhendis: string; yurtdisi: string; cumartesi: string; ucret: string;
};
/** Belge okuma servisinin ölçümleri: imza ve kaşenin varlığı, ıslaklık belirtileri, okuyabildiği onay tarihleri */
export type Olcum = { varlik: Sonuclar; islaklik: Sonuclar; tarihler: string[] };

const uyari = (mesaj: string, guven = 0.6): Sonuc => ({ durum: "UYARI", mesaj, guven });
const gecti = (guven: number): Sonuc => ({ durum: "GECTI", mesaj: null, guven });
const kaldi = (mesaj: string, guven = 0.85): Sonuc => ({ durum: "KALDI", mesaj, guven });

const AYLAR = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];

/** Gün, ay, yıl sırasıyla yazılmış ve takvimde var olan tarih; YYYY-AA-GG olarak döner. */
export function tarihiAyikla(metin: string): string | null {
  const t = metin.trim().toLocaleLowerCase("tr");
  const m = t.match(/^(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(20\d\d)$/) ?? t.match(/^(\d{1,2})\s+(\p{L}+)\s+(20\d\d)$/u);
  if (!m) return null;
  const ay = /^\d/.test(m[2]) ? Number(m[2]) : AYLAR.indexOf(m[2]) + 1;
  const g = `${m[3]}-${String(ay).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const d = new Date(`${g}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === g ? g : null;
}

/** "Boş sayılan değer": hiçbir şey, tire ya da "yok" */
const bos = (s: string) => /^[\s\-–—_.]*(yok)?[\s.]*$/i.test(s);

/**
 * Madde 19, 20, 22: kaşe ya da imza var mı?
 * Belge yalnızca iki yöntem de "yok" derse geri döner; ayrılırlarsa kararı komisyon verir.
 */
function varMi(ad: string, olcum: Sonuc | undefined, model: boolean): Sonuc {
  if (olcum?.durum === "KALDI") return model ? uyari(`${ad} seçilemedi: yapay zekâ var dedi, ölçüm bulamadı.`, 0.5) : { ...olcum, guven: 0.95 };
  if (model) return gecti(olcum?.durum === "GECTI" ? 0.95 : 0.75);
  return uyari(`${ad} seçilemedi: yapay zekâ göremedi${olcum?.durum === "GECTI" ? ", ölçüm var dedi" : ""}.`, 0.5);
}

export function altKarari(a: AltYanit, o: Olcum, yukleme: string, eski: Sonuclar): Sonuclar {
  const s: Sonuclar = {};
  for (const [kod, ad, var_, yapistirma] of [
    ["firma_kase", "Firma kaşesi", a.kase_var, a.ust_yapistirilmis], ["firma_imza", "Firma imzası", a.firma_imza_var, a.ust_yapistirilmis],
    ["ogrenci_imza", "Öğrenci imzası", a.ogrenci_imza_var, a.alt_yapistirilmis],
  ] as const) {
    s[kod] = varMi(ad, o.varlik[kod], var_);
    if (s[kod].durum === "KALDI") continue;
    if (o.islaklik[kod]) s[kod] = agirOlan(s[kod], o.islaklik[kod]);
    else if (yapistirma) s[kod] = agirOlan(s[kod], uyari("Yapay zekâ, arkasında kâğıttan farklı bir zemin gördü; resim olarak yapıştırılmış olabilir."));
  }
  s.onay_tarihi = onayTarihi(a.tarih, o.tarihler, yukleme, eski.onay_tarihi);
  return s;
}

/** Madde 21: tarihi model okur, kararı kural verir. Belge ancak iki okuma aynıysa geri döner. */
function onayTarihi(okunan: string, digerleri: string[], yukleme: string, eski: Sonuc | undefined): Sonuc {
  if (bos(okunan)) return eski?.durum === "KALDI" ? eski : uyari("Öğrenci onayındaki tarih okunamadı. Gözle kontrol et.", 0.5);
  if (eski?.durum === "KALDI" && !digerleri.length) return uyari(`Öğrenci onayındaki tarih seçilemedi; yapay zekâ "${okunan.slice(0, 20)}" okudu.`, 0.5);
  const t = tarihiAyikla(okunan);
  if (!t) return uyari(`Onay tarihi "${okunan.slice(0, 20)}" okundu; gün, ay ve dört haneli yıl olarak yazılmalı.`, 0.6);
  const ayni = digerleri.includes(t);
  if (digerleri.length && !ayni) return uyari("Öğrenci onayındaki tarih iki okumada farklı çıktı. Gözle kontrol et.", 0.4);
  const yazi = t.split("-").reverse().join(".");
  if (t > yukleme) return ayni ? kaldi(`Onay tarihi (${yazi}) belgenin yüklendiği günden sonra.`) : uyari(`Onay tarihi (${yazi}) belgenin yüklendiği günden sonra görünüyor.`);
  return gecti(ayni ? 0.95 : 0.75);
}

const sade = (s: string) => s.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/[^\p{L}\d]/gu, "");
const EVET: Record<string, boolean> = { e: true, evet: true, h: false, hayir: false };

/** Madde 0, 9-11, 13, 14, 25: modelin okuduğu alanlar. Tek başına modelle belge geri çevrilmez; komisyon uyarılır. */
export function ustKarari(u: UstYanit, v: BasvuruVerisi, tur: string): Sonuclar {
  const s: Sonuclar = {};
  const ekle = (kod: string, x: Sonuc) => { s[kod] = agirOlan(s[kod], x); };

  const ic = sade(u.baslik).includes("dönemiçi") || sade(u.kose) === "ek1a";
  const yaz = sade(u.baslik).includes("yazstaji") || sade(u.kose) === "ek1";
  if (ic && yaz) ekle("belge_turu", uyari("Yapay zekâ, başlık ile sağ üst köşedeki yazıyı çelişkili okudu."));
  else if (tur === "EK1" ? ic : yaz) ekle("belge_turu", uyari(`Yapay zekâ formu ${ic ? "EK-1A" : "EK-1"} olarak okudu.`));

  if (tur === "EK1") {
    const beklenen: Record<string, string> = { "00": "", "01": "08.07.2026" };
    const revizyon = u.revizyon_no.trim();
    const farkli = [
      !sade(u.dokuman_no).endsWith("0296") && "doküman numarası", tarihiAyikla(u.ilk_yayin) !== "2025-03-19" && "ilk yayın tarihi",
      !(revizyon in beklenen) && "revizyon numarası", revizyon in beklenen && (bos(u.revizyon_tarihi) ? "" : u.revizyon_tarihi.trim()) !== beklenen[revizyon] && "revizyon tarihi",
      u.sayfa_no.replace(/\s/g, "") !== "1/1" && "sayfa numarası",
    ].filter(Boolean);
    if (farkli.length) ekle("form_basligi", uyari(`Yapay zekâ başlık kutusunda farklı okudu: ${farkli.join(", ")}.`));
  }

  const { firma: f } = v;
  const sayilar = (x: string) => (x.replace(/(\d)[.\s](?=\d{3}\b)/g, "$1").match(/\d+/g) ?? []).map(Number);
  if (bos(u.calisan)) ekle("calisan", uyari("Çalışan sayısı belgede boş görünüyor."));
  else if (f.calisanSayisi !== null && !sayilar(u.calisan).includes(f.calisanSayisi)) ekle("calisan", uyari(`Çalışan sayısı belgede "${u.calisan.slice(0, 30)}" okundu, başvuruda ${f.calisanSayisi}.`));
  if (bos(u.muhendis)) ekle("muhendis", uyari("Mühendis sayısı belgede boş görünüyor."));
  else if (!/\p{L}{3,}/u.test(u.muhendis)) ekle("muhendis", uyari("Mühendislerin alanı belgede görünmüyor."));
  else if (f.muhendisSayisi !== null && !sayilar(u.muhendis).includes(f.muhendisSayisi)) ekle("muhendis", uyari(`Mühendis sayısı belgede "${u.muhendis.slice(0, 40)}" okundu, başvuruda ${f.muhendisSayisi}.`));

  for (const [kod, ad, okunan, kayit] of [
    ["yurtdisi", "Yurt dışı stajı bilgisi", u.yurtdisi, v.yurtdisi], ["cumartesi", "Cumartesi çalışma bilgisi", u.cumartesi, v.cumartesiDahil], ["ucret", "Ücret bilgisi", u.ucret, v.ucretli],
  ] as const) {
    const e = EVET[sade(okunan)];
    if (e === undefined) ekle(kod, uyari(`${ad} belgede E ya da H olarak okunamadı.`, 0.5));
    else if (e !== kayit) ekle(kod, uyari(`${ad} belgede "${okunan.trim()}" okundu, başvuruda ${kayit ? "E" : "H"}.`));
  }
  return s;
}

/** Model ayarlı ama yanıt vermediyse modelle bakılması gereken maddeler geçmiş sayılmaz. */
export function modelsizKarar(eski: Sonuclar): Sonuclar {
  const s: Sonuclar = {};
  for (const kod of ["firma_kase", "firma_imza", "ogrenci_imza"]) if (eski[kod]?.durum === "GECTI") s[kod] = uyari("Yapay zekâ modeli çalışmadığı için yalnızca ölçümle bakıldı. Gözle kontrol et.", 0.5);
  return s;
}

export type OnMadde = { kod: "ogrenci_imza" | "firma_imza" | "firma_kase"; ad: string; sonuc: "var" | "yok" | "emin_degil"; islak: "islak" | "supheli" | "emin_degil" | null; gerekce: string };

/**
 * Ön kontrol: imza ve kaşe için "var / yok / emin değilim" ve ıslaklık.
 * Yapay zekâ ile ölçüm aynı şeyi söylemiyorsa sonuç "emin değilim" olur.
 */
export function onKontrolOzeti(a: AltYanit, o: Olcum): OnMadde[] {
  return ([
    ["ogrenci_imza", "Öğrenci imzası", a.ogrenci_imza_var, a.alt_yapistirilmis, a.alt_gorulen], ["firma_imza", "İşyeri yetkilisinin imzası", a.firma_imza_var, a.ust_yapistirilmis, a.ust_gorulen],
    ["firma_kase", "İşyeri kaşesi", a.kase_var, a.ust_yapistirilmis, a.ust_gorulen],
  ] as const).map(([kod, ad, model, yapistirma, gorulen]) => {
    const olcum = o.varlik[kod]?.durum;
    const sonuc = model ? (olcum === "KALDI" ? "emin_degil" : "var") : olcum === "KALDI" ? "yok" : "emin_degil";
    const iz = o.islaklik[kod];
    const islak = sonuc === "yok" ? null : iz && iz.durum !== "GECTI" ? (iz.durum === "KALDI" || yapistirma ? "supheli" : "emin_degil") : yapistirma ? "supheli" : sonuc === "var" ? "islak" : "emin_degil";
    const gorulenYazi = bos(gorulen) || gorulen.trim().toLocaleLowerCase("tr") === "boş" ? "Yapay zekâ kutuyu boş gördü." : `Yapay zekânın gördüğü: ${gorulen.trim().slice(0, 160)}.`;
    const ayrilik = sonuc === "emin_degil" ? (model ? " Görüntü ölçümü ise iz bulamadı." : " Görüntü ölçümü ise iz buldu ya da karar veremedi.") : "";
    return { kod, ad, sonuc, islak, gerekce: `${gorulenYazi}${ayrilik}${islak && islak !== "islak" && iz?.mesaj ? ` ${iz.mesaj}` : ""}` };
  });
}
