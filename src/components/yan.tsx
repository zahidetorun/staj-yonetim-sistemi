import Link from "next/link";
import { sonBildirimler } from "@/lib/bildirim";
import { db } from "@/lib/db";
import { bugun, dbTarihi, gunden, kisaTarih, zamanYaz } from "@/lib/tarih";

/** Ana sayfaların sağ sütunu: son bildirimler ve yaklaşan tarihler */
export async function YanSutun({ kullaniciId, children }: { kullaniciId: string; children?: React.ReactNode }) {
  const [bildirimler, tarihler] = await Promise.all([
    sonBildirimler(kullaniciId, 3),
    db.takvimOlayi.findMany({ where: { baslangic: { gte: dbTarihi(bugun()) }, tur: { not: "YARIM_GUN" } }, orderBy: { baslangic: "asc" }, take: 4 }),
  ]);
  return (
    <div className="grid content-start gap-8">
      {children}
      <section>
        <div className="mb-3 flex items-baseline justify-between"><h2 className="text-lg">Bildirimler</h2><Link href="/bildirimler" className="font-semibold text-lacivert hover:underline">Tümünü gör</Link></div>
        <div className="sayfa grid gap-4 p-5">
          {bildirimler.length === 0 && <p className="text-soluk">Henüz bildirim yok.</p>}
          {bildirimler.map((b) => (
            <div key={b.id}>
              <p className="font-semibold">{b.baslik}</p>
              <p className="text-soluk">{b.metin}</p>
              <p className="ipucu">{zamanYaz(b.olusturuldu)}{b.baglanti && <>, <Link href={b.baglanti} className="font-semibold text-lacivert hover:underline">aç<span className="sr-only">: {b.baslik}</span></Link></>}</p>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg">Yaklaşan tarihler</h2>
        <ul className="sayfa grid gap-3 p-5">
          {tarihler.length === 0 && <li className="text-soluk">Takvimde yaklaşan tarih yok.</li>}
          {tarihler.map((t) => (
            <li key={t.id} className="grid grid-cols-[4.2rem_1fr] gap-2"><span className="font-semibold whitespace-nowrap text-lacivert">{kisaTarih(gunden(t.baslangic))}</span><span>{t.ad}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export const IkiSutun = ({ children }: { children: React.ReactNode }) => <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_17.5rem]">{children}</div>;
