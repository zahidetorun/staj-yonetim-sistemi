"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { bildir } from "@/lib/bildirim";
import { gizliOku } from "@/lib/bildirim-kanallari/ayar";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { hizSiniri } from "@/lib/hiz-siniri";
import { kaydet } from "@/lib/kayit";
import { rolGerekli } from "@/lib/oturum";
import { ROLLER } from "@/lib/roller";
import { ozetle } from "@/lib/sifreleme";

const KOD_OMRU_MS = 10 * 60_000;
const denemeIzni = hizSiniri(3, 5 * 60_000);

export async function okunduYap(_: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli(...ROLLER);
  await db.bildirim.updateMany({ where: { kullaniciId: k.id, kanal: "UYGULAMA", okundu: null }, data: { okundu: new Date() } });
  revalidatePath("/", "layout");
  return null;
}

export async function epostaAyarla(acik: boolean, _: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli(...ROLLER);
  await db.kullanici.update({ where: { id: k.id }, data: { epostaBildirimi: acik } });
  revalidatePath("/bildirimler");
  return null;
}

/** Telegram'da açılacak tek kullanımlık bağlantı. Kodun kendisi saklanmaz. */
export async function telegramKoduAl(): Promise<{ adres: string } | { hata: string }> {
  const k = await rolGerekli(...ROLLER);
  const bot = await gizliOku("TELEGRAM_BOTU");
  if (!bot) return { hata: "Telegram botu henüz kurulmamış." };
  const kod = randomBytes(18).toString("base64url");
  await db.kullanici.update({ where: { id: k.id }, data: { telegramKodOzet: ozetle(kod), telegramKodBitis: new Date(Date.now() + KOD_OMRU_MS) } });
  return { adres: `https://t.me/${bot}?start=${kod}` };
}

export async function telegramKaldir(_: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli(...ROLLER);
  await db.kullanici.update({ where: { id: k.id }, data: { telegramSohbetId: null, telegramKodOzet: null, telegramKodBitis: null } });
  await kaydet(k.id, "Telegram bağlantısı kaldırıldı");
  revalidatePath("/bildirimler");
  return null;
}

export async function denemeBildirimi(_: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli(...ROLLER);
  if (!denemeIzni(k.id)) return { hata: "Birkaç dakika sonra yeniden dene." };
  await db.$transaction((tx) => bildir(tx, k.id, { baslik: "Deneme bildirimi", metin: "Bu iletiyi görüyorsan bildirimlerin çalışıyor.", baglanti: "/bildirimler" }));
  revalidatePath("/", "layout");
  return { tamam: "Gönderildi. Açık kanallarına birkaç saniye içinde ulaşır." };
}
