import "server-only";
import { db } from "./db";
import { istekIp } from "./oturum";

/** KVKK erişim kaydı. Ayrıntıya kişisel veri (TC, telefon vb.) yazılmaz. */
export async function kaydet(kullaniciId: string | null, islem: string, hedef?: string, ayrinti?: string) {
  await db.erisimKaydi.create({ data: { kullaniciId, islem, hedef, ayrinti, ip: await istekIp() } });
}
