import { apiKullanicisi, dosyaYaniti, hataYaniti, uuidMi } from "@/lib/api";
import { db } from "@/lib/db";
import { ek3Uret } from "@/lib/gonderim";
import { kaydet } from "@/lib/kayit";
import { gunden } from "@/lib/tarih";

/** Büroya gönderilmiş listenin Excel'i */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await apiKullanicisi("KOMISYON", "BURO");
  if (!k) return hataYaniti("Bu listeyi görme yetkin yok.", 403);
  const { id } = await params;
  const g = uuidMi(id) ? await db.topluGonderim.findFirst({ where: { id, gonderildi: { not: null } }, include: { basvurular: { select: { id: true } } } }) : null;
  if (!g) return hataYaniti("Liste bulunamadı.", 404);
  const { dosya } = await ek3Uret(g.basvurular.map((b) => b.id));
  await kaydet(k.id, "Toplu liste indirildi", id);
  return dosyaYaniti(dosya, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `staj-listesi-${gunden(g.gonderildi!)}.xlsx`, true);
}
