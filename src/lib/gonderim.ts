import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Prisma } from "@/generated/prisma/client";
import { basvuruOku, veriyeCevir } from "./basvuru-kaydi";
import { ek3Listesi, type UretimGirdisi } from "./belge/uret";
import { gunden } from "./tarih";

/** Süresi dolmuş yarım gönderim (sunucu kapanması) bu süre sonunda yeniden seçilebilir. */
const YARIM_KALMA_MS = 10 * 60_000;

/** Büroya gönderilmeyi bekleyenler. Yurtdışı stajda SGK girişini öğrenci kendisi yaptırır. */
export const gonderilebilirler = (): Prisma.StajBasvurusuWhereInput => ({
  durum: "ONAYLANDI", yurtdisi: false,
  OR: [{ topluGonderimId: null }, { topluGonderim: { gonderildi: null, olusturuldu: { lt: new Date(Date.now() - YARIM_KALMA_MS) } } }],
});

/** Seçilen başvuruların resmî EK-3 listesi, staj başlangıcına göre sıralı */
export async function ek3Uret(idler: string[]) {
  const kayitlar = (await Promise.all(idler.map((id) => basvuruOku(id)))).filter((b) => b !== null);
  const girdiler: UretimGirdisi[] = kayitlar
    .map((b) => ({ veri: veriyeCevir(b), bitis: b.bitis ? gunden(b.bitis) : "", gunSayisi: b.gunSayisi ?? 0, oncekiStajlar: [] }))
    .sort((a, b) => (a.veri.baslangic ?? "").localeCompare(b.veri.baslangic ?? ""));
  const sablon = new Uint8Array(await readFile(join(process.cwd(), "sablonlar", "ek3.xlsx")));
  return { dosya: ek3Listesi(sablon, girdiler), ilkBaslangic: girdiler[0]?.veri.baslangic ?? null };
}
