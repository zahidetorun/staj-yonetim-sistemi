import "server-only";
import { z } from "zod";
import { db } from "../db";

export const dilModeliVar = () => !!process.env.LLM_ADRESI && process.env.LLM_ADRESI !== "kapali";

const GEMINI_ADRESI = "https://generativelanguage.googleapis.com/v1beta/openai";
export const geminiModeli = () => process.env.GEMINI_MODELI || "gemini-3.5-flash-lite";
/** Anahtar girilmişse staj asistanı Gemini'yi kullanır. Defter özeti, firma alanı ve belge görüntüleri Gemini'ye gitmez. */
export const geminiVar = () => !!process.env.GEMINI_ANAHTARI?.trim();
export const asistanModeliVar = () => geminiVar() || dilModeliVar();

type Hedef = { adres?: string; anahtar?: string; govde: object };
/** Gemini'nin düşünme payı da max_tokens içinden harcanır; sınır bu yüzden yüksek, düşünme düşük tutulur. */
const geminiHedefi = (): Hedef => ({ adres: GEMINI_ADRESI, anahtar: process.env.GEMINI_ANAHTARI?.trim(), govde: { model: geminiModeli(), reasoning_effort: "low", max_tokens: 4000 } });
const dilHedefi = (): Hedef => ({ adres: process.env.LLM_ADRESI, anahtar: process.env.LLM_ANAHTARI, govde: { model: process.env.LLM_MODELI, temperature: 0, max_tokens: 900 } });

/** OpenAI uyumlu dil modeline (örneğin yerel Ollama; staj asistanında anahtar varsa Gemini) sorar, JSON yanıtı döner. `g` verilirse görüntüyü yerel görsel modele sorar. Çağıran, kişisel veriyi önceden çıkarmalıdır. */
export async function modeleSor(istemKodu: string, girdi: string, sureMs = 60_000, g?: { adres: string; model: string; gorsel: string; sema: object }): Promise<unknown> {
  const istem = await db.istemSablonu.findUniqueOrThrow({ where: { kod: istemKodu } });
  const h: Hedef = g ? { adres: g.adres, govde: { model: g.model, temperature: 0, max_tokens: 500 } } : istemKodu === "chatbot" && geminiVar() ? geminiHedefi() : dilHedefi();
  const y = await fetch(`${h.adres}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(h.anahtar && { Authorization: `Bearer ${h.anahtar}` }) },
    body: JSON.stringify({
      ...h.govde,
      response_format: g ? { type: "json_schema", json_schema: { name: "yanit", strict: true, schema: g.sema } } : { type: "json_object" },
      messages: [{ role: "system", content: istem.metin }, { role: "user", content: g ? [{ type: "image_url", image_url: { url: `data:image/jpeg;base64,${g.gorsel}` } }, { type: "text", text: girdi }] : girdi }],
    }),
    signal: AbortSignal.timeout(sureMs),
  });
  if (!y.ok) throw new Error(`Dil modeli ${y.status} döndü`);
  return JSON.parse(z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) }).parse(await y.json()).choices[0].message.content);
}
