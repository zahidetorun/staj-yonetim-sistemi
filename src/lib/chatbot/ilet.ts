import "server-only";
import { roleBildir } from "../bildirim";
import { db } from "../db";

const GUNLUK_SINIR = 5;

/** Öğrencinin chatbota sorduğu soruyu komisyona iletir. Başarılıysa null, değilse nedeni döner. */
export async function komisyonaIlet(soruId: string, ogrenciId: string): Promise<{ hata: string; kod: 400 | 409 | 429 } | null> {
  if (!/^\d{1,18}$/.test(soruId)) return { hata: "Soru bulunamadı.", kod: 400 };
  const bugunku = await db.chatSorusu.count({ where: { soranId: ogrenciId, durum: { in: ["HOCA_BEKLIYOR", "HOCA_YANITLADI"] }, olusturuldu: { gte: new Date(Date.now() - 86_400_000) } } });
  if (bugunku >= GUNLUK_SINIR) return { hata: `Günde en çok ${GUNLUK_SINIR} soru iletebilirsin. Acilse komisyona e-posta yaz.`, kod: 429 };
  const oldu = await db.$transaction(async (tx) => {
    const { count } = await tx.chatSorusu.updateMany({
      where: { id: BigInt(soruId), soranId: ogrenciId, durum: { in: ["YANITSIZ", "YANITLANDI", "KAPSAM_DISI", "KONTROL_BEKLIYOR"] } }, data: { durum: "HOCA_BEKLIYOR" },
    });
    if (count) await roleBildir(tx, "KOMISYON", { baslik: "Öğrenciden yeni soru", metin: "Bir öğrenci sorusunu komisyona iletti.", baglanti: "/komisyon/sorular" });
    return count;
  });
  return oldu ? null : { hata: "Bu soru zaten iletilmiş.", kod: 409 };
}
