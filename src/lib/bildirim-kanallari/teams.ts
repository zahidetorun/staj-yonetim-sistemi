import "server-only";
import { z } from "zod";
import { gizliOku } from "./ayar";
import { KaliciHata } from "./hata";
import { teamsAdresiGecerli } from "./kurallar";

/** `kisiye`: akış iletiyi e-postası verilen kişiye yazar; değilse iletiler komisyonun kanalına düşer. */
export const teamsSemasi = z.object({ adres: z.string().trim().max(2000).refine(teamsAdresiGecerli, "Teams akışının verdiği https adresini olduğu gibi yapıştır."), kisiye: z.boolean() });
export type TeamsAyari = z.infer<typeof teamsSemasi>;

export async function teamsAyari(): Promise<TeamsAyari | null> {
  const a = await gizliOku("TEAMS");
  return a ? teamsSemasi.parse(JSON.parse(a)) : null;
}

export async function teamsYaz(a: TeamsAyari, i: { alici: string; baslik: string; metin: string; adres: string }) {
  const y = await fetch(a.adres, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(15_000), headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(a.kisiye && { alici: i.alici }), baslik: i.baslik, metin: i.metin, adres: i.adres, type: "message",
      attachments: [{
        contentType: "application/vnd.microsoft.card.adaptive",
        content: {
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json", type: "AdaptiveCard", version: "1.4",
          body: [{ type: "TextBlock", text: i.baslik, weight: "Bolder", size: "Medium", wrap: true }, { type: "TextBlock", text: i.metin, wrap: true }],
          actions: [{ type: "Action.OpenUrl", title: "Siteyi aç", url: i.adres }],
        },
      }],
    }),
  });
  if (y.ok) return;
  const mesaj = `Teams ${y.status} döndü`;
  throw y.status >= 400 && y.status < 500 && y.status !== 408 && y.status !== 429 ? new KaliciHata(mesaj) : new Error(mesaj);
}
