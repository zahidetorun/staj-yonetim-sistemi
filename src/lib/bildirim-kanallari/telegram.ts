import "server-only";
import { z } from "zod";
import { db } from "../db";
import { gizliOku } from "./ayar";
import { BekleHatasi, KaliciHata } from "./hata";

const API = () => process.env.TELEGRAM_API_ADRESI ?? "https://api.telegram.org";
const yanitSemasi = z.object({ ok: z.boolean(), result: z.unknown().optional(), error_code: z.number().optional(), description: z.string().optional(), parameters: z.object({ retry_after: z.number().optional() }).optional() });

export class TelegramHatasi extends Error {
  constructor(mesaj: string, readonly kod: number) { super(mesaj); }
}

/** Bot jetonu adreste durduğu için hata iletilerine adres yazılmaz. */
export async function telegramCagir(jeton: string, yontem: string, govde: object = {}, sureMs = 15_000): Promise<unknown> {
  let y: Response;
  try {
    y = await fetch(`${API()}/bot${jeton}/${yontem}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(govde), signal: AbortSignal.timeout(sureMs), redirect: "error" });
  } catch {
    throw new Error("Telegram'a ulaşılamadı.");
  }
  const s = yanitSemasi.safeParse(await y.json().catch(() => null));
  if (!s.success) throw new Error(`Telegram beklenmeyen yanıt verdi (${y.status}).`);
  if (s.data.ok) return s.data.result;
  if (s.data.parameters?.retry_after) throw new BekleHatasi("Telegram çok sık gönderim dedi.", s.data.parameters.retry_after);
  throw new TelegramHatasi(s.data.description ?? "Telegram hatası", s.data.error_code ?? y.status);
}

export type TelegramDugmesi = { text: string; callback_data: string };

export async function telegramYaz(sohbetId: string, metin: string, dugmeler: TelegramDugmesi[] = []) {
  const jeton = await gizliOku("TELEGRAM_JETONU");
  if (!jeton) throw new KaliciHata("Telegram botu tanımlı değil.");
  try {
    await telegramCagir(jeton, "sendMessage", {
      chat_id: sohbetId, text: metin.slice(0, 4000), link_preview_options: { is_disabled: true },
      ...(dugmeler.length && { reply_markup: { inline_keyboard: dugmeler.map((d) => [d]) } }),
    });
  } catch (e) {
    if (!(e instanceof TelegramHatasi) || ![400, 403].includes(e.kod)) throw e;
    // Kişi botu engellemiş ya da sohbeti silmiş: bağlantı kaldırılır, siteden yeniden bağlanabilir.
    if (e.kod === 403 || /chat not found/i.test(e.message)) await db.kullanici.updateMany({ where: { telegramSohbetId: sohbetId }, data: { telegramSohbetId: null } });
    throw new KaliciHata(`Telegram: ${e.message}`);
  }
}
