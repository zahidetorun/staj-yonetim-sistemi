import "server-only";
import { z } from "zod";
import { db } from "../db";

export const dilModeliVar = () => !!process.env.LLM_ADRESI && process.env.LLM_ADRESI !== "kapali";

/** OpenAI uyumlu dil modeline (örneğin yerel Ollama) sorar, JSON yanıtı döner. `g` verilirse görüntüyü yerel görsel modele sorar. Çağıran, kişisel veriyi önceden çıkarmalıdır. */
export async function modeleSor(istemKodu: string, girdi: string, sureMs = 60_000, g?: { adres: string; model: string; gorsel: string; sema: object }): Promise<unknown> {
  const istem = await db.istemSablonu.findUniqueOrThrow({ where: { kod: istemKodu } });
  const y = await fetch(`${g?.adres ?? process.env.LLM_ADRESI}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(!g && process.env.LLM_ANAHTARI && { Authorization: `Bearer ${process.env.LLM_ANAHTARI}` }) },
    body: JSON.stringify({
      model: g?.model ?? process.env.LLM_MODELI, temperature: 0,
      response_format: g ? { type: "json_schema", json_schema: { name: "yanit", strict: true, schema: g.sema } } : { type: "json_object" },
      max_tokens: g ? 500 : 900,
      messages: [{ role: "system", content: istem.metin }, { role: "user", content: g ? [{ type: "image_url", image_url: { url: `data:image/jpeg;base64,${g.gorsel}` } }, { type: "text", text: girdi }] : girdi }],
    }),
    signal: AbortSignal.timeout(sureMs),
  });
  if (!y.ok) throw new Error(`Dil modeli ${y.status} döndü`);
  return JSON.parse(z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) }).parse(await y.json()).choices[0].message.content);
}
