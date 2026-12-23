import { eksikAlanlar, type BasvuruVerisi } from "../basvuru";
import { adSoyadGecerli, cepGecerli, dahiliGecerli, epostaGecerli, ogrenciNoGecerli, telefonGecerli, yabanciKimlik, yetkiliAdiGecerli } from "../bicim";
import type { Bulgu } from "../isgunu";
import { tcGecerli } from "../kimlik";

export type Durum = "GECTI" | "KALDI" | "UYARI" | "ATLANDI";
export type Sonuc = { durum: Durum; mesaj: string | null; guven: number | null };
export type Sonuclar = Record<string, Sonuc>;

const AGIRLIK: Record<Durum, number> = { ATLANDI: 0, GECTI: 1, UYARI: 2, KALDI: 3 };
const gecti: Sonuc = { durum: "GECTI", mesaj: null, guven: 1 };

/** İki sonucun ağır olanı geçerlidir; ikisi de sorunluysa mesajlar birleşir. */
export function agirOlan(a: Sonuc | undefined, b: Sonuc): Sonuc {
  if (!a) return b;
  const [ust, alt] = AGIRLIK[b.durum] > AGIRLIK[a.durum] ? [b, a] : [a, b];
  const mesajlar = ust.durum === alt.durum ? [a.mesaj, b.mesaj] : [ust.mesaj];
  return { ...ust, mesaj: mesajlar.filter(Boolean).join(" ") || null };
}

const KOD_KURALLARI = [
  "ogrenci_no", "ad_soyad", "tc", "iletisim", "firma_adi", "faaliyet", "firma_telefon", "firma_eposta", "calisan", "muhendis", "yurtdisi", "staj_tarihleri", "cumartesi", "ucret",
  "yetkili_ad", "yetkili_unvan", "yetkili_eposta", "yetkili_telefon", "onay_tarihi", "tarih_uygunlugu", "basvuru_donemi", "baslangic_gunu", "onceki_staj", "yurtdisi_sgk",
];

/** Belgeye bakmadan, başvuru bilgilerinden denetlenen kurallar */
export function bilgiKurallari(v: BasvuruVerisi, bulgular: Bulgu[], buYil: number): Sonuclar {
  const s: Sonuclar = Object.fromEntries(KOD_KURALLARI.map((k) => [k, gecti]));
  const sorun = (kural: string, mesaj: string, durum: Durum = "KALDI") => { s[kural] = agirOlan(s[kural], { durum, mesaj, guven: 1 }); };
  for (const b of bulgular) if (b.kural && b.tur !== "bilgi") sorun(b.kural, b.metin, b.tur === "hata" ? "KALDI" : "UYARI");

  const { ogrenci: o, firma: f, yetkili: y } = v;
  const eksik = new Set(eksikAlanlar(v));
  for (const [kural, alan] of [
    ["iletisim", "Telefonun"], ["firma_adi", "Firma adı"], ["faaliyet", "Firmanın faaliyet alanı"], ["firma_telefon", "Firma telefonu"], ["firma_eposta", "Firma e-postası"],
    ["calisan", "Çalışan sayısı"], ["muhendis", "Mühendis sayısı"], ["muhendis", "Mühendislerin alanı"], ["staj_tarihleri", "Başlangıç tarihi"],
    ["yetkili_ad", "Yetkilinin adı soyadı"], ["yetkili_unvan", "Yetkilinin görevi"], ["yetkili_eposta", "Yetkilinin e-postası"], ["yetkili_telefon", "Yetkilinin telefonu"],
  ]) if (eksik.has(alan)) sorun(kural, `Eksik: ${alan}.`);

  // Kişinin kendisinin değiştiremediği kayıtlar
  if (!ogrenciNoGecerli(o.ogrenciNo, buYil)) sorun("ogrenci_no", "Kayıtlı öğrenci numarası bölümün numara düzenine uymuyor. Komisyona yaz.");
  if (!adSoyadGecerli(`${o.ad} ${o.soyad}`)) sorun("ad_soyad", "Kayıtlı ad soyad yalnızca harflerden oluşmalı. Komisyona yaz.");
  if (!tcGecerli(o.tc)) sorun("tc", "Kayıtlı TC kimlik numarası geçersiz. Komisyona yaz.");
  else if (yabanciKimlik(o.tc) && !o.uyruk) sorun("tc", "Numara 99 ile başlıyor ama uyruk kayıtlı değil. Komisyona yaz.");

  if (o.telefon && !cepGecerli(o.telefon)) sorun("iletisim", "Telefonun bir cep telefonu olmalı; 5 ile başlayan 10 hane.");
  if (!epostaGecerli(o.eposta)) sorun("iletisim", "E-posta adresin geçerli biçimde değil.");
  if (f.telefon && !telefonGecerli(f.telefon)) sorun("firma_telefon", "Firma telefonu geçerli biçimde değil. Kısa ya da dahili numara yazılmaz.");
  if (f.eposta && !epostaGecerli(f.eposta)) sorun("firma_eposta", "Firma e-postası geçerli biçimde değil.");
  if (y.adSoyad && !yetkiliAdiGecerli(y.adSoyad)) sorun("yetkili_ad", "Yetkilinin adı ve soyadı yalnızca harflerden oluşmalı.");
  if (y.eposta && !epostaGecerli(y.eposta)) sorun("yetkili_eposta", "Yetkilinin e-postası geçerli biçimde değil.");
  if (y.telefon && !telefonGecerli(y.telefon) && !(f.telefon && dahiliGecerli(y.telefon))) sorun("yetkili_telefon", "Yetkilinin telefonu geçerli biçimde değil.");
  if (v.yurtdisi) sorun("yurtdisi_sgk", "Yurt dışı stajı: SGK girişini öğrenci kendisi yaptırır.", "UYARI");
  return s;
}

