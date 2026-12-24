import { describe, expect, it } from "vitest";
import { takvimVerileri } from "../../prisma/veriler";
import { buroSonGunu, gerekceIster, onerilenYazBaslangici, sayilmayanGunler, stajPlanla, type PlanGirdisi, type StajKurallari } from "./isgunu";

const kurallar: StajKurallari = {
  isgunu: 20, oncedenGun: 10, yazBaslangic: "06-01", yazSon: "07-15", yazEkGun: 1, donemIciSonGun: 10,
  haftalikEnAz: 3, pazartesiBaslar: true, yarimGunSayilir: false,
};
const takvim = takvimVerileri.map(([ad, tur, baslangic, bitis]) => ({ ad, tur, baslangic, bitis: bitis ?? baslangic }));
const plan = (d: Partial<PlanGirdisi>) =>
  stajPlanla({ baslangic: "2027-07-05", donem: "YAZ", cumartesi: false, haftaGunleri: [], takvim, kurallar, bugun: "2026-12-17", ...d });
const metinler = (p: ReturnType<typeof plan>, tur: string) => p.bulgular.filter((b) => b.tur === tur).map((b) => b.metin).join("\n");

describe("yaz stajı", () => {
  it("15 Temmuz tatilini atlar ve 20 işgününü 2 Ağustos'ta bitirir", () => {
    const p = plan({});
    expect(p.bitis).toBe("2027-08-02");
    expect(p.gunler.filter((g) => g.durum === "staj")).toHaveLength(20);
    expect(p.gunler.find((g) => g.tarih === "2027-07-15")?.durum).toBe("tatil");
    expect(metinler(p, "hata")).toBe("");
  });
  it("cumartesi çalışılıyorsa daha erken biter", () => expect(plan({ cumartesi: true }).bitis).toBe("2027-07-28"));
  it("son başvuru 10 gün öncesidir", () => expect(plan({}).sonBasvuru).toBe("2027-06-25"));
  it("geç kalan başvurabilir, ama stajının geçersiz sayılabileceğini görür", () => {
    const p = plan({ bugun: "2027-06-28" });
    expect(metinler(p, "hata")).toBe("");
    expect(metinler(p, "uyari")).toContain("geçersiz sayılabilir");
    expect(metinler(plan({ bugun: "2027-06-25" }), "uyari")).toBe("");
  });
  it("yaz başvurusu 16 Temmuz'da açık, 17 Temmuz'da kapalıdır; öğrenciye 15 Temmuz söylenir", () => {
    const g = { baslangic: "2027-08-16" };
    expect(metinler(plan({ ...g, bugun: "2027-07-16" }), "hata")).toBe("");
    expect(metinler(plan({ ...g, bugun: "2027-07-17" }), "hata")).toContain("15 Temmuz 2027");
  });
  it("esnetilen başvuru kapanıştan sonra gönderilebilir, uyarıdan esnetildiği anlaşılmaz", () => {
    const p = plan({ baslangic: "2027-08-16", bugun: "2027-07-20", sureEsnek: true });
    expect(metinler(p, "hata")).toBe("");
    expect(metinler(p, "uyari")).toContain("geçersiz sayılabilir");
  });
  it("Kurban Bayramı'na denk gelen stajda bayram ve arife sayılmaz, nedenleri listelenir", () => {
    // 2027: arife 15 Mayıs cumartesi, bayram 16-19 Mayıs
    const p = plan({ donem: "DONEM_ICI", haftaGunleri: [1, 2, 3, 4, 5, 6], baslangic: "2027-05-03", bugun: "2027-04-01" });
    expect(p.gunler.filter((g) => g.durum === "tatil").map((g) => g.tarih)).toEqual(["2027-05-15", "2027-05-16", "2027-05-17", "2027-05-18", "2027-05-19"]);
    expect(p.gunler.filter((g) => g.durum === "staj")).toHaveLength(20);
    expect(p.bitis).toBe("2027-05-29");
    expect(sayilmayanGunler(p, "DONEM_ICI").map((s) => s.ad).join()).toMatch(/Kurban/);
  });
  it("gün sayısı girilince bitişi ona göre hesaplar", () => {
    expect(plan({ gunSayisi: 21 }).bitis).toBe("2027-08-03");
    expect(metinler(plan({ gunSayisi: 25 }), "uyari")).toContain("tam 20 işgünüdür; sen 25");
    expect(metinler(plan({ gunSayisi: 20 }), "uyari")).toBe("");
    expect(metinler(plan({ gunSayisi: 15 }), "uyari")).toContain("15 gün yazdın");
  });
  it("geç başlayan stajda son başvuru 15 Temmuz'u geçmez", () =>
    expect(plan({ baslangic: "2027-08-16" }).sonBasvuru).toBe("2027-07-15"));
  it("başvuru açılmadan yetişmeyen tarihi reddeder", () =>
    expect(metinler(plan({ baslangic: "2027-06-07" }), "hata")).toContain("11 Haziran 2027"));
  it("ders dönemine taşan yaz stajını reddeder", () =>
    expect(metinler(plan({ baslangic: "2027-05-24" }), "hata")).toContain("Bahar dönemi"));
  it("bahar bütünlemesi bitmeden başlayan stajı reddeder", () => {
    expect(metinler(plan({ baslangic: "2027-06-21" }), "hata")).toContain("3 Temmuz 2027");
    expect(metinler(plan({ baslangic: "2027-07-02" }), "hata")).toContain("bütünleme");
    expect(metinler(plan({ baslangic: "2027-07-05" }), "hata")).toBe("");
  });
  it("pazartesi dışında uyarır, hafta sonunda reddeder", () => {
    expect(metinler(plan({ baslangic: "2027-07-06" }), "uyari")).toContain("salı");
    expect(metinler(plan({ baslangic: "2027-07-10" }), "hata")).toContain("çalışılan bir gün değil");
  });
  it("takvimi girilmemiş yıl için uyarır", () =>
    expect(metinler(plan({ baslangic: "2028-07-03" }), "uyari")).toContain("takvim"));
  it("önerilen başlangıç uyarısızdır", () =>
    expect(onerilenYazBaslangici({ cumartesi: false, haftaGunleri: [], takvim, kurallar, bugun: "2026-12-17" })).toBe("2027-07-05"));
});

