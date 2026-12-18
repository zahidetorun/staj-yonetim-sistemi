import { z } from "zod";
import { apiKullanicisi, baskaSiteden, hataYaniti } from "@/lib/api";
import { komisyonaIlet } from "@/lib/chatbot/ilet";

/** Yanıtlanamayan ya da yanlış yanıtlanan soruyu komisyona iletir. */
export async function POST(istek: Request) {
  if (baskaSiteden(istek)) return hataYaniti("İstek reddedildi.", 403);
  const k = await apiKullanicisi("OGRENCI");
  if (!k) return hataYaniti("Komisyona sormak için giriş yap.", 401);
  const s = z.object({ soruId: z.string() }).safeParse(await istek.json().catch(() => null));
  if (!s.success) return hataYaniti("Soru bulunamadı.", 400);
  const sorun = await komisyonaIlet(s.data.soruId, k.id);
  return sorun ? hataYaniti(sorun.hata, sorun.kod) : Response.json({ tamam: true });
}
