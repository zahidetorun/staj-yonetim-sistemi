import type { Metadata } from "next";
import { BasvuruTablosu, basvuruIliskileri } from "@/components/basvuru-tablosu";
import { Form, Gonder } from "@/components/form";
import { Baslik, Bos, Kabuk } from "@/components/kabuk";
import { ayarlar } from "@/lib/ayarlar";
import { db } from "@/lib/db";
import { gonderilebilirler } from "@/lib/gonderim";
import { buroSonGunu } from "@/lib/isgunu";
import { rolGerekli } from "@/lib/oturum";
import { bugun, gunden, uzunTarih, zamanYaz } from "@/lib/tarih";
import { buroyaGonder } from "../islemler";

export const metadata: Metadata = { title: "Büroya gönder" };

export default async function Gonderim() {
  const k = await rolGerekli("KOMISYON");
  const [satirlar, gecmis, ayar] = await Promise.all([
    db.stajBasvurusu.findMany({ where: gonderilebilirler(), include: basvuruIliskileri, orderBy: { baslangic: "asc" }, take: 200 }),
    db.topluGonderim.findMany({ orderBy: { olusturuldu: "desc" }, take: 20, include: { gonderen: { select: { ad: true, soyad: true } } } }),
    ayarlar(),
  ]);
  const alici = ayar.get("buro.eposta");
  const son = satirlar.flatMap((b) => (b.baslangic ? [buroSonGunu(gunden(b.baslangic))] : [])).sort()[0];
  return (
    <Kabuk kullanici={k}>
      <Baslik aciklama={<>Onaylı öğrencilerin EK-3 listesi <strong className="text-murekkep">{alici}</strong> adresine Excel olarak gider. Stajı en yakın olan en üstte.</>}>Büroya gönder</Baslik>
      {son && <p className={`mb-5 max-w-2xl border-l-4 pl-3 ${son <= bugun() ? "border-kase" : "border-fosfor"}`}>Büro, pazartesi başlayacak stajların listesini en geç bir önceki çarşamba ister. Bu liste için son gün <strong>{uzunTarih(son)}</strong>{son < bugun() && "; süre geçti, büroyu ayrıca ara"}.</p>}
      {/* Form hep yerinde durur; liste boşalınca da gönderim sonucu görünür. */}
      <Form eylem={buroyaGonder} className="grid gap-5">
        {satirlar.length ? (
          <>
            <BasvuruTablosu satirlar={satirlar} ayrintiYolu="/komisyon/basvuru" secilebilir={() => true} />
            <div><Gonder onay={`Seçtiğin öğrencilerin listesi ${alici} adresine gönderilsin mi? Listede TC kimlik numaraları bulunur.`}>Seçilenleri büroya gönder</Gonder></div>
          </>
        ) : <Bos>Gönderilecek onaylı başvuru yok.</Bos>}
      </Form>
      {gecmis.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-xl">Önceki gönderimler</h2>
          <div className="sayfa overflow-x-auto">
            <table className="tablo">
              <thead><tr><th scope="col">Zaman</th><th scope="col">Gönderen</th><th scope="col">Alıcı</th><th scope="col">Sonuç</th></tr></thead>
              <tbody>
                {gecmis.map((g) => (
                  <tr key={g.id}>
                    <td className="whitespace-nowrap">{zamanYaz(g.olusturuldu)}</td>
                    <td>{g.gonderen.ad} {g.gonderen.soyad}</td>
                    <td className="break-all">{g.aliciEposta}</td>
                    <td>{g.gonderildi ? <>{g.ogrenciSayisi} öğrenci gönderildi. <a className="bag font-semibold text-lacivert" href={`/api/gonderim/${g.id}`} download>Excel&apos;i indir</a></> : <span className="text-kase">{g.hata ? "Gönderilemedi" : "Yarım kaldı"}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </Kabuk>
  );
}
