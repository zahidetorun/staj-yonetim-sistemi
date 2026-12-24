"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { gizliOku, gizliYaz, siteAdresi } from "@/lib/bildirim-kanallari/ayar";
import { smtpAdresi, smtpOku, yerelSunucu } from "@/lib/bildirim-kanallari/kurallar";
import { teamsSemasi, teamsYaz } from "@/lib/bildirim-kanallari/teams";
import { telegramCagir } from "@/lib/bildirim-kanallari/telegram";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { kaydet } from "@/lib/kayit";
import { microsoftSemasi } from "@/lib/microsoft";
import { rolGerekli } from "@/lib/oturum";
import { postaGonder, postaSunucusunuDene } from "@/lib/posta";

const bitti = async (kim: string, islem: string, tamam: string): Promise<FormDurumu> => {
  await kaydet(kim, islem);
  revalidatePath("/yonetim/kanallar");
  return { tamam };
};

const smtpSemasi = z.object({
  sunucu: z.string().trim().toLowerCase().regex(/^[a-z0-9.-]{1,253}$/, "Sunucu adını yaz; örneğin smtp.ornek.edu.tr."),
  port: z.coerce.number("Port bir sayı olmalı.").int().min(1, "Port bir sayı olmalı.").max(65535, "Port en çok 65535 olabilir."),
  kullanici: z.string().trim().max(200), sifre: z.string().max(300),
  gonderenAd: z.string().trim().min(2, "Gönderen adını yaz.").max(80).regex(/^[^<>"\r\n]+$/, "Gönderen adında < > \" kullanma."),
  gonderenAdres: z.string().trim().pipe(z.email("Geçerli bir gönderen adresi yaz.")),
});

async function sunucuyuKaydet(kim: string, g: { sunucu: string; port: number; kullanici: string; sifre: string }, gonderen: string): Promise<FormDurumu> {
  // Yanlış ayar kaydedilirse kod postaları gitmez ve kimse giremez; önce sunucuda oturum açılabildiği görülür.
  const adres = smtpAdresi(g);
  try {
    await postaSunucusunuDene(adres);
  } catch (e) {
    if ((e as { code?: string }).code === "EAUTH") return { hata: "Sunucu kullanıcı adını ya da şifreyi kabul etmedi, kaydedilmedi. Gmail'de hesap şifresi değil, 16 harfli uygulama şifresi yazılır." };
    return { hata: `Sunucuya bağlanılamadı, kaydedilmedi. Sunucu adını ve portu kontrol et. (${e instanceof Error ? e.message.slice(0, 150) : "bilinmeyen hata"})` };
  }
  await gizliYaz("SMTP_ADRESI", adres);
  await gizliYaz("POSTA_GONDEREN", gonderen);
  return bitti(kim, "Posta sunucusu değiştirildi", yerelSunucu(adres) ? "Kaydedildi. Postalar deneme kutusuna düşecek." : "Bağlandı. Artık postalar gerçekten gider ve girişte e-postaya kod sorulur.");
}

export async function smtpKaydet(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const s = smtpSemasi.safeParse(Object.fromEntries(veri));
  if (!s.success) return { hata: s.error.issues[0].message };
  const { gonderenAd, gonderenAdres, ...g } = s.data;
  if (g.kullanici && !g.sifre) {
    // Kayıtlı şifre yalnızca aynı sunucu ve kullanıcı için yeniden kullanılır; başka sunucuya gönderilemez.
    const eski = smtpOku(await gizliOku("SMTP_ADRESI"));
    if (!eski?.sifre || eski.sunucu !== g.sunucu || eski.kullanici !== g.kullanici) return { hata: "Bu hesap için şifreyi yaz." };
    g.sifre = eski.sifre;
  }
  return sunucuyuKaydet(y.id, g, `${gonderenAd} <${gonderenAdres}>`);
}

/** Gmail için kısa yol: adres ve uygulama şifresi yeter. Google şifreyi dörderli gruplarla gösterdiği için boşluklar atılır. */
export async function gmailKaydet(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const s = z.object({
    gmail: z.string().trim().toLowerCase().pipe(z.email("Gmail adresini yaz.")),
    uygulamaSifresi: z.string().transform((v) => v.replace(/\s/g, "")).pipe(z.string().regex(/^[a-z]{16}$/i, "Uygulama şifresi 16 harftir. Gmail'e girerken yazdığın şifre burada çalışmaz.")),
  }).safeParse(Object.fromEntries(veri));
  if (!s.success) return { hata: s.error.issues[0].message };
  const { gmail, uygulamaSifresi } = s.data;
  return sunucuyuKaydet(y.id, { sunucu: "smtp.gmail.com", port: 587, kullanici: gmail, sifre: uygulamaSifresi }, `Staj Yönetim Sistemi <${gmail}>`);
}

export async function smtpSifirla(_: FormDurumu): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  await gizliYaz("SMTP_ADRESI", null);
  await gizliYaz("POSTA_GONDEREN", null);
  return bitti(y.id, "Posta sunucusu başlangıç ayarına döndü", "Başlangıç ayarına döndü.");
}

