"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { bildir } from "@/lib/bildirim";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { kaydet } from "@/lib/kayit";
import { rolGerekli } from "@/lib/oturum";
import { maskele } from "@/lib/maske";
import { bilgiyiEsitle } from "./arama";
import { ayikla, dosyadan, metinden, type SoruYanit } from "./toplu";

const soruSemasi = z.string().trim().min(5, "Soruyu daha açık yaz.").max(300, "Soru en çok 300 karakter olabilir.");
const yanitSemasi = z.string().trim().min(5, "Yanıtı yaz.").max(2000, "Yanıt en çok 2000 karakter olabilir.");

const yenile = () => {
  revalidatePath("/komisyon/sorular");
  revalidatePath("/yonetim/sss");
  revalidatePath("/sorular");
  revalidatePath("/ogrenci/sorular");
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
    const eski = await tx.chatSorusu.findUnique({ where: { id: BigInt(id) } });
    const { count } = await tx.chatSorusu.updateMany({ where: { id: BigInt(id), durum: { in: ["HOCA_BEKLIYOR", "KONTROL_BEKLIYOR"] } }, data: { durum: "HOCA_YANITLADI", yanit, yanitlayanId: k.id } });
    if (!count || !eski) return false;
    const onay = eski.durum === "KONTROL_BEKLIYOR" && eski.yanit === yanit;
    const baslik = eski.durum === "HOCA_BEKLIYOR" ? "Sorun yanıtlandı" : onay ? "Komisyon sana verilen yanıtı onayladı" : "Komisyon sana verilen yanıtı değiştirdi";
    if (eski.soranId) await bildir(tx, eski.soranId, { baslik, metin: `“${eski.soru}” ${yanit}`, baglanti: "/ogrenci/sorular" });
    if (ogret) {
      const sss = await tx.sssKaydi.create({ data: { soru: maskele(genel, []), yanit } });
      await tx.chatSorusu.update({ where: { id: BigInt(id) }, data: { sssId: sss.id } });
    }
    return true;
  });
  if (!oldu) return { hata: "Bu soruyu başka bir üye yanıtlamış. Sayfayı yenile." };
  await kaydet(k.id, "Öğrenci sorusu yanıtlandı", id, ogret ? "Soru cevaba eklendi" : undefined);
  yenile();
  return { tamam: "Yanıt gönderildi." };
}

export async function sssKaydet(id: number | null, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON", "YONETICI");
  const s = z.object({ soru: soruSemasi, yanit: yanitSemasi }).safeParse({ soru: veri.get("soru") ?? "", yanit: veri.get("yanit") ?? "" });
  if (!s.success) return { hata: s.error.issues[0].message };
  const yayinda = id === null || veri.get("yayinda") === "on";
  if (id === null) await db.sssKaydi.create({ data: { ...s.data, soru: maskele(s.data.soru, []) } });
  else if (!(await db.sssKaydi.updateMany({ where: { id }, data: { ...s.data, yayinda } })).count) return { hata: "Kayıt bulunamadı." };
  await kaydet(k.id, id === null ? "SSS eklendi" : "SSS değiştirildi", id === null ? undefined : String(id));
  yenile();
  return { tamam: id === null ? "Eklendi. Chatbot birkaç saniye içinde kullanmaya başlar." : "Kaydedildi." };
}

const EN_FAZLA_SATIR = 500;

/** Geçmiş yılların soruları kapalı olarak eklenir; komisyon göz atıp yayımlar. Numara, telefon ve e-postalar gizlenir. */
export async function sssTopluEkle(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON", "YONETICI");
  const dosya = veri.get("dosya");
  const metin = String(veri.get("metin") ?? "");
  let liste: SoruYanit[];
  try {
    liste = dosya instanceof File && dosya.size ? dosyadan(new Uint8Array(await dosya.arrayBuffer())) : metinden(metin);
  } catch {
    return { hata: "Dosya okunamadı. Excel (.xlsx) ya da CSV olarak kaydedip yeniden dene." };
  }
  if (liste.length > EN_FAZLA_SATIR) return { hata: `Bir seferde en çok ${EN_FAZLA_SATIR} soru yüklenir. Dosyayı böl.` };
  const { uygun, atlanan } = ayikla(liste.map((s) => ({ soru: maskele(s.soru, []), yanit: maskele(s.yanit, []) })), (await db.sssKaydi.findMany({ select: { soru: true } })).map((s) => s.soru));
  if (!uygun.length) return { hata: "Eklenecek yeni soru bulunamadı. İlk sütunda soru, ikincisinde yanıt olmalı." };
  await db.sssKaydi.createMany({ data: uygun.map((s) => ({ ...s, yayinda: false })) });
  await kaydet(k.id, "Sorular toplu yüklendi", undefined, `${uygun.length} soru`);
  yenile();
  return { tamam: `${uygun.length} soru kapalı olarak eklendi${atlanan ? `, ${atlanan} satır atlandı (boş, çok uzun ya da zaten var)` : ""}. Aşağıda göz atıp yayımla.` };
}

export async function sssHepsiniYayimla(_: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON", "YONETICI");
  const { count } = await db.sssKaydi.updateMany({ where: { yayinda: false }, data: { yayinda: true } });
  await kaydet(k.id, "Kapalı sorular yayımlandı", undefined, `${count} soru`);
  yenile();
  return { tamam: `${count} soru yayımlandı.` };
}

export async function sssSil(id: number, _: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON", "YONETICI");
  await db.sssKaydi.deleteMany({ where: { id } });
  await kaydet(k.id, "SSS silindi", String(id));
  yenile();
  return null;
}
