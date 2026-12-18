import type { Metadata } from "next";
import Link from "next/link";
import { KurDugmesi, PushAyari, TelegramBagla } from "@/components/bildirim-ayarlari";
import { Form, Gonder } from "@/components/form";
import { Baslik, Bos, Kabuk } from "@/components/kabuk";
import { okunmamisSayisi, sonBildirimler } from "@/lib/bildirim";
import { gizliOku, postaAyari, vapidAnahtari } from "@/lib/bildirim-kanallari/ayar";
import { rolGerekli } from "@/lib/oturum";
import { ROLLER } from "@/lib/roller";
import { zamanYaz } from "@/lib/tarih";
import { denemeBildirimi, epostaAyarla, okunduYap, telegramKaldir } from "./islemler";

export const metadata: Metadata = { title: "Bildirimler" };

export default async function Bildirimler() {
  const k = await rolGerekli(...ROLLER);
  const [liste, okunmamis, bot, posta, vapid] = await Promise.all([sonBildirimler(k.id, 100), okunmamisSayisi(k.id), gizliOku("TELEGRAM_BOTU"), postaAyari(), vapidAnahtari()]);
  return (
    <Kabuk kullanici={k}>
      <Baslik>Bildirimler</Baslik>
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <section>
          {okunmamis > 0 && <Form eylem={okunduYap} className="mb-5"><Gonder ikincil>Hepsini okundu yap</Gonder></Form>}
          {liste.length ? (
            <ul className="sayfa">
              {liste.map((b) => (
                <li key={b.id} className="grid grid-cols-[0.75rem_minmax(0,1fr)] gap-3 border-b border-cizgi px-5 py-4 last:border-0">
                  <i aria-hidden className={`mt-2 size-2.5 rounded-full ${b.okundu ? "" : "bg-murekkep-acik"}`} />
                  <div className="break-words">
                    <p className="font-semibold">{b.baslik}{!b.okundu && <span className="sr-only"> (okunmadı)</span>}</p>
                    <p>{b.metin}</p>
                    <p className="ipucu">{zamanYaz(b.olusturuldu)}{b.baglanti && <>, <Link className="font-semibold text-lacivert hover:underline" href={b.baglanti}>aç<span className="sr-only">: {b.baslik}</span></Link></>}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : <Bos>Henüz bildirimin yok. Başvurularda bir gelişme olunca burada görünür.</Bos>}
        </section>

        <section className="sayfa p-5">
          <h2 className="text-lg">Nereden haber verelim?</h2>
          <Kanal ad="E-posta" aciklama={posta.adres ? k.eposta : "Sistemde henüz kurulmamış."}>
            {posta.adres && <Form eylem={epostaAyarla.bind(null, !k.epostaBildirimi)}><Gonder ikincil>{k.epostaBildirimi ? "E-postayı kapat" : "E-postayı aç"}</Gonder></Form>}
          </Kanal>
          <Kanal ad="Telegram" aciklama={!bot ? "Sistemde henüz kurulmamış." : k.telegramSohbetId ? "Bağlı. Staj sorularını da oradan sorabilirsin." : "Bildirimler bottan gelir, staj sorularını da oradan sorabilirsin. Mesajlar Telegram'ın sunucularından geçer."}>
            {k.telegramSohbetId ? <Form eylem={telegramKaldir}><Gonder ikincil>Bağlantıyı kaldır</Gonder></Form> : bot && <TelegramBagla />}
          </Kanal>
          <Kanal ad="Bu cihaz" aciklama="Site kapalıyken de bildirim gelir."><PushAyari anahtar={vapid.publicKey} /></Kanal>
          <Kanal ad="Uygulama" aciklama="Siteyi telefonunun ya da bilgisayarının ana ekranına ekle."><KurDugmesi /></Kanal>
          <div className="mt-4 border-t border-cizgi pt-4"><Form eylem={denemeBildirimi} className="grid gap-3"><div><Gonder ikincil>Deneme bildirimi gönder</Gonder></div></Form></div>
        </section>
      </div>
    </Kabuk>
  );
}

const Kanal = ({ ad, aciklama, children }: { ad: string; aciklama: string; children: React.ReactNode }) => (
  <div className="mt-4 border-t border-cizgi pt-4 first-of-type:border-0 first-of-type:pt-0">
    <h3>{ad}</h3>
    <p className="ipucu mb-3 break-words">{aciklama}</p>
    {children}
  </div>
);
