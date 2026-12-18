import { describe, expect, it } from "vitest";
import { kuralVerileri } from "../../../prisma/veriler";
import type { BasvuruVerisi } from "../basvuru";
import { alanKurali, belgeSonuclariniEkle, bilgiKurallari, karar, type Sonuc } from "./kurallar";

const g: Sonuc = { durum: "GECTI", mesaj: null, guven: 0.9 };
const k = (mesaj: string): Sonuc => ({ durum: "KALDI", mesaj, guven: 0.9 });
const tanimlar = kuralVerileri.map((x, i) => ({ no: i + 1, kod: x.kod, engelleyici: x.engelleyici ?? true, aktif: true }));
const veri: BasvuruVerisi = {
  tur: "STAJ_I", donem: "YAZ", baslangic: "2027-07-05", cumartesiDahil: false, haftaGunleri: [], yurtdisi: false,
  ogrenci: { ad: "A", soyad: "B", ogrenciNo: "1", tc: "10000000146", dogumTarihi: "2004-01-01", telefon: "05000000000", eposta: "a@ornek.test" },
  firma: { ad: "F", faaliyetAlani: "Yazılım", telefon: "1", faks: null, eposta: "f@ornek.test", adres: "X", calisanSayisi: 5, muhendisSayisi: 1, muhendisAlani: "Bilgisayar", kamuKurumu: false, vergiNo: null, vergiDairesi: null, sgkNo: null, bankaAdi: null, iban: null },
  yetkili: { adSoyad: "Y", unvan: "Müdür", eposta: "y@ornek.test", telefon: "1" }, ucretli: false, devletKatkisi: false, ucretTutari: null,
};
// Python servisinin sorunsuz belgede döndürdüğü kodlar
const okunan = Object.fromEntries(["okunaklilik", "form_turu", "sablon", "tc", "ad_soyad", "ogrenci_no", "dogum_tarihi", "belge_tarihi", "bos_alan", "ogrenci_imza", "firma_imza", "firma_kase", "yapistirma"].map((x) => [x, g]));
const temel = () => ({ ...bilgiKurallari(veri, []), firma_bilgisi: alanKurali("Web yazılımı") });

describe("24 noktalı denetim", () => {
  it("sorunsuz başvuruda 24 kuralın hepsi geçer", () => {
    const s = karar(tanimlar, belgeSonuclariniEkle(temel(), "EK1", okunan));
    expect(s.satirlar).toHaveLength(24);
    expect(s.satirlar.filter((x) => x.durum !== "GECTI")).toEqual([]);
    expect(s.geriDonsun).toBe(false);
  });
  it("eksik kaşe belgeyi geri döndürür; EK-2'nin sorunu adıyla yazılır", () => {
    const s = karar(tanimlar, belgeSonuclariniEkle(belgeSonuclariniEkle(temel(), "EK1", okunan), "EK2", { ...okunan, firma_kase: k("Firma kaşesi eksik.") }));
    expect(s.geriDonsun).toBe(true);
    expect(s.satirlar.find((x) => x.durum === "KALDI")?.mesaj).toBe("EK-2: Firma kaşesi eksik.");
  });
  it("iki belgedeki aynı sorun birleşir", () => {
    const s = belgeSonuclariniEkle(belgeSonuclariniEkle(temel(), "EK1", { firma_imza: k("İmza eksik.") }), "EK2", { firma_imza: k("İmza eksik.") });
    expect(s.firma_imza.mesaj).toBe("İmza eksik. EK-2: İmza eksik.");
  });
  it("engelleyici olmayan ya da kapalı kural geri döndürmez", () => {
    const s = { ...belgeSonuclariniEkle(temel(), "EK1", okunan), yapistirma: k("Şüpheli"), firma_kase: k("Yok") };
    const r = karar(tanimlar.map((t) => (t.kod === "firma_kase" ? { ...t, aktif: false } : t)), s);
    expect(r.geriDonsun).toBe(false);
    expect(r.satirlar.find((x) => x.kuralNo === 23)?.durum).toBe("UYARI");
  });
  it("okunmayan belgede bakılamayan kurallar geçmiş sayılmaz", () => {
    const r = karar(tanimlar, belgeSonuclariniEkle(temel(), "EK1", { okunaklilik: k("Okunmuyor") }));
    expect(r.satirlar.find((x) => x.kuralNo === 22)?.durum).toBe("ATLANDI");
  });
  it("tarih bulguları ilgili kurala yazılır", () => {
    const s = bilgiKurallari(veri, [{ tur: "uyari", metin: "Salı", kural: "baslangic_gunu" }, { tur: "bilgi", metin: "x", kural: "takvim" }]);
    expect(s.baslangic_gunu.durum).toBe("UYARI");
    expect(s.takvim.durum).toBe("GECTI");
  });
  it("faaliyet alanı", () => {
    for (const a of ["Web yazılımı", "BİLİŞİM hizmetleri", "Gömülü sistemler", "Ağ güvenliği"]) expect(alanKurali(a).durum, a).toBe("GECTI");
    for (const a of ["Fırıncılık", "Bağ bahçe işleri", null]) expect(alanKurali(a).durum, String(a)).toBe("UYARI");
  });
});
