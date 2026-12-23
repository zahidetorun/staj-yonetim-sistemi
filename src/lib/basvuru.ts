import { gerekceIster, stajPlanla, type Bulgu, type Donem, type Plan, type StajKurallari, type TakvimGirdisi } from "./isgunu";
import { uzunTarih, type Gun } from "./tarih";

/** Başvurunun bütün bilgileri. `ek` dışındakiler belgelere yazılır; biri değişirse imzalı belgeler geçersiz sayılır. */
export type BasvuruVerisi = {
  tur: "STAJ_I" | "STAJ_II";
  donem: Donem;
  baslangic: Gun | null;
  cumartesiDahil: boolean;
  haftaGunleri: number[];
  gunSayisi: number;
  yurtdisi: boolean;
  ogrenci: { ad: string; soyad: string; ogrenciNo: string; tc: string; uyruk?: string | null; dogumTarihi: Gun | null; telefon: string | null; eposta: string; oncekiStaj: string | null };
  firma: {
    ad: string | null; faaliyetAlani: string | null; telefon: string | null; faks: string | null; eposta: string | null; adres: string | null;
    calisanSayisi: number | null; muhendisSayisi: number | null; muhendisAlani: string | null; kamuKurumu: boolean;
    vergiNo: string | null; vergiDairesi: string | null; sgkNo: string | null; bankaAdi: string | null; iban: string | null;
  };
  yetkili: { adSoyad: string | null; unvan: string | null; eposta: string | null; telefon: string | null };
  ucretli: boolean;
  devletKatkisi: boolean;
  ucretTutari: number | null;
  /** Formda yeri olmayan bilgiler; değişmeleri imzalı belgeyi geçersiz kılmaz */
  ek: {
    sorumluAdSoyad: string | null; sorumluUnvan: string | null; gerekce: string | null;
    dersDurumu: "DEVAM_EDIYOR" | "DERSLERI_BITTI" | null; dersGunleri: number[];
  };
};

/** İmzalı forma yazılan bilgilerin karşılaştırılabilir hali */
export const formOzeti = ({ ek: _, ...v }: BasvuruVerisi) => JSON.stringify(v);

/** Doldurulmamış zorunlu alanların ekrandaki adları */
export function eksikAlanlar(v: BasvuruVerisi): string[] {
  const { firma: f, yetkili: y, ogrenci: o, ek } = v;
  const zorunlu: [string, unknown][] = [
    ["Başlangıç tarihi", v.baslangic],
    ["Telefonun", o.telefon],
    ["Doğum tarihin", o.dogumTarihi],
    ["Firma adı", f.ad],
    ["Firmanın faaliyet alanı", f.faaliyetAlani],
    ["Firma adresi", f.adres],
    ["Firma telefonu", f.telefon],
    ["Firma e-postası", f.eposta],
    ["Çalışan sayısı", f.calisanSayisi],
    ["Mühendis sayısı", f.muhendisSayisi],
    ["Mühendislerin alanı", f.muhendisAlani],
    ["Sorumlu mühendisin adı soyadı", ek.sorumluAdSoyad],
    ["Sorumlu mühendisin unvanı", ek.sorumluUnvan],
    ["Yetkilinin adı soyadı", y.adSoyad],
    ["Yetkilinin görevi", y.unvan],
    ["Yetkilinin e-postası", y.eposta],
    ["Yetkilinin telefonu", y.telefon],
  ];
  if (v.donem === "DONEM_ICI") zorunlu.push(["Ders durumun", ek.dersDurumu]);
  if (v.donem === "DONEM_ICI" && ek.dersDurumu === "DEVAM_EDIYOR") zorunlu.push(["Dersinin olduğu günler", ek.dersGunleri.length || null]);
  if (v.devletKatkisi)
    zorunlu.push(
      ["Ücret tutarı", v.ucretTutari],
      ["Vergi numarası", f.vergiNo],
      ["Vergi dairesi", f.vergiDairesi],
      ["SGK işyeri numarası", f.sgkNo],
      ["Banka ve şube", f.bankaAdi],
      ["IBAN", f.iban],
    );
  return zorunlu.filter(([, d]) => d === null || d === "").map(([ad]) => ad);
}

export type DigerStaj = { ad: string; baslangic: Gun; bitis: Gun };

