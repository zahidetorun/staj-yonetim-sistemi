"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { bildir } from "@/lib/bildirim";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { kaydet } from "@/lib/kayit";
import { rolGerekli } from "@/lib/oturum";
import { bilgiyiEsitle } from "./arama";

const soruSemasi = z.string().trim().min(5, "Soruyu daha açık yaz.").max(300, "Soru en çok 300 karakter olabilir.");
const yanitSemasi = z.string().trim().min(5, "Yanıtı yaz.").max(2000, "Yanıt en çok 2000 karakter olabilir.");

const yenile = () => {
  revalidatePath("/komisyon/sorular");
  revalidatePath("/yonetim/sss");
  after(() => bilgiyiEsitle());
};

/** Hocanın yanıtı öğrenciye gider; istenirse genel bir soru olarak chatbota da öğretilir. */
export async function soruYanitla(id: string, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const ogret = veri.get("ogret") === "on";
  const s = z.object({ yanit: yanitSemasi, genel: ogret ? soruSemasi : z.any() }).safeParse({ yanit: veri.get("yanit") ?? "", genel: veri.get("genel") ?? "" });
  if (!s.success) return { hata: s.error.issues[0].message };
  const { yanit, genel } = s.data;
  const oldu = await db.$transaction(async (tx) => {
    const { count } = await tx.chatSorusu.updateMany({ where: { id: BigInt(id), durum: "HOCA_BEKLIYOR" }, data: { durum: "HOCA_YANITLADI", yanit, yanitlayanId: k.id } });
    if (!count) return false;
    const { soranId, soru } = await tx.chatSorusu.findUniqueOrThrow({ where: { id: BigInt(id) } });
    if (soranId) await bildir(tx, soranId, { baslik: "Sorun yanıtlandı", metin: `“${soru}” ${yanit}` });
    if (ogret) {
      const sss = await tx.sssKaydi.create({ data: { soru: genel, yanit } });
      await tx.chatSorusu.update({ where: { id: BigInt(id) }, data: { sssId: sss.id } });
    }
    return true;
  });
  if (!oldu) return { hata: "Bu soruyu başka bir üye yanıtlamış. Sayfayı yenile." };
  await kaydet(k.id, "Öğrenci sorusu yanıtlandı", id, ogret ? "Chatbota öğretildi" : undefined);
  yenile();
  return { tamam: "Yanıt gönderildi." };
}

export async function sssKaydet(id: number | null, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON", "YONETICI");
  const s = z.object({ soru: soruSemasi, yanit: yanitSemasi }).safeParse({ soru: veri.get("soru") ?? "", yanit: veri.get("yanit") ?? "" });
  if (!s.success) return { hata: s.error.issues[0].message };
  const yayinda = id === null || veri.get("yayinda") === "on";
  if (id === null) await db.sssKaydi.create({ data: s.data });
  else if (!(await db.sssKaydi.updateMany({ where: { id }, data: { ...s.data, yayinda } })).count) return { hata: "Kayıt bulunamadı." };
  await kaydet(k.id, id === null ? "SSS eklendi" : "SSS değiştirildi", id === null ? undefined : String(id));
  yenile();
  return { tamam: id === null ? "Eklendi. Chatbot birkaç saniye içinde kullanmaya başlar." : "Kaydedildi." };
}

export async function sssSil(id: number, _: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON", "YONETICI");
  await db.sssKaydi.deleteMany({ where: { id } });
  await kaydet(k.id, "SSS silindi", String(id));
  yenile();
  return null;
}
