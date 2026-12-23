import { olayDegistir, olayEkle, olaySil } from "@/app/yonetim/islemler";
import type { TakvimTuru } from "@/lib/isgunu";
import { db } from "@/lib/db";
import { gunden, uzunTarih } from "@/lib/tarih";
import { Form, Gonder } from "./form";
import { Baslik, Bos } from "./kabuk";

const TURLER: Record<TakvimTuru, string> = {
  RESMI_TATIL: "Resmî tatil", YARIM_GUN: "Yarım gün (arife)", SINAV: "Sınav", DERS_DONEMI: "Ders dönemi", YAZ_OKULU: "Yaz okulu",
};

/** Tatiller, sınavlar ve dönemler yıl yıl; komisyon ve yönetici düzenler. */
export async function TakvimYonetimi() {
  const olaylar = await db.takvimOlayi.findMany({ orderBy: { baslangic: "asc" } });
  const yillar = Object.entries(Object.groupBy(olaylar, (o) => gunden(o.baslangic).slice(0, 4))).sort(([a], [b]) => b.localeCompare(a));
  return (
    <>
      <Baslik aciklama="İşgünü hesabı ve sınav çakışması bu listeye göre yapılır. Ramazan ve Kurban Bayramı her yıl değişir; yeni yılın tatillerini ve akademik takvimini ekle.">Takvim ve tatiller</Baslik>
      <details className="sayfa mb-6 p-5">
        <summary className="cursor-pointer text-lg font-semibold">Takvime ekle</summary>
        <Form temizle eylem={olayEkle} className="mt-5 grid gap-4 sm:grid-cols-2"><Alanlar /><div className="col-span-full"><Gonder>Takvime ekle</Gonder></div></Form>
      </details>
      {!olaylar.length && <Bos>Takvim boş. Tatilleri ve sınavları eklemeden işgünü hesabı doğru çıkmaz.</Bos>}
      {yillar.map(([yil, liste]) => (
        <section key={yil} className="mb-8">
          <h2 className="mb-3 text-xl">{yil}</h2>
          <ul className="sayfa">
            {liste!.map((o) => {
              const [b, s] = [gunden(o.baslangic), gunden(o.bitis)];
              return (
                <li key={o.id} className="border-b border-cizgi last:border-0">
                  <details className="px-5 py-3.5">
                    <summary className="cursor-pointer"><span className="font-semibold">{o.ad}</span> <span className="text-soluk">{TURLER[o.tur]}, {b === s ? uzunTarih(b) : `${uzunTarih(b)} - ${uzunTarih(s)}`}</span></summary>
                    <Form eylem={olayDegistir.bind(null, o.id)} className="mt-4 grid gap-4 sm:grid-cols-2"><Alanlar ad={o.ad} tur={o.tur} baslangic={b} bitis={s} /><div className="col-span-full"><Gonder>Değişikliği kaydet</Gonder></div></Form>
                    <Form eylem={olaySil.bind(null, o.id)} className="mt-3"><Gonder ikincil onay={`${o.ad} takvimden silinsin mi?`}>Sil</Gonder></Form>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

const Alanlar = (o: { ad?: string; tur?: TakvimTuru; baslangic?: string; bitis?: string }) => (
  <>
    <label className="alan"><span>Ad</span><input className="girdi" name="ad" required maxLength={120} defaultValue={o.ad} /></label>
    <label className="alan"><span>Tür</span><select className="girdi" name="tur" defaultValue={o.tur}>{Object.entries(TURLER).map(([d, ad]) => <option key={d} value={d}>{ad}</option>)}</select></label>
    <label className="alan"><span>Başlangıç</span><input className="girdi" type="date" name="baslangic" required defaultValue={o.baslangic} /></label>
    <label className="alan"><span>Bitiş (tek günse boş bırak)</span><input className="girdi" type="date" name="bitis" defaultValue={o.bitis} /></label>
  </>
);
