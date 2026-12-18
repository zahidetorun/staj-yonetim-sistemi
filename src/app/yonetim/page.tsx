import type { Metadata } from "next";
import { Afis, SayiKarti } from "@/components/kabuk";
import { KartResmi } from "@/components/resim";
import { IkiSutun, YanSutun } from "@/components/yan";
import { db } from "@/lib/db";
import { rolGerekli } from "@/lib/oturum";
import { bugun, dbTarihi, zamanYaz } from "@/lib/tarih";

export const metadata: Metadata = { title: "Ana sayfa" };

export default async function Yonetim() {
  const k = await rolGerekli("YONETICI");
  const [kullanici, kural, tarih, kayitlar, denetimHatasi] = await Promise.all([
    db.kullanici.count({ where: { aktif: true } }),
    db.denetimKurali.count({ where: { aktif: true } }),
    db.takvimOlayi.count({ where: { bitis: { gte: dbTarihi(bugun()) } } }),
    db.erisimKaydi.findMany({ orderBy: { id: "desc" }, take: 6, include: { kullanici: { select: { ad: true, soyad: true } } } }),
    db.belgeDenetimi.count({ where: { durum: "HATA", olusturuldu: { gte: new Date(Date.now() - 7 * 86_400_000) } } }),
  ]);
  return (
    <>
      <Afis ad={k.ad} metin={denetimHatasi ? `Son 7 günde ${denetimHatasi} belge denetlenemedi. Belge okuma servisini kontrol et.` : "Kullanıcıları, staj kurallarını ve takvimi buradan yönet."} />
      <IkiSutun>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-8">
          <section>
            <h2 className="mb-3 text-lg">Sistem</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SayiKarti resim={<KartResmi tur="belge" />} deger={String(kullanici)} ad="Açık hesap" href="/yonetim/kullanicilar" vurgulu />
              <SayiKarti resim={<KartResmi tur="onay" />} deger={String(kural)} ad="Etkin denetim kuralı" href="/yonetim/denetim" />
              <SayiKarti resim={<KartResmi tur="tarih" />} deger={String(tarih)} ad="Takvimde ileri tarih" href="/yonetim/takvim" />
            </div>
          </section>
          <section>
            <h2 className="mb-3 text-lg">Son işlemler</h2>
            <ul className="sayfa">
              {kayitlar.map((x) => (
                <li key={x.id} className="flex flex-wrap justify-between gap-x-6 border-b border-cizgi px-5 py-3 last:border-0"><span><span className="font-semibold">{x.islem}</span>{x.kullanici && `, ${x.kullanici.ad} ${x.kullanici.soyad}`}</span><span className="ipucu">{zamanYaz(x.zaman)}</span></li>
              ))}
            </ul>
          </section>
        </div>
        <YanSutun kullaniciId={k.id} />
      </IkiSutun>
    </>
  );
}
