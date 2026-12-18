import { eksikAlanlar, type BasvuruVerisi } from "../basvuru";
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

/** Belgeye bakmadan, başvuru bilgilerinden denetlenen kurallar */
export function bilgiKurallari(v: BasvuruVerisi, bulgular: Bulgu[]): Sonuclar {
  const s: Sonuclar = Object.fromEntries(
    ["iletisim", "firma_iletisim", "sorumlu_muhendis", "yetkili", "basvuru_donemi", "onceden_basvuru", "baslangic_gunu", "isgunu", "takvim", "onceki_staj", "ucret_yurtdisi"].map((k) => [k, gecti]),
  );
  for (const b of bulgular)
    if (b.kural && b.tur !== "bilgi") s[b.kural] = agirOlan(s[b.kural], { durum: b.tur === "hata" ? "KALDI" : "UYARI", mesaj: b.metin, guven: 1 });

  if (!tcGecerli(v.ogrenci.tc)) s.tc = { durum: "KALDI", mesaj: "Kayıtlı TC kimlik numarası geçersiz. Komisyona yaz.", guven: 1 };
  const eksik = new Set(eksikAlanlar(v));
  const bak = (kural: string, alanlar: string[]) => {
    const yok = alanlar.filter((a) => eksik.has(a));
    if (yok.length) s[kural] = { durum: "KALDI", mesaj: `Eksik: ${yok.join(", ")}.`, guven: 1 };
  };
  bak("iletisim", ["Telefonun"]);
  bak("firma_iletisim", ["Firma telefonu", "Firma e-postası"]);
  bak("sorumlu_muhendis", ["Mühendis sayısı", "Mühendislerin alanı"]);
  bak("yetkili", ["Yetkilinin adı soyadı", "Yetkilinin görevi", "Yetkilinin e-postası", "Yetkilinin telefonu"]);
  if (v.yurtdisi) s.ucret_yurtdisi = agirOlan(s.ucret_yurtdisi, { durum: "UYARI", mesaj: "Yurtdışı stajı: SGK girişini öğrenci kendisi yaptırır.", guven: 1 });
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
  for (const [ham, x] of Object.entries(gelen)) {
    const kural = ham === "belge_tarihi" ? "isgunu" : ham;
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
