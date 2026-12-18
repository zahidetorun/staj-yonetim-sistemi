"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { kaydet } from "@/lib/kayit";
import { rolGerekli } from "@/lib/oturum";

export async function obsIsaretle(girildi: boolean, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("DANISMAN");
  const s = z.array(z.uuid()).min(1, "Önce listeden öğrenci seç.").max(200).safeParse([...new Set(veri.getAll("id"))]);
  if (!s.success) return { hata: s.error.issues[0].message };
  const { count } = await db.stajBasvurusu.updateMany({
    where: { id: { in: s.data }, durum: "KABUL", ogrenci: { danismanId: k.id }, obsGirildi: girildi ? null : { not: null } }, data: { obsGirildi: girildi ? new Date() : null },
  });
  if (!count) return { hata: "Seçtiklerin zaten işaretlenmiş. Sayfayı yenile." };
  await kaydet(k.id, girildi ? "OBS notu girildi" : "OBS işareti geri alındı", undefined, `${count} staj`);
  revalidatePath("/danisman");
  return { tamam: girildi ? `${count} staj OBS'ye girildi olarak işaretlendi.` : `${count} stajın işareti geri alındı.` };
}
