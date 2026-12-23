import "server-only";
import { z } from "zod";
import type { BasvuruVerisi } from "../basvuru";
import { yabanciKimlik } from "../bicim";
import { gunden } from "../tarih";
import { dilModeliVar, modeleSor } from "./dil-modeli";
import { gorselModelAyarli, type ModelYaniti } from "./gorsel-model";
import { alanKurali, belgeSonuclariniEkle, type Sonuc, type Sonuclar } from "./kurallar";
import { altKarari, modelsizKarar, ustKarari } from "./model-karari";

const sonuclar = z.record(z.string(), z.object({ durum: z.enum(["GECTI", "KALDI", "UYARI", "ATLANDI"]), mesaj: z.string().max(500).nullable(), guven: z.number().nullable() }));
const yanitSemasi = z.object({
  kurallar: sonuclar,
  model: z.object({ ust: z.string().nullable(), alt: z.string().nullable(), varlik: sonuclar, islaklik: sonuclar, tarihler: z.array(z.string()) }).nullish(),
});

const tarih = (g: string | null) => (g ?? "").split("-").reverse().join(".");

export type Okuma = z.infer<typeof yanitSemasi>;

/** Taranmış belgeyi iç ağdaki Python servisine okutur; görsel modele gösterilecek kesitler de yanıttadır. */
export async function belgeyiOku(g: { tur: string; veri: Uint8Array<ArrayBuffer>; mime: string; yuklendi: Date; revizyon: string | null; basvuru: BasvuruVerisi; bitis: string }): Promise<Okuma> {
  const { ogrenci: o, firma: f, yetkili: y } = g.basvuru;
  const yukleme = yuklemeGunu(g.yuklendi);
  const form = new FormData();
  form.set("dosya", new Blob([g.veri], { type: g.mime }), "belge");
  form.set(
    "beklenen",
    JSON.stringify({
      tur: g.tur, revizyon: g.revizyon, tc: o.tc, ad_soyad: `${o.ad} ${o.soyad}`, ogrenci_no: o.ogrenciNo, dogum_tarihi: tarih(o.dogumTarihi),
      baslangic: tarih(g.basvuru.baslangic), bitis: tarih(g.bitis),
      uyruk: yabanciKimlik(o.tc) && g.tur !== "EK2" ? o.uyruk : null, yukleme,
      alanlar: {
        firma_adi: f.ad ?? "", firma_telefon: f.telefon ?? "",
        ...(g.tur !== "EK2" && { faaliyet: f.faaliyetAlani ?? "", firma_eposta: f.eposta ?? "", yetkili_ad: y.adSoyad ?? "", yetkili_unvan: y.unvan ?? "", yetkili_eposta: y.eposta ?? "", yetkili_telefon: y.telefon ?? "" }),
      },
    }),
  );
  const yanit = await fetch(`${process.env.DENETIM_ADRESI ?? "http://localhost:8000"}/denetle`, {
    method: "POST", body: form, headers: { "X-Servis-Anahtari": process.env.SERVIS_ANAHTARI ?? "" }, signal: AbortSignal.timeout(180_000),
  });
  if (!yanit.ok) throw new Error(`Denetim servisi ${yanit.status} döndü`);
  return yanitSemasi.parse(await yanit.json());
}

const yuklemeGunu = (d: Date) => gunden(new Date(d.getTime() + 3 * 3_600_000));

/** Ölçümlerle görsel modelin yanıtını birleştirir. `yanit` null ise model bakamamıştır; ilgili maddeler komisyona bırakılır. */
export function belgeKurallari({ kurallar, model }: Okuma, yanit: ModelYaniti | null, v: BasvuruVerisi, tur: string, yuklendi: Date): Sonuclar {
  if (!model || !gorselModelAyarli()) return kurallar;
  if (!yanit) return { ...kurallar, ...modelsizKarar(kurallar) };
  const alt = yanit.alt ? altKarari(yanit.alt, model, yuklemeGunu(yuklendi), kurallar) : modelsizKarar(kurallar);
  return belgeSonuclariniEkle({ ...kurallar, ...alt }, tur, yanit.ust ? ustKarari(yanit.ust, v, tur) : {});
}

/**
 * Firmanın alanını isteğe bağlı dil modeline sorar (OpenAI uyumlu uç; örneğin yerel Ollama).
 * KVKK: yalnızca faaliyet alanı gönderilir; kişi ya da firma adı gitmez.
 */
export async function firmaAlani(faaliyet: string | null): Promise<Sonuc> {
  if (!dilModeliVar() || !faaliyet) return alanKurali(faaliyet);
  try {
    const k = z.object({ uygun: z.boolean(), gerekce: z.string() }).parse(await modeleSor("firma_uygunlugu", `Faaliyet alanı: ${JSON.stringify(faaliyet)}`));
    return k.uygun ? { durum: "GECTI", mesaj: null, guven: 0.8 } : { durum: "UYARI", mesaj: `Yapay zekâ değerlendirmesi: ${k.gerekce.slice(0, 200)}`, guven: 0.7 };
  } catch (e) {
    console.error("Dil modeli kullanılamadı, anahtar sözcüklere dönüldü:", e instanceof Error ? e.message : e);
    return alanKurali(faaliyet);
  }
}
