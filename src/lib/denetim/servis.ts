import "server-only";
import { z } from "zod";
import type { BasvuruVerisi } from "../basvuru";
import { yabanciKimlik } from "../bicim";
import { gunden } from "../tarih";
import { dilModeliVar, modeleSor } from "./dil-modeli";
import { alanKurali, type Sonuc, type Sonuclar } from "./kurallar";

const yanitSemasi = z.object({
  kurallar: z.record(z.string(), z.object({ durum: z.enum(["GECTI", "KALDI", "UYARI", "ATLANDI"]), mesaj: z.string().max(500).nullable(), guven: z.number().nullable() })),
});

const tarih = (g: string | null) => (g ?? "").split("-").reverse().join(".");

/** Taranmış belgeyi iç ağdaki Python servisine okutur. */
export async function belgeyiOku(g: { tur: string; veri: Uint8Array<ArrayBuffer>; mime: string; yuklendi: Date; revizyon: string | null; basvuru: BasvuruVerisi; bitis: string }): Promise<Sonuclar> {
  const { ogrenci: o, firma: f, yetkili: y } = g.basvuru;
  const form = new FormData();
  form.set("dosya", new Blob([g.veri], { type: g.mime }), "belge");
  form.set(
    "beklenen",
    JSON.stringify({
      tur: g.tur, revizyon: g.revizyon, tc: o.tc, ad_soyad: `${o.ad} ${o.soyad}`, ogrenci_no: o.ogrenciNo, dogum_tarihi: tarih(o.dogumTarihi),
      baslangic: tarih(g.basvuru.baslangic), bitis: tarih(g.bitis),
      uyruk: yabanciKimlik(o.tc) && g.tur !== "EK2" ? o.uyruk : null, yukleme: gunden(new Date(g.yuklendi.getTime() + 3 * 3_600_000)),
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
  return yanitSemasi.parse(await yanit.json()).kurallar;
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
