import "server-only";
import nodemailer from "nodemailer";
import { postaAyari } from "./bildirim-kanallari/ayar";
import { KaliciHata } from "./bildirim-kanallari/hata";
import { ornekAdres, yerelSunucu } from "./bildirim-kanallari/kurallar";

type Ek = { ad: string; icerik: Uint8Array };

/** SMTP adresi örneği: smtp://posta:1025 ya da smtps://kullanici:sifre@sunucu:465 */
export async function postaGonder(g: { kime: string; konu: string; metin: string; yanitAdresi?: string; ekler?: Ek[] }) {
  const { adres, gonderen } = await postaAyari();
  if (!adres) throw new KaliciHata("E-posta sunucusu tanımlı değil.");
  // Gerçek sunucuya bağlanıldığında deneme hesaplarının olmayan adreslerine posta çıkmaz.
  if (ornekAdres(g.kime) && !yerelSunucu(adres)) throw new KaliciHata("Alıcı bir örnek adres (.test); gerçek posta sunucusuyla gönderilmez.");
  const tasiyici = nodemailer.createTransport(adres, { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000 } as object);
  try {
    await tasiyici.sendMail({
      from: gonderen, to: g.kime, subject: g.konu, text: g.metin, replyTo: g.yanitAdresi,
      attachments: g.ekler?.map((e) => ({ filename: e.ad, content: Buffer.from(e.icerik) })),
    });
  } finally {
    tasiyici.close();
  }
}