// Metin önce küçük harfe çevrilir ve ı/i birleştirilir; "BİLİŞİM" ile "INTERNET" de yakalansın.
const BILISIM = /yazilim|bilişim|bilgi (işlem|teknoloji)|bilgisayar|web|mobil|internet|donanim|gömülü|elektronik|siber|veri|yapay zek|otomasyon|oyun|software|hardware|network|\bağ (sistem|yönetim|güvenli)|bulut|robot/;
const kucult = (s: string) => s.toLocaleLowerCase("tr").replace(/ı/g, "i");

/** Yapay zekâ kapalıyken firmanın alanına anahtar sözcüklerle bakılır. */
export const alanKurali = (faaliyet: string | null): Sonuc =>
  faaliyet && BILISIM.test(kucult(faaliyet))
    ? { durum: "GECTI", mesaj: null, guven: 0.7 }
    : { durum: "UYARI", mesaj: "Faaliyet alanının yazılım ya da donanımla ilgisi anlaşılamadı.", guven: 0.5 };

/** Okuma servisinin sonuçlarını ekler. EK-2'nin iletilerinde hangi belge olduğu yazılır. */
export function belgeSonuclariniEkle(s: Sonuclar, tur: string, gelen: Sonuclar): Sonuclar {
  const yeni = { ...s };
  for (const [kural, x] of Object.entries(gelen)) {
    yeni[kural] = agirOlan(yeni[kural], { ...x, mesaj: x.mesaj && tur === "EK2" ? `EK-2: ${x.mesaj}` : x.mesaj });
  }
  return yeni;
}

export type KuralTanimi = { no: number; kod: string; engelleyici: boolean; aktif: boolean };

/** Her kurala bir sonuç verir ve belgenin geri dönüp dönmeyeceğine karar verir. */
export function karar(tanimlar: KuralTanimi[], s: Sonuclar) {
  const satirlar = tanimlar.map((t) => {
    const x: Sonuc = !t.aktif
      ? { durum: "ATLANDI", mesaj: "Kural kapalı.", guven: null }
      : (s[t.kod] ?? { durum: "ATLANDI", mesaj: "Belge okunamadığı için bakılamadı.", guven: null });
    // Engelleyici olmayan kural belgeyi geri çevirmez, yalnızca komisyonu uyarır.
    return { kuralNo: t.no, ...x, durum: x.durum === "KALDI" && !t.engelleyici ? ("UYARI" as const) : x.durum };
  });
  return { satirlar, geriDonsun: satirlar.some((x) => x.durum === "KALDI") };
}
