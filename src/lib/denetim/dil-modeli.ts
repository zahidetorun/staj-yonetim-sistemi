import "server-only";
import { z } from "zod";
import { db } from "../db";

export const dilModeliVar = () => !!process.env.LLM_ADRESI;

/** OpenAI uyumlu dil modeline (örneğin yerel Ollama) sorar, JSON yanıtı döner. Çağıran, kişisel veriyi önceden çıkarmalıdır. */
export async function modeleSor(istemKodu: string, girdi: string, sureMs = 60_000): Promise<unknown> {
  const istem = await db.istemSablonu.findUniqueOrThrow({ where: { kod: istemKodu } });
  const y = await fetch(`${process.env.LLM_ADRESI}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(process.env.LLM_ANAHTARI && { Authorization: `Bearer ${process.env.LLM_ANAHTARI}` }) },
    body: JSON.stringify({
      model: process.env.LLM_MODELI, temperature: 0, response_format: { type: "json_object" },
      messages: [{ role: "system", content: istem.metin }, { role: "user", content: girdi }],
    }),
    signal: AbortSignal.timeout(sureMs),
  });
  if (!y.ok) throw new Error(`Dil modeli ${y.status} döndü`);
  return JSON.parse(z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) }).parse(await y.json()).choices[0].message.content);
}
