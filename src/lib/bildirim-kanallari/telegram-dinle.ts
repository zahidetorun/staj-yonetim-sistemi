import "server-only";
import { z } from "zod";
import { komisyonaIlet } from "../chatbot/ilet";
import { maddeGetir, yanitla, type SohbetYaniti } from "../chatbot/yanit";
import { db } from "../db";
import { hizSiniri } from "../hiz-siniri";
import { ozetle } from "../sifreleme";
import { gizliOku, siteAdresi } from "./ayar";
import { BekleHatasi } from "./hata";
import { telegramCagir, telegramYaz, type TelegramDugmesi } from "./telegram";

const sohbet = z.object({ id: z.number(), type: z.string() });
const guncelleme = z.object({
  update_id: z.number(),
  message: z.object({ chat: sohbet, text: z.string().optional() }).optional(),
  callback_query: z.object({ id: z.string(), data: z.string().optional(), message: z.object({ chat: sohbet }).optional() }).optional(),
});
type Guncelleme = z.infer<typeof guncelleme>;

const izin = hizSiniri(25, 5 * 60_000);
const YARDIM = "Stajla ilgili sorunu yaz, yanıtlayayım.\n/durum: başvurunun durumu\n/dur: Telegram bağlantısını kaldır";
const BAGLI_DEGIL = "Hesabın henüz bağlı değil. Sitede Bildirimler sayfasındaki “Telegram'ı bağla” düğmesini kullan.";

/** Tek kullanımlık kodla hesabı bu sohbete bağlar. */
async function bagla(sohbetId: string, kod: string) {
  return db.$transaction(async (tx) => {
    const k = await tx.kullanici.findFirst({ where: { telegramKodOzet: ozetle(kod), telegramKodBitis: { gt: new Date() }, aktif: true }, select: { id: true, ad: true } });
    if (!k) return null;
    await tx.kullanici.updateMany({ where: { telegramSohbetId: sohbetId }, data: { telegramSohbetId: null } });
    await tx.kullanici.update({ where: { id: k.id }, data: { telegramSohbetId: sohbetId, telegramKodOzet: null, telegramKodBitis: null } });
    await tx.erisimKaydi.create({ data: { kullaniciId: k.id, islem: "Telegram bağlandı", ip: "telegram" } });
    return k;
  });
}

async function yanitYaz(sohbetId: string, y: SohbetYaniti) {
  const site = await siteAdresi();
  const bag = y.baglanti && `${y.baglanti.ad}: ${y.baglanti.yol.startsWith("http") ? y.baglanti.yol : site + y.baglanti.yol}`;
  const metin = [[y.baslik, y.metin].filter(Boolean).join("\n"), bag, y.kaynak && `Kaynak: ${y.kaynak}`].filter(Boolean).join("\n\n");
  const dugmeler: TelegramDugmesi[] = y.oneriler.map((o) => ({ text: o.baslik, callback_data: `m:${o.anahtar}` }));
  if (y.soruId) dugmeler.push({ text: "Komisyona sor", callback_data: `i:${y.soruId}` });
  await telegramYaz(sohbetId, metin, dugmeler);
}

async function isle(u: Guncelleme, jeton: string) {
  const s = u.message?.chat ?? u.callback_query?.message?.chat;
  // Grup sohbetlerinde yanıt verilmez: kişisel durum başkalarına görünmesin.
  if (!s || s.type !== "private") return;
  const sohbetId = String(s.id);
  if (u.callback_query) await telegramCagir(jeton, "answerCallbackQuery", { callback_query_id: u.callback_query.id }).catch(() => {});
  if (!izin(sohbetId)) return;
  const metin = u.message?.text?.trim() ?? "";
  const yaz = (m: string) => telegramYaz(sohbetId, m);

  const kod = /^\/start\s+([\w-]{16,64})$/.exec(metin)?.[1];
  if (kod) {
    const k = await bagla(sohbetId, kod);
    return yaz(k ? `Merhaba ${k.ad}, hesabın bağlandı. Staj bildirimlerin artık buraya da gelecek.\n\n${YARDIM}` : "Bu kodun süresi dolmuş ya da kullanılmış. Siteden yeni bağlantı al.");
  }
  const k = await db.kullanici.findFirst({ where: { telegramSohbetId: sohbetId, aktif: true }, select: { id: true, ad: true, soyad: true, rol: true } });
  if (!k) return yaz(BAGLI_DEGIL);

  const veri = u.callback_query?.data ?? "";
  if (veri.startsWith("m:")) {
    const y = await maddeGetir(veri.slice(2));
    return y ? yanitYaz(sohbetId, y) : yaz("Bu konu artık yok.");
  }
  if (veri.startsWith("i:")) {
    const sorun = k.rol === "OGRENCI" ? await komisyonaIlet(veri.slice(2), k.id) : { hata: "Yalnızca öğrenciler soru iletebilir." };
    return yaz(sorun?.hata ?? "Komisyona ilettim. Yanıt gelince haber vereceğim.");
  }
  if (metin === "/dur") {
    await yaz("Bağlantı kaldırıldı. Yeniden açmak için siteden bağlayabilirsin.");
    return void (await db.kullanici.update({ where: { id: k.id }, data: { telegramSohbetId: null } }));
  }
  if (metin === "/durum") return k.rol === "OGRENCI" ? yanitYaz(sohbetId, await yanitla("başvurum ne durumda", k)) : yaz("Bu komut öğrenciler için. Bildirimlerin buraya gelmeye devam eder.");
  if (!metin) return yaz("Yalnızca yazılı mesajları okuyabiliyorum. Belgelerini siteden yükle.");
  if (metin.startsWith("/") || metin.length < 2) return yaz(YARDIM);
  if (metin.length > 400) return yaz("Sorun çok uzun; kısaca yaz.");
  return yanitYaz(sohbetId, await yanitla(metin, k));
}

const bekle = (ms: number) => new Promise<void>((r) => setTimeout(r, ms).unref());
const durumu = globalThis as unknown as { telegramDinliyor?: boolean };

/** Bota yazılanları uzun yoklamayla alır; dışarıdan erişilen bir adres gerekmez. Sunucu açık kaldıkça sürer. */
export async function telegramiDinle() {
  if (durumu.telegramDinliyor) return;
  durumu.telegramDinliyor = true;
  let sonJeton: string | null = null;
  let sira = 0;
  for (;;) {
    try {
      const jeton = await gizliOku("TELEGRAM_JETONU");
      if (jeton !== sonJeton) [sonJeton, sira] = [jeton, 0];
      if (!jeton) { await bekle(10_000); continue; }
      const gelen = z.array(z.unknown()).parse(await telegramCagir(jeton, "getUpdates", { offset: sira, timeout: 25, allowed_updates: ["message", "callback_query"] }, 35_000));
      for (const ham of gelen) {
        const no = z.object({ update_id: z.number() }).parse(ham).update_id;
        sira = Math.max(sira, no + 1);
        const u = guncelleme.safeParse(ham);
        if (u.success) await isle(u.data, jeton).catch((e) => console.error("Telegram mesajı işlenemedi:", e instanceof Error ? e.message : e));
      }
    } catch (e) {
      console.error("Telegram dinlenemiyor:", e instanceof Error ? e.message : e);
      await bekle(e instanceof BekleHatasi ? e.saniye * 1000 : 15_000);
    }
  }
}
