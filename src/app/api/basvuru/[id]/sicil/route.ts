import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiKullanicisi, hataYaniti, uuidMi } from "@/lib/api";
import { bildir } from "@/lib/bildirim";
import { db } from "@/lib/db";
import { TUR_ADI } from "@/lib/durum";
import { kaydet } from "@/lib/kayit";
import { bugun, dbTarihi, gunGecerli } from "@/lib/tarih";
import { belgeKaydet, yuklemeyiOku } from "@/lib/yukleme";

const not = z.coerce.number("Beş ölçütün de notunu seç.").int().min(1, "Beş ölçütün de notunu seç.").max(4);
const sema = z.object({
  teslimAlindi: z.string().refine((g) => gunGecerli(g) && g >= "2000-01-01" && g <= bugun(), "Teslim tarihi bugün ya da daha önce olmalı."),
  devam: not, sorumluluk: not, isiVaktindeYapma: not, grupCalismasi: not, kendiniGelistirme: not,
});

/** Kapalı zarfla gelen sicil fişinin taranıp arşivlenmesi */
export async function POST(istek: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await apiKullanicisi("KOMISYON");
  if (!k) return hataYaniti("Bu işlem için yetkin yok.", 403);
  const { id } = await params;
  if (!uuidMi(id)) return hataYaniti("Başvuru bulunamadı.", 404);
  const y = await yuklemeyiOku(istek);
  if (y instanceof Response) return y;
  const s = sema.safeParse(Object.fromEntries([...y.form].filter(([, d]) => typeof d === "string")));
  if (!s.success) return hataYaniti(s.error.issues[0].message, 400);
  const veri = { ...s.data, teslimAlindi: dbTarihi(s.data.teslimAlindi), arsivleyenId: k.id };

  const belgeId = await db.$transaction(async (tx) => {
    // Defter teslim edilmeden sicil fişi kabul edilmez.
    const [b] = await tx.$queryRaw<{ ogrenciId: string; tur: keyof typeof TUR_ADI }[]>`
      SELECT "ogrenciId", tur FROM staj_basvurusu WHERE id = ${id}::uuid AND durum = 'DEGERLENDIRMEDE' FOR UPDATE`;
    if (!b) return null;
    const ilk = !(await tx.sicilFisi.findUnique({ where: { basvuruId: id }, select: { basvuruId: true } }));
    await tx.sicilFisi.upsert({ where: { basvuruId: id }, create: { ...veri, basvuruId: id }, update: veri });
    if (ilk) await bildir(tx, b.ogrenciId, { baslik: "Sicil fişin teslim alındı", metin: `${TUR_ADI[b.tur]}: komisyon stajını değerlendiriyor.`, baglanti: `/ogrenci/basvuru/${id}` });
    return belgeKaydet(tx, { basvuruId: id, tur: "SICIL_FISI", yukleyenId: k.id, dosya: y });
  }, { timeout: 20_000 });
  if (!belgeId) return hataYaniti("Sicil fişi ancak öğrenci defterini teslim ettikten sonra arşivlenebilir.", 409);
  await kaydet(k.id, "Sicil fişi arşivlendi", belgeId);
  revalidatePath("/komisyon", "layout");
  return Response.json({ tamam: true });
}
