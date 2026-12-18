import { revalidatePath } from "next/cache";
import { apiKullanicisi, hataYaniti, uuidMi } from "@/lib/api";
import { BELGE_ADI, gerekenBelgeler } from "@/lib/basvuru";
import { basvuruDurumu, basvuruOku, duzenlenebilir } from "@/lib/basvuru-kaydi";
import { db } from "@/lib/db";
import { kaydet } from "@/lib/kayit";
import { belgeKaydet, yuklemeyiOku } from "@/lib/yukleme";

const EN_FAZLA_SURUM = 20;

/** Öğrencinin imzalı taramayı yüklemesi */
export async function POST(istek: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await apiKullanicisi("OGRENCI");
  if (!k) return hataYaniti("Oturumun kapanmış. Yeniden giriş yap.", 401);
  const { id } = await params;
  if (!uuidMi(id)) return hataYaniti("Başvuru bulunamadı.", 404);
  const y = await yuklemeyiOku(istek);
  if (y instanceof Response) return y;
  const { tur } = y;
  if (tur !== "EK1" && tur !== "EK1A" && tur !== "EK2") return hataYaniti("Belge türü tanınmadı.", 400);

  const sonuc = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM ogrenci WHERE "kullaniciId" = ${k.id}::uuid FOR UPDATE`;
    const b = await basvuruOku(id, k.id, tx);
    if (!b) return { hata: "Başvuru bulunamadı.", kod: 404 };
    if (!duzenlenebilir(b.durum)) return { hata: "Başvuru komisyona gönderildi; belge değiştirilemez.", kod: 409 };
    if (!gerekenBelgeler(b).includes(tur)) return { hata: "Bu başvuru için bu belge gerekmiyor.", kod: 400 };
    if (!(await basvuruDurumu(b, tx)).bilgilerTamam) return { hata: "Önce başvuru bilgilerini tamamla.", kod: 409 };
    if (b.belgeler.filter((x) => x.tur === tur).length >= EN_FAZLA_SURUM) return { hata: "Bu belge çok fazla kez yüklendi. Komisyona yaz.", kod: 429 };
    return { belgeId: await belgeKaydet(tx, { basvuruId: id, tur, yukleyenId: k.id, dosya: y }) };
  }, { timeout: 20_000 });

  if (sonuc.hata !== undefined) return hataYaniti(sonuc.hata, sonuc.kod);
  await kaydet(k.id, "Belge yüklendi", sonuc.belgeId, BELGE_ADI[tur]);
  revalidatePath("/ogrenci", "layout");
  return Response.json({ tamam: true });
}
