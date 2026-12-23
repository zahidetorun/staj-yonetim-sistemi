import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { basvuruOku, veriyeCevir } from "../basvuru-kaydi";
import { db } from "../db";
import { dosyaCoz } from "../sifreleme";
import { gunden } from "../tarih";
import { gorselModelAyarli, gorselModeleSor, modelYanitiSemasi, type ModelYaniti } from "./gorsel-model";
import { onKontrolOzeti } from "./model-karari";
import { belgeyiOku } from "./servis";

const EN_FAZLA_DENEME = 2;
const kuresel = globalThis as unknown as { onKontroller?: Map<string, Promise<void>>; onKontrolSirasi?: Promise<unknown>; onKontrolCalisiyor?: boolean };

/** Aynı belge için tek çalışma yapılır; model bir görüntüyü bitirmeden ötekine geçmez. */
function calistir(belgeId: string): Promise<void> {
  const calisanlar = (kuresel.onKontroller ??= new Map());
  const var_ = calisanlar.get(belgeId);
  if (var_) return var_;
  const is = (kuresel.onKontrolSirasi ?? Promise.resolve()).catch(() => {}).then(() => yap(belgeId)).finally(() => calisanlar.delete(belgeId));
  kuresel.onKontrolSirasi = is;
  calisanlar.set(belgeId, is);
  return is;
}

async function yap(belgeId: string) {
  const { count } = await db.onKontrol.updateMany({ where: { belgeId, durum: { in: ["BEKLIYOR", "CALISIYOR"] } }, data: { durum: "CALISIYOR", basladi: new Date(), deneme: { increment: 1 } } });
  if (!count) return;
  try {
    const belge = await db.belge.findUniqueOrThrow({ where: { id: belgeId }, include: { icerik: true } });
    const b = await basvuruOku(belge.basvuruId);
    if (!b?.bitis || !belge.icerik) throw new Error("Belge ya da başvuru bulunamadı");
    const okuma = await belgeyiOku({
      tur: belge.tur, veri: dosyaCoz(belge.icerik.veriSifreli, belge.id), mime: belge.mimeTuru, yuklendi: belge.yuklendi, basvuru: veriyeCevir(b), bitis: gunden(b.bitis), revizyon: null,
    });
    if (!okuma.model?.alt) throw new Error("İmza ve kaşe alanı belgede bulunamadı");
    const yanit = await gorselModeleSor(okuma.model);
    const veri = { sonuc: onKontrolOzeti(yanit.alt!, okuma.model) as unknown as Prisma.InputJsonValue, yanit: yanit as unknown as Prisma.InputJsonValue };
    await db.onKontrol.updateMany({ where: { belgeId }, data: { ...veri, durum: "TAMAMLANDI", bitti: new Date(), hata: null } });
  } catch (e) {
    const hata = (e instanceof Error ? e.message : "Bilinmeyen hata").slice(0, 300);
    console.error("Yapay zekâ ön kontrolü yapılamadı:", hata);
    const k = await db.onKontrol.findUnique({ where: { belgeId }, select: { deneme: true } });
    if (k) await db.onKontrol.updateMany({ where: { belgeId }, data: k.deneme >= EN_FAZLA_DENEME ? { durum: "HATA", hata, bitti: new Date() } : { durum: "BEKLIYOR" } });
  }
}

/** Yeni yüklenen formların ön kontrolü. Model çalışmıyorsa belge "elle kontrol gerekli" olarak kalır, başvuru engellenmez. */
export async function onKontrolleriIsle() {
  if (kuresel.onKontrolCalisiyor || !gorselModelAyarli()) return;
  kuresel.onKontrolCalisiyor = true;
  try {
    for (;;) {
      const s = await db.onKontrol.findFirst({
        where: { OR: [{ durum: "BEKLIYOR", basladi: null }, { durum: "BEKLIYOR", basladi: { lt: new Date(Date.now() - 20_000) } }, { durum: "CALISIYOR", basladi: { lt: new Date(Date.now() - 15 * 60_000) } }] },
        orderBy: { olusturuldu: "asc" }, select: { belgeId: true },
      });
      if (!s) return;
      await calistir(s.belgeId);
    }
  } finally {
    kuresel.onKontrolCalisiyor = false;
  }
}

/** Denetimin kullanacağı model yanıtı. Ön kontrol bitmediyse bitmesini bekler; model bakamadıysa null. */
export async function onKontrolSonucu(belgeId: string): Promise<ModelYaniti | null> {
  if (!gorselModelAyarli()) return null;
  for (let i = 0; i < EN_FAZLA_DENEME; i++) {
    const k = await db.onKontrol.findUnique({ where: { belgeId } });
    if (!k) await db.onKontrol.createMany({ data: [{ belgeId }], skipDuplicates: true });
    else if (k.durum === "TAMAMLANDI") return modelYanitiSemasi.safeParse(k.yanit).data ?? null;
    else if (k.durum === "HATA") return null;
    await calistir(belgeId);
  }
  const k = await db.onKontrol.findUnique({ where: { belgeId } });
  return k?.durum === "TAMAMLANDI" ? (modelYanitiSemasi.safeParse(k.yanit).data ?? null) : null;
}
