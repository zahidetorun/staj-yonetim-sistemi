import type { Metadata } from "next";
import { Form, Gonder } from "@/components/form";
import { Baslik, Bos } from "@/components/kabuk";
import { db } from "@/lib/db";
import { rolGerekli } from "@/lib/oturum";
import { gunden, uzunTarih } from "@/lib/tarih";
import { olayEkle, olaySil } from "../islemler";

export const metadata: Metadata = { title: "Takvim" };

const TURLER = {
  RESMI_TATIL: "Resmî tatil", YARIM_GUN: "Yarım gün (arife)", SINAV: "Sınav", DERS_DONEMI: "Ders dönemi", YAZ_OKULU: "Yaz okulu",
};

export default async function Takvim() {
  await rolGerekli("YONETICI");
  const olaylar = await db.takvimOlayi.findMany({ orderBy: { baslangic: "asc" } });
  return (
    <>
      <Baslik aciklama="İşgünü hesabı ve sınav çakışması bu listeye göre yapılır. Her yıl yeni akademik takvimi ekle.">Takvim</Baslik>
      <details className="sayfa mb-6 p-5">
        <summary className="cursor-pointer text-lg font-bold">Takvime ekle</summary>
        <Form temizle eylem={olayEkle} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="alan"><span>Ad</span><input className="girdi" name="ad" required maxLength={120} /></label>
          <label className="alan"><span>Tür</span><select className="girdi" name="tur">{Object.entries(TURLER).map(([d, ad]) => <option key={d} value={d}>{ad}</option>)}</select></label>
          <label className="alan"><span>Başlangıç</span><input className="girdi" type="date" name="baslangic" required /></label>
          <label className="alan"><span>Bitiş (tek günse boş bırak)</span><input className="girdi" type="date" name="bitis" /></label>
          <div className="col-span-full"><Gonder>Takvime ekle</Gonder></div>
        </Form>
      </details>
      {olaylar.length ? (
        <div className="sayfa overflow-x-auto">
          <table className="tablo">
            <thead><tr><th scope="col">Ad</th><th scope="col">Tür</th><th scope="col">Tarih</th><th scope="col">İşlem</th></tr></thead>
            <tbody>
              {olaylar.map((o) => {
                const [b, s] = [uzunTarih(gunden(o.baslangic)), uzunTarih(gunden(o.bitis))];
                return (
                  <tr key={o.id}>
                    <td className="font-semibold">{o.ad}</td><td className="whitespace-nowrap">{TURLER[o.tur]}</td><td className="whitespace-nowrap">{b === s ? b : `${b} - ${s}`}</td>
                    <td><Form eylem={olaySil.bind(null, o.id)}><Gonder ikincil onay={`${o.ad} takvimden silinsin mi?`}>Sil</Gonder></Form></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <Bos>Takvim boş. Tatilleri ve sınavları eklemeden işgünü hesabı doğru çıkmaz.</Bos>}
    </>
  );
}
