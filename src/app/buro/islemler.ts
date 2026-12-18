"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { bildir } from "@/lib/bildirim";
import { db } from "@/lib/db";
import { TUR_ADI } from "@/lib/durum";
import type { FormDurumu } from "@/lib/form";
import { kaydet } from "@/lib/kayit";
import { rolGerekli } from "@/lib/oturum";

export async function sgkTamamla(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("BURO");
  const s = z.array(z.uuid()).min(1, "Önce listeden öğrenci seç.").max(100).safeParse([...new Set(veri.getAll("id"))]);
  if (!s.success) return { hata: s.error.issues[0].message };
  const sayi = await db.$transaction(async (tx) => {
    const liste = await tx.stajBasvurusu.findMany({ where: { id: { in: s.data }, durum: "BUROYA_ILETILDI" }, select: { id: true, ogrenciId: true, tur: true } });
    let n = 0;
    for (const b of liste) {
      const { count } = await tx.stajBasvurusu.updateMany({ where: { id: b.id, durum: "BUROYA_ILETILDI" }, data: { durum: "SGK_TAMAM" } });
      if (!count) continue;
      n++;
      await tx.durumGecmisi.create({ data: { basvuruId: b.id, onceki: "BUROYA_ILETILDI", yeni: "SGK_TAMAM", yapanId: k.id } });
      await bildir(tx, b.ogrenciId, { baslik: "SGK girişin yapıldı", metin: `${TUR_ADI[b.tur]}: e-Devlet'te 4A işe giriş bildiriminden kontrol et. Göründüyse staja başlayabilirsin.`, baglanti: `/ogrenci/basvuru/${b.id}` });
    }
    return n;
  });
  if (!sayi) return { hata: "Seçtiklerin zaten işaretlenmiş. Sayfayı yenile." };
  await kaydet(k.id, "SGK girişi işaretlendi", undefined, `${sayi} öğrenci`);
  revalidatePath("/buro");
  return { tamam: `${sayi} öğrencinin SGK girişi işaretlendi.` };
}
