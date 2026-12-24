import type { Metadata } from "next";
import { Form, Gonder } from "@/components/form";
import { Baslik } from "@/components/kabuk";
import { db } from "@/lib/db";
import { dilModeliVar, geminiModeli, geminiVar } from "@/lib/denetim/dil-modeli";
import { gorselModelDurumu, type ModelDurumu } from "@/lib/denetim/gorsel-model";
import { rolGerekli } from "@/lib/oturum";
import { istemKaydet, kuralDegistir } from "../islemler";

export const metadata: Metadata = { title: "Belge denetimi" };

const GRUPLAR = { BELGE: "Belge", OGRENCI: "Öğrencinin", FIRMA: "Staj yapılan yerin", YETKILI: "İşveren veya yetkilinin", ONAY: "Öğrencinin onayı", TARIH: "Tarihler", EK: "Ek kontroller" };
const yontemler = (yapayZeka: boolean) => ({ KOD: "Kesin kural", OCR: "Metin okuma", GORUNTU: "Görüntü işleme", YAPAY_ZEKA: yapayZeka ? "Yapay zekâ" : "Anahtar sözcük" });

function gorselYazi({ durum, model }: ModelDurumu) {
  if (durum === "hazir") return `Hazır: ${model}`;
  if (durum === "model_yok") return `Ollama çalışıyor ama model indirilmemiş. Terminalde çalıştır: ollama pull ${model}`;
  if (durum === "kapali") return "Ollama'ya ulaşılamıyor. Ollama uygulamasını aç, sonra bu sayfayı yenile.";
  if (durum === "disarida") return "Ayarlanan adres yerel değil. Belge görüntüleri dışarı gönderilmediği için model kullanılmıyor.";
  return "Kapalı. Kaşe ve imzaya yalnızca görüntü ölçümüyle bakılıyor.";
}

export default async function Denetim() {
  await rolGerekli("YONETICI");
  const [gorsel, kurallar, istemler] = await Promise.all([gorselModelDurumu(), db.denetimKurali.findMany({ orderBy: { no: "asc" } }), db.istemSablonu.findMany({ orderBy: { kod: "asc" } })]);
  const yapayZeka = dilModeliVar();
  const YONTEMLER = yontemler(yapayZeka);
  return (
    <>
      <Baslik aciklama="0-26 arası numaralar komisyonun denetim kuralları belgesindeki maddelerdir; 101 ve sonrası ek kontrollerdir. Kapattığın kurala yeni denetimlerde bakılmaz.">Belge denetimi</Baslik>
      <section className="sayfa mb-8 p-5">
        <h2 className="text-xl">Görsel yapay zekâ modeli</h2>
        <p className="mt-1 max-w-2xl"><span aria-hidden className={`mr-2 inline-block size-2.5 rounded-full ${gorsel.durum === "hazir" ? "bg-yesil" : "bg-kase"}`} />{gorselYazi(gorsel)}</p>
        <p className="ipucu mt-1 max-w-2xl">Kaşeye, imzalara, onay tarihine, form başlığına ve firma bilgilerine bakar (madde 0, 9-11, 13, 14, 19-22, 25). Belgeler bu bilgisayardan dışarı gönderilmez.</p>
      </section>
      <section className="sayfa mb-8 p-5">
        <h2 className="text-xl">Staj asistanının modeli</h2>
        <p className="mt-1 max-w-2xl">{geminiVar() ? `Gemini anahtarı girilmiş: ${geminiModeli()}` : yapayZeka ? `Gemini anahtarı girilmemiş, diğer dil modeli kullanılıyor: ${process.env.LLM_MODELI}` : "Bağlı model yok; asistan yalnızca hazır yanıtları kullanıyor."}</p>
        <p className="ipucu mt-1 max-w-2xl">{geminiVar() ? "Hazır yanıtın yetmediği sorular Google'a gönderilir; TC, telefon ve soranın adı önce gizlenir. Defterler ve belgeler Gemini'ye gitmez." : "Gemini için proje klasöründeki .env dosyasına GEMINI_ANAHTARI yazılır."}</p>
      </section>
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
        <p className="mt-1 mb-3 max-w-2xl text-soluk">{yapayZeka || geminiVar() ? "Bağlı dil modellerine gönderilen metinler." : "Şu an bağlı dil modeli yok; firma alanına anahtar sözcüklerle bakılıyor. Model bağlanınca bu metinler kullanılır."}</p>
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
