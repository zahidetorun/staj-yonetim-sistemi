import "server-only";
import * as webpush from "web-push";
import { db } from "../db";
import { coz, sifrele } from "../sifreleme";

export type GizliAnahtar = "SMTP_ADRESI" | "POSTA_GONDEREN" | "TELEGRAM_JETONU" | "TELEGRAM_BOTU" | "SITE_ADRESI" | "VAPID" | "TEAMS" | "MICROSOFT";

export async function gizliOku(anahtar: GizliAnahtar): Promise<string | null> {
  const k = await db.gizliAyar.findUnique({ where: { anahtar } });
  return k ? coz(k.degerSifreli) : null;
}

export async function gizliYaz(anahtar: GizliAnahtar, deger: string | null) {
  if (deger === null) return void (await db.gizliAyar.deleteMany({ where: { anahtar } }));
  const degerSifreli = sifrele(deger);
  await db.gizliAyar.upsert({ where: { anahtar }, create: { anahtar, degerSifreli }, update: { degerSifreli } });
}

/** Panelde kayıtlı posta sunucusu, yoksa SMTP_ADRESI ortam değişkeni */
export async function postaAyari() {
  const panel = await gizliOku("SMTP_ADRESI");
  return {
    adres: panel ?? process.env.SMTP_ADRESI ?? null,
    gonderen: (await gizliOku("POSTA_GONDEREN")) ?? process.env.POSTA_GONDEREN ?? "Staj Yönetim Sistemi <sys@ornek.test>",
    panelden: panel !== null,
  };
}

/** Bildirimlerdeki bağlantıların başına gelen adres */
export const siteAdresi = async () => ((await gizliOku("SITE_ADRESI")) ?? process.env.SITE_ADRESI ?? "http://localhost:3000").replace(/\/+$/, "");

type Vapid = { publicKey: string; privateKey: string };

/** Tarayıcı bildirimlerinin anahtarı ilk istendiğinde üretilir. Değişirse tüm cihazların yeniden açması gerekir. */
export async function vapidAnahtari(): Promise<Vapid> {
  const oku = async () => { const v = await gizliOku("VAPID"); return v ? (JSON.parse(v) as Vapid) : null; };
  const var_ = await oku();
  if (var_) return var_;
  await db.gizliAyar.createMany({ data: [{ anahtar: "VAPID", degerSifreli: sifrele(JSON.stringify(webpush.generateVAPIDKeys())) }], skipDuplicates: true });
  return (await oku())!;
}
