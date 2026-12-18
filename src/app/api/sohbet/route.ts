import { z } from "zod";
import { baskaSiteden, hataYaniti } from "@/lib/api";
import { maddeGetir, yanitla } from "@/lib/chatbot/yanit";
import { hizSiniri } from "@/lib/hiz-siniri";
import { istekIp, oturumdaki } from "@/lib/oturum";

const izin = hizSiniri(25, 5 * 60_000);
const sema = z.union([z.object({ anahtar: z.string().min(1).max(60) }), z.object({ soru: z.string().trim().min(2, "Sorunu yaz.").max(400, "Sorun çok uzun; kısaca yaz.") })]);

export async function POST(istek: Request) {
  if (baskaSiteden(istek)) return hataYaniti("İstek reddedildi.", 403);
  const s = sema.safeParse(await istek.json().catch(() => null));
  if (!s.success) return hataYaniti("Sorunu 2-400 karakter arasında yaz.", 400);
  const oturum = await oturumdaki();
  const k = oturum && !oturum.sifreDegistirmeli ? oturum : null;
  if (!izin(k ? k.id : `ip:${await istekIp()}`)) return hataYaniti("Kısa sürede çok soru sordun. Birkaç dakika sonra yeniden dene.", 429);
  if ("anahtar" in s.data) {
    const y = await maddeGetir(s.data.anahtar);
    return y ? Response.json(y) : hataYaniti("Bu konu artık yok.", 404);
  }
  return Response.json(await yanitla(s.data.soru, k), { headers: { "Cache-Control": "no-store" } });
}
