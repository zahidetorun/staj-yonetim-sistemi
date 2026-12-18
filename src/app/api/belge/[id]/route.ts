import { apiKullanicisi, dosyaYaniti, hataYaniti, uuidMi } from "@/lib/api";
import { BELGE_ADI } from "@/lib/basvuru";
import { db } from "@/lib/db";
import { kaydet } from "@/lib/kayit";
import { dosyaCoz } from "@/lib/sifreleme";

/** Yüklenmiş belgeyi açar: öğrenci yalnızca kendisininkini, komisyon hepsini görür. Her açılış kaydedilir. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const k = await apiKullanicisi("OGRENCI", "KOMISYON");
  if (!k) return hataYaniti("Bu belgeyi görme yetkin yok.", 403);
  const { id } = await params;
  const b = uuidMi(id)
    ? await db.belge.findFirst({
        // Sicil fişi gizlidir; öğrenciye hiçbir koşulda açılmaz. Taslaktaki belgeyi komisyon görmez.
        where: {
          id,
          ...(k.rol === "OGRENCI" ? { tur: { not: "SICIL_FISI" }, basvuru: { ogrenciId: k.id } } : { basvuru: { durum: { not: "TASLAK" } } }),
        },
        include: { icerik: true },
      })
    : null;
  if (!b?.icerik) return hataYaniti("Belge bulunamadı.", 404);
  await kaydet(k.id, "Belge açıldı", b.id, BELGE_ADI[b.tur]);
  return dosyaYaniti(dosyaCoz(b.icerik.veriSifreli, b.id), b.mimeTuru, b.dosyaAdi, false);
}
