import { revalidatePath } from "next/cache";
import { apiKullanicisi, hataYaniti, uuidMi } from "@/lib/api";
import { after } from "next/server";
import { BELGE_ADI, ekBelgeler, gerekenBelgeler, kapsamda } from "@/lib/basvuru";
import { basvuruDurumu, basvuruOku, duzenlenebilir } from "@/lib/basvuru-kaydi";
import { db } from "@/lib/db";
import { gorselModelAyarli } from "@/lib/denetim/gorsel-model";
import { onKontrolleriIsle } from "@/lib/denetim/on-kontrol";
import { kaydet } from "@/lib/kayit";
import { belgeKaydet, yuklemeyiOku } from "@/lib/yukleme";

const EN_FAZLA_SURUM = 20;

/** Öğrencinin imzalı taramayı ya da dönem içi stajda istenen ders belgesini yüklemesi */
export async function POST(istek: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await apiKullanicisi("OGRENCI");
  if (!k) return hataYaniti("Oturumun kapanmış. Yeniden giriş yap.", 401);
  const { id } = await params;
  if (!uuidMi(id)) return hataYaniti("Başvuru bulunamadı.", 404);
  const y = await yuklemeyiOku(istek);
  if (y instanceof Response) return y;
  const { tur } = y;
  const ekBelge = tur === "DERS_PROGRAMI" || tur === "TRANSKRIPT";
  if (tur !== "EK1" && tur !== "EK1A" && tur !== "EK2" && !ekBelge) return hataYaniti("Belge türü tanınmadı.", 400);
  if (ekBelge && y.mime !== "application/pdf") return hataYaniti("Bu belgeyi PDF olarak yükle.", 400);

  const sonuc = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM ogrenci WHERE "kullaniciId" = ${k.id}::uuid FOR UPDATE`;
    const b = await basvuruOku(id, k.id, tx);
    if (!b) return { hata: "Başvuru bulunamadı.", kod: 404 };
    if (!duzenlenebilir(b.durum)) return { hata: "Başvuru komisyona gönderildi; belge değiştirilemez.", kod: 409 };
    if (!(ekBelge ? ekBelgeler(b).includes(tur) : gerekenBelgeler(b).includes(tur))) return { hata: "Bu başvuru için bu belge gerekmiyor.", kod: 400 };
    // Komisyon düzeltmeyi başka bir bölümde istediyse geçerli belge değiştirilemez.
    if (b.durum === "DUZELTME_GEREKLI" && !kapsamda(b.duzeltmeKapsami, ekBelge ? "dersbelge" : "form") && b.belgeler.some((x) => x.tur === tur && x.gecerli))
      return { hata: "Komisyon bu belgede düzeltme istemedi; değiştiremezsin.", kod: 409 };
    if (!ekBelge && !(await basvuruDurumu(b, tx)).bilgilerTamam) return { hata: "Önce başvuru bilgilerini tamamla.", kod: 409 };
    if (b.belgeler.filter((x) => x.tur === tur).length >= EN_FAZLA_SURUM) return { hata: "Bu belge çok fazla kez yüklendi. Komisyona yaz.", kod: 429 };
    const belgeId = await belgeKaydet(tx, { basvuruId: id, tur, yukleyenId: k.id, dosya: y });
    if ((tur === "EK1" || tur === "EK1A") && gorselModelAyarli()) await tx.onKontrol.create({ data: { belgeId } });
    return { belgeId };
  }, { timeout: 20_000 });

  if (sonuc.hata !== undefined) return hataYaniti(sonuc.hata, sonuc.kod);
  await kaydet(k.id, "Belge yüklendi", sonuc.belgeId, BELGE_ADI[tur]);
  revalidatePath("/ogrenci", "layout");
  after(() => onKontrolleriIsle());
  return Response.json({ tamam: true });
}
