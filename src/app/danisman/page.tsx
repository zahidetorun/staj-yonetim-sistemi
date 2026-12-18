import type { Metadata } from "next";
import { BasvuruTablosu, basvuruIliskileri } from "@/components/basvuru-tablosu";
import { Form, Gonder } from "@/components/form";
import { Afis, Bos, Kabuk, SayiKarti } from "@/components/kabuk";
import { KartResmi } from "@/components/resim";
import { IkiSutun, YanSutun } from "@/components/yan";
import { db } from "@/lib/db";
import { rolGerekli } from "@/lib/oturum";
import { obsIsaretle } from "./islemler";

export const metadata: Metadata = { title: "Ana sayfa" };

export default async function DanismanPaneli() {
  const k = await rolGerekli("DANISMAN");
  const [satirlar, ogrenci, suren, girilen] = await Promise.all([
    db.stajBasvurusu.findMany({ where: { durum: "KABUL", obsGirildi: null, ogrenci: { danismanId: k.id } }, include: basvuruIliskileri, orderBy: { bitis: "asc" } }),
    db.ogrenci.count({ where: { danismanId: k.id } }),
    db.stajBasvurusu.count({ where: { ogrenci: { danismanId: k.id }, durum: { notIn: ["KABUL", "RED", "IPTAL", "TASLAK"] } } }),
    db.stajBasvurusu.findMany({ where: { durum: "KABUL", obsGirildi: { not: null }, ogrenci: { danismanId: k.id } }, include: basvuruIliskileri, orderBy: { obsGirildi: "desc" }, take: 100 }),
  ]);
  return (
    <Kabuk kullanici={k}>
      <Afis ad={k.ad} metin="Danışmanı olduğun öğrencilerin staj sonuçlarını buradan izle." />
      <IkiSutun>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-8">
          <section>
            <h2 className="mb-3 text-lg">Öğrencilerim</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <SayiKarti resim={<KartResmi tur="onay" />} deger={String(satirlar.length)} ad="Not girilecek staj" vurgulu={satirlar.length > 0} />
              <SayiKarti resim={<KartResmi tur="belge" />} deger={String(suren)} ad="Süren başvuru" />
              <SayiKarti resim={<KartResmi tur="gun" />} deger={String(ogrenci)} ad="Danışmanı olduğun öğrenci" />
            </div>
          </section>
          <section>
            <h2 className="mb-1 text-lg">Not girilecek stajlar</h2>
            <p className="mb-4 text-soluk">Komisyonun kabul ettiği stajlar. Notu OBS&apos;ye girince işaretle; listeden düşer.</p>
            <Form eylem={obsIsaretle.bind(null, true)} className="grid gap-5">
              {satirlar.length ? (
                <>
                  <BasvuruTablosu satirlar={satirlar} sutun="tarih" secilebilir={() => true} />
                  <div className="flex flex-wrap gap-3"><Gonder>Seçilenler OBS&apos;ye girildi</Gonder><a className="dugme dugme-ikincil" href="/api/danisman/liste" download>Listeyi Excel indir</a></div>
                </>
              ) : <Bos>Not girilecek staj yok. Komisyon bir stajı kabul edince burada görünür.</Bos>}
            </Form>
          </section>
          {girilen.length > 0 && (
            <details>
              <summary className="cursor-pointer text-lg font-semibold">Girilenler ({girilen.length})</summary>
              <Form eylem={obsIsaretle.bind(null, false)} className="mt-4 grid gap-5">
                <BasvuruTablosu satirlar={girilen} sutun="tarih" secilebilir={() => true} />
                <div><Gonder ikincil>Seçilenlerin işaretini geri al</Gonder></div>
              </Form>
            </details>
          )}
        </div>
        <YanSutun kullaniciId={k.id} />
      </IkiSutun>
    </Kabuk>
  );
}
