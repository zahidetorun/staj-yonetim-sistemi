export const DURUMLAR = {
  TASLAK: { ad: "Taslak", renk: "notr" },
  DENETIMDE: { ad: "Belge denetiminde", renk: "bekler" },
  DUZELTME_GEREKLI: { ad: "Düzeltme gerekli", renk: "sorun" },
  KOMISYONDA: { ad: "Komisyon incelemesinde", renk: "bekler" },
  ONAYLANDI: { ad: "Komisyon onayladı", renk: "tamam" },
  BUROYA_ILETILDI: { ad: "Staj bürosuna iletildi", renk: "bekler" },
  SGK_TAMAM: { ad: "SGK girişi yapıldı", renk: "tamam" },
  STAJDA: { ad: "Staj sürüyor", renk: "tamam" },
  TESLIM_BEKLENIYOR: { ad: "Defter ve sicil fişi bekleniyor", renk: "bekler" },
  DEGERLENDIRMEDE: { ad: "Değerlendirmede", renk: "bekler" },
  KABUL: { ad: "Staj kabul edildi", renk: "tamam" },
  RED: { ad: "Reddedildi", renk: "sorun" },
  IPTAL: { ad: "İptal edildi", renk: "notr" },
} as const;
export type Durum = keyof typeof DURUMLAR;

export const TUR_ADI = { STAJ_I: "Staj-I", STAJ_II: "Staj-II" } as const;
export const DONEM_ADI = { YAZ: "Yaz stajı", DONEM_ICI: "Dönem içi staj" } as const;

/** Komisyon onayından sonra gelen durumlar */
export const ONAY_SONRASI = ["ONAYLANDI", "BUROYA_ILETILDI", "SGK_TAMAM", "STAJDA", "TESLIM_BEKLENIYOR", "DEGERLENDIRMEDE", "KABUL"] as const;
export const onaySonrasi = (d: Durum) => (ONAY_SONRASI as readonly string[]).includes(d);

export const TALEP_ADI = { IPTAL: "Staj iptali", TARIH: "Tarih değişikliği" } as const;
export const NEDEN_ADI = { ISYERI: "İşyerinden kaynaklanan sebep", SAGLIK: "Sağlık", DIGER: "Başka geçerli sebep" } as const;
export const TALEP_DURUMU = { BEKLIYOR: "Komisyonun kararı bekleniyor", KABUL: "Kabul edildi", RED: "Reddedildi" } as const;
/** Onaydan sonra staj bitene kadar iptal, staj başlayana kadar tarih değişikliği istenebilir. */
export const talepEdilebilir = (tur: keyof typeof TALEP_ADI, d: Durum) =>
  (["ONAYLANDI", "BUROYA_ILETILDI", "SGK_TAMAM", ...(tur === "IPTAL" ? ["STAJDA"] : [])] as string[]).includes(d);

/** Süre esnetmenin erişim kaydındaki adları; başkanlık sayfası bunlara göre süzer. */
export const ESNETME_ISLEMLERI = ["Başvuru süresi esnetildi", "Süre esnetmesi geri alındı"] as const;
