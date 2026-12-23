import type { Metadata } from "next";
import { Form, Gonder } from "@/components/form";
import { Baslik, Bos, Kabuk } from "@/components/kabuk";
import { SssYonetimi } from "@/components/sss-yonetimi";
import { soruYanitla } from "@/lib/chatbot/sss-islemleri";
import { db } from "@/lib/db";
import { rolGerekli } from "@/lib/oturum";
import { zamanYaz } from "@/lib/tarih";

export const metadata: Metadata = { title: "Öğrenci soruları" };

export default async function Sorular() {
  const k = await rolGerekli("KOMISYON");
  const gunler30 = new Date(Date.now() - 30 * 86_400_000);
  const [bekleyenler, sayilar] = await Promise.all([
    db.chatSorusu.findMany({ where: { durum: { in: ["HOCA_BEKLIYOR", "KONTROL_BEKLIYOR"] } }, orderBy: { id: "asc" }, take: 100, include: { soran: { select: { ad: true, soyad: true } } } }),
    db.chatSorusu.groupBy({ by: ["durum"], where: { olusturuldu: { gte: gunler30 } }, _count: true }),
  ]);
  const bekleyen = bekleyenler.filter((s) => s.durum === "HOCA_BEKLIYOR");
  const kontrol = bekleyenler.filter((s) => s.durum === "KONTROL_BEKLIYOR");
  const toplam = sayilar.reduce((t, s) => t + s._count, 0);
  const yanitlanan = sayilar.find((s) => s.durum === "YANITLANDI")?._count ?? 0;
  return (
    <Kabuk kullanici={k}>
      <Baslik aciklama={toplam ? `Chatbota son 30 günde ${toplam} soru soruldu, ${yanitlanan} tanesini doğrudan yanıtladı.` : "Chatbotun yanıtlayamadığı sorular buraya düşer."}>Öğrenci soruları</Baslik>
      <section className="mb-12">
        <h2 className="mb-4 text-xl">Yanıt bekleyenler</h2>
        {bekleyen.length ? (
          <div className="grid gap-4">
            {bekleyen.map((s) => (
              <article key={String(s.id)} className="sayfa p-5 sm:p-6">
                <p className="text-lg font-semibold break-words">{s.soru}</p>
                <p className="ipucu">{s.soran ? `${s.soran.ad} ${s.soran.soyad}, ` : ""}{zamanYaz(s.olusturuldu)}</p>
                {s.yanit && <p className="mt-2 border-l-4 border-fosfor pl-3"><strong>{s.yapayZeka ? "Yapay zekâ" : "Chatbot"} şunu demişti:</strong> {s.yanit}</p>}
                <Form eylem={soruYanitla.bind(null, String(s.id))} className="mt-4 grid max-w-2xl gap-4">
                  <label className="alan"><span>Yanıtın</span><textarea className="girdi" name="yanit" rows={3} required maxLength={2000} /></label>
                  <label className="alan"><span>Yayımlanacak genel soru</span><input className="girdi" name="genel" defaultValue={s.soru} maxLength={300} /><span className="ipucu">Öğrenciye özel ayrıntıları çıkar. Bu soru ve yanıtı herkes görür; kimin sorduğu yazmaz.</span></label>
                  <label className="flex items-center gap-2.5"><input type="checkbox" name="ogret" defaultChecked className="size-4.5 accent-lacivert" />Soru cevap sayfasında yayımla</label>
                  <div><Gonder>Yanıtı gönder</Gonder></div>
                </Form>
              </article>
            ))}
          </div>
        ) : <Bos>Yanıt bekleyen soru yok.</Bos>}
      </section>
      {kontrol.length > 0 && (
        <section className="mb-12">
          <h2 className="mb-1 text-xl">Yapay zekânın yanıtladıkları</h2>
          <p className="mb-4 text-soluk">Doğruysa olduğu gibi onayla, değilse düzelt. Öğrenciye ikisinde de bildirim gider.</p>
          <div className="grid gap-4">
            {kontrol.map((s) => (
              <article key={String(s.id)} className="sayfa p-5 sm:p-6">
                <p className="text-lg font-semibold break-words">{s.soru}</p>
                <p className="ipucu">{zamanYaz(s.olusturuldu)}{s.kaynak && `. Dayandığı belge: ${s.kaynak}`}</p>
                <Form eylem={soruYanitla.bind(null, String(s.id))} className="mt-4 grid max-w-2xl gap-4">
                  <label className="alan"><span>Yanıt</span><textarea className="girdi" name="yanit" rows={4} required maxLength={2000} defaultValue={s.yanit ?? ""} /></label>
                  <label className="alan"><span>Yayımlanacak genel soru</span><input className="girdi" name="genel" defaultValue={s.soru} maxLength={300} /></label>
                  <label className="flex items-center gap-2.5"><input type="checkbox" name="ogret" defaultChecked className="size-4.5 accent-lacivert" />Soru cevap sayfasında yayımla</label>
                  <div><Gonder>Onayla</Gonder></div>
                </Form>
              </article>
            ))}
          </div>
        </section>
      )}
      <section>
        <h2 className="mb-4 text-xl">Soru cevap sayfasındaki sorular</h2>
        <SssYonetimi />
      </section>
    </Kabuk>
  );
}
