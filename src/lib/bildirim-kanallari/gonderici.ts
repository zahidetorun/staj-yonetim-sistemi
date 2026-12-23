import "server-only";
import * as webpush from "web-push";
import { db } from "../db";
import { postaGonder } from "../posta";
import { siteAdresi, vapidAnahtari } from "./ayar";
import { BekleHatasi, KaliciHata } from "./hata";
import { disMetin, pushAdresiGecerli, sonrakiZaman } from "./kurallar";
import { teamsAyari, teamsYaz } from "./teams";
import { telegramYaz } from "./telegram";

/** Bu kadar eskimiş bildirim artık gönderilmez: "stajın yarın başlıyor" iki gün sonra gitmesin. */
const ESKIME_MS = 24 * 60 * 60_000;

/** Sıradaki bildirimi ayırır. Gönderim yarıda kesilirse 3 dakika sonra yeniden alınır. */
async function siradaki() {
  const [s] = await db.$queryRaw<{ id: bigint }[]>`
    UPDATE bildirim SET deneme = deneme + 1, "sonrakiDeneme" = now() AT TIME ZONE 'UTC' + interval '3 minutes'
    WHERE id = (SELECT id FROM bildirim WHERE "sonrakiDeneme" <= now() AT TIME ZONE 'UTC' ORDER BY "sonrakiDeneme", id LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING id`;
  return s ? db.bildirim.findUnique({ where: { id: s.id }, include: { kullanici: { include: { pushAbonelikleri: true } } } }) : null;
}
type Satir = NonNullable<Awaited<ReturnType<typeof siradaki>>>;

async function pushGonder(b: Satir, yol: string) {
  const anahtar = await vapidAnahtari();
  const site = await siteAdresi();
  const govde = JSON.stringify({ baslik: b.baslik, metin: disMetin(b.kullanici.rol, b.metin).slice(0, 300), yol, kimlik: String(b.id) });
  let ulasan = 0;
  let sonHata: unknown = null;
  for (const a of b.kullanici.pushAbonelikleri) {
    if (!pushAdresiGecerli(a.adres)) continue;
    try {
      await webpush.sendNotification({ endpoint: a.adres, keys: { p256dh: a.p256dh, auth: a.auth } }, govde, {
        vapidDetails: { subject: site.startsWith("https:") ? site : "mailto:sys@ornek.test", ...anahtar }, TTL: 86_400, timeout: 10_000,
      });
      ulasan++;
    } catch (e) {
      const kod = (e as { statusCode?: number }).statusCode;
      // Cihaz aboneliği bitmiş (uygulama silinmiş ya da izin kapatılmış)
      if (kod === 404 || kod === 410) await db.pushAbonelik.deleteMany({ where: { adres: a.adres } });
      else sonHata = e;
    }
  }
  if (ulasan) return;
  if (sonHata) throw sonHata;
  throw new KaliciHata("Bildirime açık cihaz kalmamış.");
}

async function gonder(b: Satir) {
  const k = b.kullanici;
  if (!k.aktif) throw new KaliciHata("Hesap kapalı.");
  if (Date.now() - b.olusturuldu.getTime() > ESKIME_MS) throw new KaliciHata("Gönderilemeden eskidi.");
  const yol = b.baglanti ?? "/bildirimler";
  const adres = `${await siteAdresi()}${yol}`;
  if (b.kanal === "EPOSTA") {
    if (!k.epostaBildirimi) throw new KaliciHata("Kişi e-posta bildirimini kapatmış.");
    await postaGonder({
      kime: k.eposta, konu: b.baslik,
      metin: [`Merhaba ${k.ad},`, "", b.metin, "", `Ayrıntılar: ${adres}`, "", "Balıkesir Üniversitesi Bilgisayar Mühendisliği", "Staj Yönetim Sistemi", "", `E-posta bildirimlerini kapatmak için: ${await siteAdresi()}/bildirimler`].join("\n"),
    });
  } else if (b.kanal === "TELEGRAM") {
    if (!k.telegramSohbetId) throw new KaliciHata("Telegram bağlantısı kaldırılmış.");
    await telegramYaz(k.telegramSohbetId, `${b.baslik}\n${disMetin(k.rol, b.metin)}\n\n${adres}`);
  } else if (b.kanal === "TEAMS") {
    const teams = await teamsAyari();
    if (!teams) throw new KaliciHata("Teams bağlantısı kaldırılmış.");
    await teamsYaz(teams, { alici: k.eposta, baslik: b.baslik, metin: disMetin(k.rol, b.metin), adres });
  } else await pushGonder(b, yol);
}

const durumu = globalThis as unknown as { gondericiCalisiyor?: boolean };

/** Bekleyen e-posta, Telegram, Teams ve tarayıcı bildirimlerini gönderir. Aynı anda tek döngü çalışır. */
export async function bildirimleriGonder() {
  if (durumu.gondericiCalisiyor) return;
  durumu.gondericiCalisiyor = true;
  try {
    for (let b = await siradaki(); b; b = await siradaki()) {
      try {
        await gonder(b);
        await db.bildirim.update({ where: { id: b.id }, data: { gonderildi: new Date(), sonrakiDeneme: null, hata: null } });
      } catch (e) {
        const hata = (e instanceof Error ? e.message : "Bilinmeyen hata").slice(0, 300);
        const sonrakiDeneme = e instanceof KaliciHata ? null : e instanceof BekleHatasi ? new Date(Date.now() + e.saniye * 1000) : sonrakiZaman(b.deneme, Date.now());
        await db.bildirim.update({ where: { id: b.id }, data: { hata, sonrakiDeneme } });
        if (!(e instanceof KaliciHata)) console.error(`${b.kanal} bildirimi gitmedi (${b.deneme}. deneme):`, hata);
      }
    }
  } finally {
    durumu.gondericiCalisiyor = false;
  }
}