describe("dönem içi staj", () => {
  const ic = (d: Partial<PlanGirdisi>) => plan({ donem: "DONEM_ICI", baslangic: "2027-02-08", haftaGunleri: [1, 2, 3], ...d });
  it("yalnızca seçilen günleri sayar, arifeyi ve bayramı saymaz", () => {
    const p = ic({});
    const d = (t: string) => p.gunler.find((g) => g.tarih === t)?.durum;
    expect(d("2027-03-08")).toBe("tatil");
    expect(d("2027-03-09")).toBe("tatil");
    expect(d("2027-02-11")).toBe("bos");
    expect(p.bitis).toBe("2027-03-30");
  });
  it("arife ayarı açılınca arife sayılır", () =>
    expect(ic({ kurallar: { ...kurallar, yarimGunSayilir: true } }).gunler.find((g) => g.tarih === "2027-03-08")?.durum).toBe("staj"));
  it("üç günden az seçimi reddeder", () => expect(metinler(ic({ haftaGunleri: [1, 2] }), "hata")).toContain("en az 3 gün"));
  it("gün seçilmezse çökmez", () => expect(ic({ haftaGunleri: [] }).bitis).toBeNull());
  it("son başvuruyu ayın 10'una çeker ve geçmişse söyler", () => {
    const p = ic({});
    expect(p.sonBasvuru).toBe("2027-01-10");
    expect(metinler(ic({ bugun: "2027-01-11" }), "uyari")).toContain("10 Ocak 2027");
    expect(metinler(ic({ bugun: "2027-01-10" }), "hata")).toBe("");
  });
  it("dersin olduğu günle staj günü çakışırsa söyler, derslerini bitirende söylemez", () => {
    expect(metinler(ic({ dersGunleri: [3, 4] }), "uyari")).toContain("çarşamba.");
    expect(metinler(ic({ dersGunleri: [4, 5] }), "uyari")).not.toContain("dersin");
    expect(metinler(ic({ dersGunleri: [3], dersleriBitti: true }), "uyari")).not.toContain("dersin");
  });
});

it("staj bürosu listeyi stajın başladığı haftadan önceki çarşamba ister", () => {
  expect(buroSonGunu("2027-07-05")).toBe("2027-06-30");
  expect(buroSonGunu("2027-07-08")).toBe("2027-06-30");
});

it("pazartesi başlamayan stajda sebep istenir", () => {
  expect(gerekceIster({ baslangic: "2027-07-06", donem: "YAZ", haftaGunleri: [] }, kurallar)).toBe(true);
  expect(gerekceIster({ baslangic: "2027-07-05", donem: "YAZ", haftaGunleri: [] }, kurallar)).toBe(false);
  expect(gerekceIster({ baslangic: "2027-07-06", donem: "DONEM_ICI", haftaGunleri: [2, 3, 4] }, kurallar)).toBe(false);
});
