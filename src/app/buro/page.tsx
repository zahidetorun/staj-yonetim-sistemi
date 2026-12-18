import type { Metadata } from "next";
import { BasvuruTablosu, basvuruIliskileri } from "@/components/basvuru-tablosu";
import { Form, Gonder } from "@/components/form";
import { Afis, Bos, Kabuk } from "@/components/kabuk";
import { IkiSutun, YanSutun } from "@/components/yan";
import { db } from "@/lib/db";
import { rolGerekli } from "@/lib/oturum";
import { zamanYaz } from "@/lib/tarih";
import { sgkTamamla } from "./islemler";

export const metadata: Metadata = { title: "Ana sayfa" };

export default async function BuroPaneli() {
  const k = await rolGerekli("BURO");
  const [satirlar, listeler] = await Promise.all([
    db.stajBasvurusu.findMany({ where: { durum: "BUROYA_ILETILDI" }, include: basvuruIliskileri, orderBy: { baslangic: "asc" }, take: 300 }),
    db.topluGonderim.findMany({ where: { gonderildi: { not: null } }, orderBy: { gonderildi: "desc" }, take: 10 }),
  ]);
  return (
    <Kabuk kullanici={k}>
      <Afis ad={k.ad} metin={satirlar.length ? `${satirlar.length} öğrenci SGK girişini bekliyor.` : "SGK girişi bekleyen öğrenci yok."} />
      <IkiSutun>
        <section className="min-w-0">
          <h2 className="mb-1 text-lg">SGK girişi bekleyenler</h2>
          <p className="mb-4 text-soluk">Stajı en yakın olan en üstte. Girişini yaptıklarını işaretle; öğrenciye haber gider.</p>
          <Form eylem={sgkTamamla} className="grid gap-5">
            {satirlar.length ? (
              <>
                <BasvuruTablosu satirlar={satirlar} sutun="tarih" secilebilir={() => true} />
                <div><Gonder>Seçilenlerin girişi yapıldı</Gonder></div>
              </>
            ) : <Bos>Bekleyen öğrenci yok. Komisyon yeni liste gönderince burada görünür.</Bos>}
          </Form>
        </section>
        <YanSutun kullaniciId={k.id}>
          <section>
            <h2 className="mb-3 text-lg">Gelen listeler</h2>
            <ul className="sayfa grid gap-3 p-5">
              {listeler.length === 0 && <li className="text-soluk">Henüz liste gelmedi.</li>}
              {listeler.map((l) => <li key={l.id}><a className="font-semibold text-lacivert hover:underline" href={`/api/gonderim/${l.id}`} download>{l.ogrenciSayisi} öğrencilik Excel&apos;i indir</a><span className="ipucu block">{zamanYaz(l.gonderildi!)}</span></li>)}
            </ul>
          </section>
        </YanSutun>
      </IkiSutun>
    </Kabuk>
  );
}