export async function denemePostasi(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const s = z.string().trim().pipe(z.email("Geçerli bir e-posta yaz.")).safeParse(veri.get("kime"));
  if (!s.success) return { hata: s.error.issues[0].message };
  try {
    await postaGonder({ kime: s.data, konu: "Deneme postası", metin: "Bu iletiyi görüyorsan Staj Yönetim Sistemi'nin posta ayarı çalışıyor." });
  } catch (e) {
    return { hata: `Gönderilemedi: ${e instanceof Error ? e.message.slice(0, 200) : "bilinmeyen hata"}` };
  }
  await kaydet(y.id, "Deneme postası gönderildi");
  return { tamam: `${s.data} adresine gönderildi.` };
}

export async function telegramKaydet(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const s = z.string().trim().regex(/^\d{5,15}:[\w-]{30,60}$/, "Jeton BotFather'ın verdiği biçimde olmalı: rakamlar, iki nokta, harfler.").safeParse(veri.get("jeton"));
  if (!s.success) return { hata: s.error.issues[0].message };
  let bot: string;
  try {
    bot = z.object({ username: z.string().regex(/^\w{3,40}$/) }).parse(await telegramCagir(s.data, "getMe")).username;
  } catch (e) {
    return { hata: e instanceof z.ZodError ? "Telegram beklenmeyen yanıt verdi." : `Bot doğrulanamadı: ${e instanceof Error ? e.message : ""}` };
  }
  const eskiBot = await gizliOku("TELEGRAM_BOTU");
  await gizliYaz("TELEGRAM_JETONU", s.data);
  await gizliYaz("TELEGRAM_BOTU", bot);
  // Yeni bot, kişi ona yazmadan mesaj gönderemez; eski bağlantılar geçersizdir.
  if (eskiBot && eskiBot !== bot) await db.kullanici.updateMany({ data: { telegramSohbetId: null } });
  return bitti(y.id, "Telegram botu değiştirildi", `@${bot} bağlandı.`);
}

export async function telegramSil(_: FormDurumu): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  await gizliYaz("TELEGRAM_JETONU", null);
  await gizliYaz("TELEGRAM_BOTU", null);
  await db.kullanici.updateMany({ data: { telegramSohbetId: null, telegramKodOzet: null, telegramKodBitis: null } });
  return bitti(y.id, "Telegram botu kaldırıldı", "Bot kaldırıldı.");
}

export async function teamsKaydet(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const s = teamsSemasi.safeParse({ adres: veri.get("adres") ?? "", kisiye: veri.get("kisiye") === "evet" });
  if (!s.success) return { hata: s.error.issues[0].message };
  try {
    await teamsYaz(s.data, { alici: y.eposta, baslik: "Deneme bildirimi", metin: "Bu iletiyi görüyorsan Teams bağlantısı çalışıyor.", adres: await siteAdresi() });
  } catch (e) {
    return { hata: `Teams'e ulaşılamadı, kaydedilmedi: ${e instanceof Error ? e.message : ""}` };
  }
  await gizliYaz("TEAMS", JSON.stringify(s.data));
  return bitti(y.id, "Teams bağlantısı değiştirildi", "Bağlandı. Teams'e bir deneme iletisi gönderildi.");
}

export async function teamsSil(_: FormDurumu): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  await gizliYaz("TEAMS", null);
  return bitti(y.id, "Teams bağlantısı kaldırıldı", "Bağlantı kaldırıldı.");
}

export async function microsoftKaydet(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const s = microsoftSemasi.safeParse(Object.fromEntries(veri));
  if (!s.success) return { hata: s.error.issues[0].message };
  await gizliYaz("MICROSOFT", JSON.stringify(s.data));
  return bitti(y.id, "Microsoft girişi değiştirildi", "Kaydedildi. Giriş sayfasında “Microsoft ile gir” düğmesi göründü; kendi hesabınla dene.");
}

export async function microsoftSil(_: FormDurumu): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  await gizliYaz("MICROSOFT", null);
  return bitti(y.id, "Microsoft girişi kapatıldı", "Kapatıldı. Numara ve şifreyle giriş sürüyor.");
}

export async function siteKaydet(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const ham = String(veri.get("adres") ?? "").trim();
  if (!URL.canParse(ham) || !/^https?:$/.test(new URL(ham).protocol)) return { hata: "Adresi https:// ile başlayarak yaz." };
  await gizliYaz("SITE_ADRESI", new URL(ham).origin);
  return bitti(y.id, "Site adresi değiştirildi", "Kaydedildi.");
}
