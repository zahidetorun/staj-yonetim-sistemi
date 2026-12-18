import { revalidatePath } from "next/cache";
import { apiKullanicisi, hataYaniti, uuidMi } from "@/lib/api";
import { db } from "@/lib/db";
import { EN_BUYUK_DEFTER } from "@/lib/dosya";
import { kaydet } from "@/lib/kayit";
import { belgeKaydet, yuklemeyiOku } from "@/lib/yukleme";

/** Öğrencinin taranmış staj defterini (tek PDF) yüklemesi */
export async function POST(istek: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await apiKullanicisi("OGRENCI");
  if (!k) return hataYaniti("Oturumun kapanmış. Yeniden giriş yap.", 401);
  const { id } = await params;
  if (!uuidMi(id)) return hataYaniti("Başvuru bulunamadı.", 404);
  const y = await yuklemeyiOku(istek, EN_BUYUK_DEFTER);
  if (y instanceof Response) return y;
  if (y.mime !== "application/pdf") return hataYaniti("Defterin bütün sayfalarını tek bir PDF yap ve onu yükle.", 400);

  const belgeId = await db.$transaction(async (tx) => {
    const [b] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM staj_basvurusu WHERE id = ${id}::uuid AND "ogrenciId" = ${k.id}::uuid AND durum = 'TESLIM_BEKLENIYOR' FOR UPDATE`;
    if (!b) return null;
    return belgeKaydet(tx, { basvuruId: id, tur: "STAJ_DEFTERI", yukleyenId: k.id, dosya: y });
  }, { timeout: 60_000 });
  if (!belgeId) return hataYaniti("Defter yalnızca staj bitince ve teslim edilmeden önce yüklenebilir.", 409);
  await kaydet(k.id, "Staj defteri yüklendi", belgeId);
  revalidatePath("/ogrenci", "layout");
  return Response.json({ tamam: true });
}
