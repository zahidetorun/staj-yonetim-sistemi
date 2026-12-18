import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { BelgeTuru, Prisma } from "@/generated/prisma/client";
import { hataYaniti } from "./api";
import { buyukDosya, dosyaAdiTemizle, dosyayiTani, EN_BUYUK_DOSYA } from "./dosya";
import { dosyaSifrele } from "./sifreleme";

export type Yuklenen = { veri: Uint8Array; ad: string; mime: string; tur: FormDataEntryValue | null; form: FormData };

/** Yükleme isteğini denetler; sorun varsa hazır hata yanıtı döner. */
export async function yuklemeyiOku(istek: Request, sinir = EN_BUYUK_DOSYA): Promise<Yuklenen | Response> {
  // Başka sitelerden gönderilen formları reddet (SameSite çerezine ek önlem).
  const kaynak = istek.headers.get("sec-fetch-site");
  if (kaynak && kaynak !== "same-origin") return hataYaniti("İstek reddedildi.", 403);
  // Gövde belleğe alınmadan önce boyutu denetle.
  const boyut = Number(istek.headers.get("content-length"));
  if (!boyut) return hataYaniti("Dosya boyutu okunamadı.", 411);
  if (boyut > sinir + 100_000) return hataYaniti(buyukDosya(sinir), 413);
  const form = await istek.formData().catch(() => null);
  const dosya = form?.get("dosya");
  if (!form || !(dosya instanceof File)) return hataYaniti("Bir dosya seç.", 400);
  const veri = new Uint8Array(await dosya.arrayBuffer());
  const tani = dosyayiTani(veri, sinir);
  if ("hata" in tani) return hataYaniti(tani.hata, 400);
  return { veri, ad: dosyaAdiTemizle(dosya.name, tani.uzanti), mime: tani.mime, tur: form.get("tur"), form };
}

/** Şifreleyip yeni sürüm olarak kaydeder; aynı türün eski sürümleri geçersiz olur. */
export async function belgeKaydet(tx: Prisma.TransactionClient, g: { basvuruId: string; tur: BelgeTuru; yukleyenId: string; dosya: Yuklenen }) {
  const { _max } = await tx.belge.aggregate({ where: { basvuruId: g.basvuruId, tur: g.tur }, _max: { surum: true } });
  const id = randomUUID();
  await tx.belge.updateMany({ where: { basvuruId: g.basvuruId, tur: g.tur }, data: { gecerli: false } });
  await tx.belge.create({
    data: {
      id, basvuruId: g.basvuruId, tur: g.tur, surum: (_max.surum ?? 0) + 1, dosyaAdi: g.dosya.ad, mimeTuru: g.dosya.mime, boyut: g.dosya.veri.length,
      sha256: createHash("sha256").update(g.dosya.veri).digest("hex"), yukleyenId: g.yukleyenId,
      icerik: { create: { veriSifreli: dosyaSifrele(g.dosya.veri, id) } },
    },
  });
  return id;
}
