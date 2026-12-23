import { describe, expect, it } from "vitest";
import { kuralVerileri } from "../../../prisma/veriler";
import type { BasvuruVerisi } from "../basvuru";
import { alanKurali, belgeSonuclariniEkle, bilgiKurallari, karar, type Sonuc } from "./kurallar";

const g: Sonuc = { durum: "GECTI", mesaj: null, guven: 0.9 };
const k = (mesaj: string): Sonuc => ({ durum: "KALDI", mesaj, guven: 0.9 });
const tanimlar = kuralVerileri.map((x) => ({ no: x.no, kod: x.kod, engelleyici: x.engelleyici ?? true, aktif: true }));
const veri: BasvuruVerisi = {
  tur: "STAJ_I", donem: "YAZ", baslangic: "2027-07-05", cumartesiDahil: false, haftaGunleri: [], yurtdisi: false,
  ogrenci: { ad: "Öykü", soyad: "Şen", ogrenciNo: "202313709045", tc: "10000000146", dogumTarihi: "2004-01-01", telefon: "0532 111 11 11", eposta: "a@ornek.test", oncekiStaj: null },
  firma: { ad: "F", faaliyetAlani: "Yazılım", telefon: "0266 111 11 11", faks: null, eposta: "f@ornek.test", adres: "X", calisanSayisi: 5, muhendisSayisi: 1, muhendisAlani: "Bilgisayar", kamuKurumu: false, vergiNo: null, vergiDairesi: null, sgkNo: null, bankaAdi: null, iban: null },
  yetkili: { adSoyad: "Doç. Dr. H. Alper Kaya", unvan: "Müdür", eposta: "y@ornek.test", telefon: "1234" }, ucretli: false, devletKatkisi: false, ucretTutari: null, gunSayisi: 20,
  ek: { sorumluAdSoyad: "S", sorumluUnvan: "Mühendis", gerekce: null, dersDurumu: null, dersGunleri: [] },
};
// Python servisinin sorunsuz belgede döndürdüğü kodlar
const okunan = Object.fromEntries(["okunaklilik", "belge_turu", "form_basligi", "tc", "ad_soyad", "ogrenci_no", "dogum_tarihi", "staj_tarihleri", "firma_adi", "faaliyet", "ogrenci_imza", "firma_imza", "firma_kase", "onay_tarihi"].map((x) => [x, g]));
const temel = () => ({ ...bilgiKurallari(veri, [], 2026), firma_alani: alanKurali("Web yazılımı") });

/** 99 ile başlayan, sağlaması doğru uydurma numara */
const YABANCI = "99000000110";

describe("belge denetimi", () => {
  it("sorunsuz başvuruda hocanın 25 maddesi ve ek kontroller geçer", () => {
    const s = karar(tanimlar, belgeSonuclariniEkle(temel(), "EK1", okunan));
    expect(s.satirlar.map((x) => x.kuralNo)).toEqual([...Array(23).keys(), 25, 26, 101, 102, 103, 104, 105, 106, 107]);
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
    const s = { ...belgeSonuclariniEkle(temel(), "EK1", okunan), firma_alani: k("Şüpheli"), firma_kase: k("Yok") };
    const r = karar(tanimlar.map((t) => (t.kod === "firma_kase" ? { ...t, aktif: false } : t)), s);
    expect(r.geriDonsun).toBe(false);
    expect(r.satirlar.find((x) => x.kuralNo === 103)?.durum).toBe("UYARI");
  });
  it("okunmayan belgede bakılamayan kurallar geçmiş sayılmaz", () => {
    const r = karar(tanimlar, belgeSonuclariniEkle(temel(), "EK1", { okunaklilik: k("Okunmuyor") }));
    expect(r.satirlar.find((x) => x.kuralNo === 19)?.durum).toBe("ATLANDI");
  });
  it("tarih bulguları ilgili kurala yazılır", () => {
    const s = bilgiKurallari(veri, [{ tur: "uyari", metin: "Salı", kural: "baslangic_gunu" }, { tur: "bilgi", metin: "x", kural: "tarih_uygunlugu" }], 2026);
    expect(s.baslangic_gunu.durum).toBe("UYARI");
    expect(s.tarih_uygunlugu.durum).toBe("GECTI");
  });
  it("bilgi maddeleri hatalı kaydı geri çevirir", () => {
    const { ogrenci: o, firma: f, yetkili: y } = veri;
    const kalan = (v: Partial<BasvuruVerisi>) => Object.entries(bilgiKurallari({ ...veri, ...v }, [], 2026)).filter(([, x]) => x.durum === "KALDI").map(([kod]) => kod);
    expect(kalan({ ogrenci: { ...o, ogrenciNo: "202313809045", ad: "A", telefon: "0266 111 11 11" } })).toEqual(["ogrenci_no", "ad_soyad", "iletisim"]);
    expect(kalan({ ogrenci: { ...o, tc: "99000000004" } })).toEqual(["tc"]);
    expect(kalan({ firma: { ...f, telefon: "1234", eposta: "a@b", calisanSayisi: null } })).toEqual(["firma_telefon", "firma_eposta", "calisan"]);
    expect(kalan({ yetkili: { ...y, adSoyad: "Ali 2", unvan: null } })).toEqual(["yetkili_ad", "yetkili_unvan"]);
  });
  it("yabancı öğrencide uyruk yeterlidir; yurt dışı yalnızca uyarır", () => {
    expect(bilgiKurallari({ ...veri, ogrenci: { ...veri.ogrenci, tc: YABANCI, uyruk: "Azerbaycan" } }, [], 2026).tc.durum).toBe("GECTI");
    expect(bilgiKurallari({ ...veri, ogrenci: { ...veri.ogrenci, tc: YABANCI } }, [], 2026).tc.mesaj).toContain("uyruk");
    expect(bilgiKurallari({ ...veri, yurtdisi: true }, [], 2026).yurtdisi_sgk.durum).toBe("UYARI");
  });
  it("faaliyet alanı", () => {
    for (const a of ["Web yazılımı", "BİLİŞİM hizmetleri", "Gömülü sistemler", "Ağ güvenliği"]) expect(alanKurali(a).durum, a).toBe("GECTI");
    for (const a of ["Fırıncılık", "Bağ bahçe işleri", null]) expect(alanKurali(a).durum, String(a)).toBe("UYARI");
  });
});
