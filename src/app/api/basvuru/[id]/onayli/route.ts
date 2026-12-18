import { revalidatePath } from "next/cache";
import { apiKullanicisi, hataYaniti, uuidMi } from "@/lib/api";
import { bildir } from "@/lib/bildirim";
import { db } from "@/lib/db";
import { ONAY_SONRASI, TUR_ADI } from "@/lib/durum";
import { kaydet } from "@/lib/kayit";
import { belgeKaydet, yuklemeyiOku } from "@/lib/yukleme";

/** Komisyonun imzaladığı kabul formunun taranıp öğrenciye iletilmesi */
export async function POST(istek: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await apiKullanicisi("KOMISYON");
  if (!k) return hataYaniti("Bu işlem için yetkin yok.", 403);
  const { id } = await params;
  if (!uuidMi(id)) return hataYaniti("Başvuru bulunamadı.", 404);
  const y = await yuklemeyiOku(istek);
  if (y instanceof Response) return y;

  const belgeId = await db.$transaction(async (tx) => {
    const b = await tx.stajBasvurusu.findFirst({ where: { id, durum: { in: [...ONAY_SONRASI] } }, select: { ogrenciId: true, tur: true } });
    if (!b) return null;
    await tx.$queryRaw`SELECT 1 FROM staj_basvurusu WHERE id = ${id}::uuid FOR UPDATE`;
    const belgeId = await belgeKaydet(tx, { basvuruId: id, tur: "ONAYLI_KABUL", yukleyenId: k.id, dosya: y });
    await bildir(tx, b.ogrenciId, { baslik: "Onaylı formun hazır", metin: `${TUR_ADI[b.tur]}: komisyonun imzaladığı kabul formunu indirebilirsin.`, baglanti: `/ogrenci/basvuru/${id}` });
    return belgeId;
  }, { timeout: 20_000 });
  if (!belgeId) return hataYaniti("Onaylı form yalnızca onaylanmış başvuruya yüklenebilir.", 409);
  await kaydet(k.id, "Onaylı form yüklendi", belgeId);
  revalidatePath("/komisyon", "layout");
  return Response.json({ tamam: true });
}
