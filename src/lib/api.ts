import "server-only";
import { oturumdaki } from "./oturum";
import type { Rol } from "./roller";

export const hataYaniti = (hata: string, status: number) => Response.json({ hata }, { status, headers: { "Cache-Control": "no-store" } });

/** API uçlarında oturum ve rol denetimi; yönlendirme yerine null döner. */
export async function apiKullanicisi(...roller: Rol[]) {
  const k = await oturumdaki();
  return k && !k.sifreDegistirmeli && roller.includes(k.rol) ? k : null;
}

/** Tarayıcının başka bir siteden gönderdiği istek */
export function baskaSiteden(istek: Request) {
  const kaynak = istek.headers.get("sec-fetch-site");
  return !!kaynak && kaynak !== "same-origin";
}

export const uuidMi = (s: string) => /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);

export const dosyaYaniti = (veri: Uint8Array<ArrayBuffer>, mime: string, ad: string, ekOlarak: boolean) =>
  new Response(veri, {
    headers: {
      "Content-Type": mime,
      "Content-Length": String(veri.byteLength),
      "Content-Disposition": `${ekOlarak ? "attachment" : "inline"}; filename="belge.${ad.split(".").pop()}"; filename*=UTF-8''${encodeURIComponent(ad)}`,
      "Cache-Control": "private, no-store",
    },
  });
