import type { Metadata } from "next";
import { Form, Gonder } from "@/components/form";
import { Baslik } from "@/components/kabuk";
import { db } from "@/lib/db";
import { rolGerekli } from "@/lib/oturum";
import { istemKaydet, kuralDegistir } from "../islemler";

export const metadata: Metadata = { title: "Belge denetimi" };

const GRUPLAR = { BELGE: "Belge", OGRENCI: "Öğrencinin", FIRMA: "Staj yapılan yerin", YETKILI: "İşveren veya yetkilinin", ONAY: "Öğrencinin onayı", TARIH: "Tarihler", EK: "Ek kontroller" };
const yontemler = (yapayZeka: boolean) => ({ KOD: "Kesin kural", OCR: "Metin okuma", GORUNTU: "Görüntü işleme", YAPAY_ZEKA: yapayZeka ? "Yapay zekâ" : "Anahtar sözcük" });

export default async function Denetim() {
  await rolGerekli("YONETICI");
  const [kurallar, istemler] = await Promise.all([db.denetimKurali.findMany({ orderBy: { no: "asc" } }), db.istemSablonu.findMany({ orderBy: { kod: "asc" } })]);
  const yapayZeka = !!process.env.LLM_ADRESI;
  const YONTEMLER = yontemler(yapayZeka);
  return (
    <>
      <Baslik aciklama="0-26 arası numaralar komisyonun denetim kuralları belgesindeki maddelerdir; 101 ve sonrası ek kontrollerdir. Kapattığın kurala yeni denetimlerde bakılmaz.">Belge denetimi</Baslik>
      {(Object.keys(GRUPLAR) as (keyof typeof GRUPLAR)[]).map((g) => (
        <section key={g} className="mb-8">
          <h2 className="mb-3 text-xl">{GRUPLAR[g]}</h2>
          <div className="sayfa overflow-x-auto">
            <table className="tablo">
              <thead className="sr-only"><tr><th>No</th><th>Kural</th><th>Yöntem</th><th>Sonuç</th><th>İşlem</th></tr></thead>
              <tbody>
                {kurallar.filter((k) => k.grup === g).map((k) => (
                  <tr key={k.no} className={k.aktif ? "" : "text-soluk"}>
                    <td className="w-12 font-bold">{k.no}</td>
                    <td className="min-w-64"><span className="font-semibold">{k.ad}{!k.aktif && " (kapalı)"}</span><span className="ipucu block">{k.aciklama}</span></td>
                    <td className="w-36 whitespace-nowrap">{YONTEMLER[k.yontem]}</td>
                    <td className="w-44">{k.engelleyici ? "Belgeyi geri çevirir" : "Komisyonu uyarır"}</td>
                    <td className="w-28"><Form eylem={kuralDegistir.bind(null, k.no, !k.aktif)}><Gonder ikincil>{k.aktif ? "Kapat" : "Aç"}<span className="sr-only">: {k.ad}</span></Gonder></Form></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section>
        <h2 className="text-xl">Yapay zekâ komutları</h2>
        <p className="mt-1 mb-3 max-w-2xl text-soluk">{yapayZeka ? "Bağlı dil modeline gönderilen metinler." : "Şu an bağlı dil modeli yok; firma alanına anahtar sözcüklerle bakılıyor. Model bağlanınca bu metinler kullanılır."}</p>
        {istemler.map((i) => (
          <Form key={i.kod} eylem={istemKaydet.bind(null, i.kod)} className="sayfa grid gap-3 p-5">
            <label className="alan"><span>{i.ad}</span><textarea className="girdi" name="metin" rows={6} defaultValue={i.metin} required maxLength={4000} /><span className="ipucu">{i.surum}. sürüm</span></label>
            <div><Gonder>Komutu kaydet</Gonder></div>
          </Form>
        ))}
      </section>
    </>
  );
}
