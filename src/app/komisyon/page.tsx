import type { Metadata } from "next";
import Link from "next/link";
import { BasvuruTablosu, basvuruIliskileri, denetimBayragi } from "@/components/basvuru-tablosu";
import { Afis, Bos, Kabuk, SayiKarti } from "@/components/kabuk";
import { KartResmi } from "@/components/resim";
import { IkiSutun, YanSutun } from "@/components/yan";
import { db } from "@/lib/db";
import { gonderilebilirler } from "@/lib/gonderim";
import { rolGerekli } from "@/lib/oturum";

export const metadata: Metadata = { title: "Ana sayfa" };

export default async function KomisyonPaneli() {
  const k = await rolGerekli("KOMISYON");
  const [inceleme, gonderilecek, teslim, siradaki] = await Promise.all([
    db.stajBasvurusu.count({ where: { durum: "KOMISYONDA" } }),
    db.stajBasvurusu.count({ where: gonderilebilirler() }),
    db.stajBasvurusu.count({ where: { durum: "DEGERLENDIRMEDE" } }),
    db.stajBasvurusu.findMany({ where: { durum: "KOMISYONDA" }, include: { ...basvuruIliskileri, ...denetimBayragi }, orderBy: { gonderildi: "asc" }, take: 5 }),
  ]);
  return (
    <Kabuk kullanici={k}>
      <Afis ad={k.ad} metin={inceleme ? `${inceleme} başvuru incelemeni bekliyor.` : "Bekleyen başvuru yok."} />
      <IkiSutun>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-8">
          <section>
            <h2 className="mb-3 text-lg">Başvurular</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SayiKarti resim={<KartResmi tur="belge" />} deger={String(inceleme)} ad="İnceleme bekleyen" href="/komisyon/basvurular" vurgulu={inceleme > 0} />
              <SayiKarti resim={<KartResmi tur="onay" />} deger={String(gonderilecek)} ad="Büroya gönderilecek" href="/komisyon/gonderim" />
              <SayiKarti resim={<KartResmi tur="gun" />} deger={String(teslim)} ad="Değerlendirilecek defter" href="/komisyon/basvurular?gorunum=teslim" vurgulu={teslim > 0} />
            </div>
          </section>
          <section>
            <div className="mb-3 flex items-baseline justify-between"><h2 className="text-lg">Sırada bekleyenler</h2><Link href="/komisyon/basvurular" className="font-semibold text-lacivert hover:underline">Tümünü gör</Link></div>
            {siradaki.length ? <BasvuruTablosu satirlar={siradaki} sutun="denetim" ayrintiYolu="/komisyon/basvuru" /> : <Bos>İncelenecek başvuru kalmadı.</Bos>}
          </section>
        </div>
        <YanSutun kullaniciId={k.id} />
      </IkiSutun>
    </Kabuk>
  );
}