/** Başvurunun tarih ve firma kurallarına uygunluğu. `basvuruGunu`: ilk gönderim günü ya da bugün. */
export function basvuruyuDenetle(g: {
  veri: BasvuruVerisi; takvim: TakvimGirdisi[]; kurallar: StajKurallari; basvuruGunu: Gun; bugun: Gun; digerStajlar: DigerStaj[]; sureEsnek?: boolean;
}): { plan: Plan | null; bulgular: Bulgu[] } {
  const { veri: v } = g;
  const plan = v.baslangic
    ? stajPlanla({
        baslangic: v.baslangic, donem: v.donem, cumartesi: v.cumartesiDahil, haftaGunleri: v.haftaGunleri,
        takvim: g.takvim, kurallar: g.kurallar, bugun: g.basvuruGunu, sureEsnek: g.sureEsnek,
        gunSayisi: v.gunSayisi, dersGunleri: v.ek.dersDurumu === "DEVAM_EDIYOR" ? v.ek.dersGunleri : [], dersleriBitti: v.donem === "DONEM_ICI" && v.ek.dersDurumu === "DERSLERI_BITTI",
      })
    : null;
  const bulgular: Bulgu[] = [...(plan?.bulgular ?? [])];
  const hata = (kural: string, metin: string) => bulgular.push({ tur: "hata", metin, kural });

  if (v.baslangic && v.baslangic <= g.bugun) hata("onay_tarihi", "Staj başlangıcı geçmiş ya da bugün. Daha ileri bir tarih seç.");
  if (plan?.bitis && v.baslangic)
    for (const d of g.digerStajlar)
      if (d.baslangic <= plan.bitis && d.bitis >= v.baslangic)
        hata("onceki_staj", `Tarihler ${d.ad} ile çakışıyor (${uzunTarih(d.baslangic)} - ${uzunTarih(d.bitis)}).`);
  if (v.firma.calisanSayisi === 0) hata("calisan", "Çalışan sayısı sıfırdan büyük olmalı.");
  if (v.firma.muhendisSayisi === 0) hata("muhendis", "Sorumlu mühendisi olmayan firmada staj yapılamaz.");
  if (v.devletKatkisi && v.firma.kamuKurumu) hata("ucret", "Kamu kurumları işsizlik fonu katkısından yararlanamaz. Bu seçeneği kaldır.");
  return { plan, bulgular };
}

/** Her şey hazır olsa da başvuru dönemi açılmadan gönderilemez; taslak önceden hazırlanabilir. */
export function donemEngeli(v: Pick<BasvuruVerisi, "donem" | "baslangic">, k: StajKurallari, basvuruGunu: Gun): string | null {
  if (v.donem !== "YAZ" || !v.baslangic) return null;
  const acilis = `${v.baslangic.slice(0, 4)}-${k.yazBaslangic}`;
  return basvuruGunu < acilis ? `Yaz stajı başvuruları ${uzunTarih(acilis)} günü açılıyor. Taslağın burada bekler; o gün gönderebilirsin.` : null;
}

/** Pazartesi dışında başlayan stajda yazılması gereken sebep eksik mi? */
export const gerekceEksik = (v: BasvuruVerisi, k: StajKurallari) => gerekceIster(v, k) && (v.ek.gerekce ?? "").length < 10;

export type YuklenenTur = "EK1" | "EK1A" | "EK2";

/** Başvurunun gönderilebilmesi için imzalı taraması gereken belgeler. EK-3 imzasızdır, sistem üretir. */
export const gerekenBelgeler = (v: Pick<BasvuruVerisi, "donem" | "devletKatkisi">): YuklenenTur[] => [
  v.donem === "YAZ" ? "EK1" : "EK1A",
  ...(v.devletKatkisi ? (["EK2"] as const) : []),
];

export type EkBelgeTuru = "DERS_PROGRAMI" | "TRANSKRIPT";
/** Dönem içi stajda ders durumuna göre istenen, imza gerektirmeyen PDF belgeler */
export const ekBelgeler = (v: { donem: Donem; dersDurumu: string | null }): EkBelgeTuru[] =>
  v.donem === "YAZ" || !v.dersDurumu ? [] : v.dersDurumu === "DEVAM_EDIYOR" ? ["DERS_PROGRAMI", "TRANSKRIPT"] : ["TRANSKRIPT"];

/** Komisyonun "Düzeltme İste" derken seçebildiği bölümler */
export const KAPSAMLAR = {
  bilgi: "Öğrenci bilgileri", isyeri: "İşyeri ve ücret", yetkili: "Yetkili", tarih: "Staj tarihleri", form: "İmzalı form", dersbelge: "Ders programı ve transkript",
} as const;
export type Kapsam = keyof typeof KAPSAMLAR;
/** Boş kapsam: komisyon sınır koymamış, her bölüm açık. */
export const kapsamda = (kapsam: string[], b: Kapsam) => kapsam.length === 0 || kapsam.includes(b);

export const BELGE_ADI: Record<string, string> = {
  EK1: "Yaz stajı kabul formu (EK-1)", EK1A: "Dönem içi staj kabul formu (EK-1A)", EK2: "İşsizlik fonu katkısı bilgi formu (EK-2)",
  EK3: "Staj ve ücret listesi (EK-3)", ONAYLI_KABUL: "Onaylı kabul formu", STAJ_DEFTERI: "Staj defteri", SICIL_FISI: "Staj sicil fişi",
  DEKONT: "Ücret dekontu", DERS_PROGRAMI: "Ders programı", TRANSKRIPT: "Transkript", DIGER: "Diğer belge",
};
