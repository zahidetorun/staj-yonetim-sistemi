import { describe, expect, it, vi } from "vitest";
import type { BasvuruVerisi } from "../basvuru";
import type { Sonuc } from "./kurallar";
import { altKarari, modelsizKarar, tarihiAyikla, ustKarari, type AltYanit, type Olcum, type UstYanit } from "./model-karari";

vi.mock("server-only", () => ({}));
vi.mock("./dil-modeli", () => ({ modeleSor: vi.fn() }));
const { yerelAdres } = await import("./gorsel-model");

const g: Sonuc = { durum: "GECTI", mesaj: null, guven: 0.9 };
const k: Sonuc = { durum: "KALDI", mesaj: "Eksik.", guven: 0.9 };
const u: Sonuc = { durum: "UYARI", mesaj: "Belirsiz.", guven: 0.5 };
const alt: AltYanit = { ust_gorulen: "", kase_var: true, firma_imza_var: true, ust_yapistirilmis: false, alt_gorulen: "", ogrenci_imza_var: true, alt_yapistirilmis: false, tarih: "01.06.2027" };
const olcum: Olcum = { varlik: { firma_kase: g, firma_imza: g, ogrenci_imza: g }, islaklik: {}, tarihler: ["2027-06-01"] };
const ust: UstYanit = {
  baslik: "ZORUNLU STAJ KABUL FORMU (Yaz stajı)", kose: "EK-1", dokuman_no: "KDYS.FR.0296", ilk_yayin: "19.03.2025", revizyon_tarihi: "08.07.2026", revizyon_no: "01", sayfa_no: "1/1",
  calisan: "1.250", muhendis: "3 (Bilgisayar)", yurtdisi: "H", cumartesi: "Hayır", ucret: "E",
};
const veri = { yurtdisi: false, cumartesiDahil: false, ucretli: true, firma: { calisanSayisi: 1250, muhendisSayisi: 3 } } as BasvuruVerisi;
const durum = (s: Record<string, Sonuc>) => Object.fromEntries(Object.entries(s).map(([a, x]) => [a, x.durum]));

describe("görsel modelin kararı", () => {
  const bak = (a: Partial<AltYanit>, o: Partial<Olcum> = {}, eski: Record<string, Sonuc> = { onay_tarihi: g }) => altKarari({ ...alt, ...a }, { ...olcum, ...o }, "2027-06-10", eski);

  it("sorunsuz belgede hepsi geçer", () => expect(durum(bak({}))).toEqual({ firma_kase: "GECTI", firma_imza: "GECTI", ogrenci_imza: "GECTI", onay_tarihi: "GECTI" }));
  it("belge yalnızca model ile ölçüm aynı fikirdeyse geri döner", () => {
    const varlik = { ...olcum.varlik, firma_kase: k };
    expect(bak({ kase_var: false }, { varlik }).firma_kase.durum).toBe("KALDI");
    expect(bak({ kase_var: true }, { varlik }).firma_kase.durum).toBe("UYARI");
    expect(bak({ kase_var: false }).firma_kase.durum).toBe("UYARI");
  });
  it("ölçümün kararsız kaldığı imzayı model geçirebilir, ıslaklık belirtisini silemez", () => {
    expect(bak({}, { varlik: { ...olcum.varlik, firma_imza: u } }).firma_imza.durum).toBe("GECTI");
    expect(bak({}, { islaklik: { firma_imza: k } }).firma_imza.durum).toBe("KALDI");
  });
  it("yapıştırma şüphesi uyarır", () => {
    const s = durum(bak({ ust_yapistirilmis: true }));
    expect([s.firma_kase, s.firma_imza, s.ogrenci_imza]).toEqual(["UYARI", "UYARI", "GECTI"]);
  });
  it("onay tarihi", () => {
    const t = (tarih: string, tarihler: string[] = [], eski = u) => bak({ tarih }, { tarihler }, { onay_tarihi: eski }).onay_tarihi.durum;
    expect(t("1 Haziran 2027")).toBe("GECTI");
    expect(t("11.06.2027")).toBe("UYARI"); // yalnızca model okudu
    expect(t("11.06.2027", ["2027-06-11"])).toBe("KALDI");
    expect(t("01.06.2027", ["2027-06-07"])).toBe("UYARI");
    expect(t("5/1/27")).toBe("UYARI");
    expect(t("", [], k)).toBe("KALDI");
    expect(t("01.06.2027", [], k)).toBe("UYARI");
  });
  it("form başlığı ve firma bilgileri", () => {
    expect(ustKarari(ust, veri, "EK1")).toEqual({});
    expect(ustKarari({ ...ust, revizyon_no: "00", revizyon_tarihi: "" }, veri, "EK1")).toEqual({});
    expect(durum(ustKarari({ ...ust, revizyon_tarihi: "", kose: "EK-1A", calisan: "-", muhendis: "18", ucret: "—", cumartesi: "E" }, veri, "EK1"))).toEqual({
      belge_turu: "UYARI", form_basligi: "UYARI", calisan: "UYARI", muhendis: "UYARI", cumartesi: "UYARI", ucret: "UYARI",
    });
  });
  it("model çalışmadıysa imzalar geçmiş sayılmaz", () => expect(durum(modelsizKarar({ firma_kase: g, firma_imza: k }))).toEqual({ firma_kase: "UYARI" }));
  it("tarih", () => {
    expect(["03.08.2026", "3/8/2026", "03-08-2026", "3 Ağustos 2026"].map(tarihiAyikla)).toEqual(Array(4).fill("2026-08-03"));
    expect(["31.02.2026", "13.13.2026", "5/1/27", ""].map(tarihiAyikla)).toEqual(Array(4).fill(null));
  });
  it("belge yalnızca yerel adrese gönderilir", () => {
    for (const a of ["http://localhost:11434/v1", "http://host.docker.internal:11434/v1", "http://192.168.1.5:11434/v1", "http://ollama:11434/v1"]) expect(yerelAdres(a), a).toBe(true);
    for (const a of ["https://api.openai.com/v1", "https://openrouter.ai/api/v1", "http://8.8.8.8/v1", "http://10.0.0.1.example.com/v1", ""]) expect(yerelAdres(a), a).toBe(false);
  });
});
