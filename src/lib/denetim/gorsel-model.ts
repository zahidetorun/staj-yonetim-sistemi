import "server-only";
import { z } from "zod";
import { modeleSor } from "./dil-modeli";
import type { AltYanit, UstYanit } from "./model-karari";

/** Belge görüntüsü yalnızca bu bilgisayardaki ya da kurum ağındaki modele gönderilir (KVKK). */
export function yerelAdres(adres: string): boolean {
  const ad = URL.parse(adres)?.hostname ?? "";
  return /^(localhost|host\.docker\.internal|\[::1\]|[a-z0-9-]+|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(ad);
}

export const gorselModelAyarli = () => !!process.env.GORSEL_ADRESI && process.env.GORSEL_ADRESI !== "kapali" && !!process.env.GORSEL_MODELI;

function baglanti() {
  const adres = process.env.GORSEL_ADRESI!;
  if (!yerelAdres(adres)) throw new Error("GORSEL_ADRESI yerel bir adres olmalı; belge görüntüleri kurum dışına gönderilmez");
  return { adres, model: process.env.GORSEL_MODELI! };
}

const y = z.string().max(500);
const altSemasi: z.ZodType<AltYanit> = z.object({
  ust_gorulen: y, kase_var: z.boolean(), firma_imza_var: z.boolean(), ust_yapistirilmis: z.boolean(),
  alt_gorulen: y, ogrenci_imza_var: z.boolean(), alt_yapistirilmis: z.boolean(), tarih: y,
});
const ustSemasi: z.ZodType<UstYanit> = z.object({
  baslik: y, kose: y, dokuman_no: y, ilk_yayin: y, revizyon_tarihi: y, revizyon_no: y, sayfa_no: y, calisan: y, muhendis: y, yurtdisi: y, cumartesi: y, ucret: y,
});

export type ModelYaniti = { ust: UstYanit | null; alt: AltYanit | null };
export const modelYanitiSemasi: z.ZodType<ModelYaniti> = z.object({ ust: ustSemasi.nullable(), alt: altSemasi.nullable() });

// Ekran kartı olmayan bilgisayarda bir görüntü bir dakikadan uzun sürebilir.
const SURE = 240_000;

/** İki kesiti sırayla modele sorar. Model yanıt vermezse hata fırlatır. */
export async function gorselModeleSor(g: { ust: string | null; alt: string | null }): Promise<ModelYaniti> {
  const b = baglanti();
  const sor = async <T>(kod: string, gorsel: string | null, sema: z.ZodType<T>) =>
    gorsel ? sema.parse(await modeleSor(kod, "Görüntüyü incele ve JSON olarak yanıtla.", SURE, { ...b, gorsel, sema: z.toJSONSchema(sema) })) : null;
  return { alt: await sor("belge_alt", g.alt, altSemasi), ust: await sor("belge_ust", g.ust, ustSemasi) };
}

export type ModelDurumu = { durum: "hazir" | "model_yok" | "kapali" | "ayarsiz" | "disarida"; model: string };

/** Yönetici sayfası için: model programı çalışıyor mu, istenen model indirilmiş mi? */
export async function gorselModelDurumu(): Promise<ModelDurumu> {
  const model = process.env.GORSEL_MODELI ?? "";
  if (!gorselModelAyarli()) return { durum: "ayarsiz", model };
  if (!yerelAdres(process.env.GORSEL_ADRESI!)) return { durum: "disarida", model };
  try {
    const r = await fetch(`${process.env.GORSEL_ADRESI}/models`, { signal: AbortSignal.timeout(2500), cache: "no-store" });
    const liste = z.object({ data: z.array(z.object({ id: z.string() })).nullable() }).parse(await r.json()).data ?? [];
    return { durum: liste.some((x) => x.id === model || x.id === `${model}:latest`) ? "hazir" : "model_yok", model };
  } catch {
    return { durum: "kapali", model };
  }
}
