import { Form, Gonder } from "./form";
import { Bos } from "./kabuk";
import { sssHepsiniYayimla, sssKaydet, sssSil, sssTopluEkle } from "@/lib/chatbot/sss-islemleri";
import { db } from "@/lib/db";

/** Chatbotun hocalardan öğrendiği soru-yanıtlar; komisyon ve yönetici kullanır */
export async function SssYonetimi() {
  const liste = await db.sssKaydi.findMany({ orderBy: [{ yayinda: "asc" }, { id: "desc" }], take: 300 });
  const kapali = await db.sssKaydi.count({ where: { yayinda: false } });
  return (
    <>
      <details className="sayfa mb-5 p-5">
        <summary className="cursor-pointer font-semibold">Soru ve yanıt ekle</summary>
        <Form temizle eylem={sssKaydet.bind(null, null)} className="mt-4 grid max-w-2xl gap-4">
          <label className="alan"><span>Soru</span><input className="girdi" name="soru" required maxLength={300} /></label>
          <label className="alan"><span>Yanıt</span><textarea className="girdi" name="yanit" rows={3} required maxLength={2000} /><span className="ipucu">Herkes görebilir; kişisel bilgi yazma.</span></label>
          <div><Gonder>Ekle</Gonder></div>
        </Form>
      </details>
      <details className="sayfa mb-5 p-5">
        <summary className="cursor-pointer font-semibold">Geçmiş yılların sorularını toplu yükle</summary>
        <Form temizle eylem={sssTopluEkle} className="mt-4 grid max-w-2xl gap-4">
          <label className="alan"><span>Dosya (Excel .xlsx ya da CSV)</span><input className="girdi" type="file" name="dosya" accept=".xlsx,.csv,.txt" /><span className="ipucu">“Soru” ve “Cevap” sütunları olsun; başka sütunlar alınmaz. En çok 500 satır.</span></label>
          <label className="alan"><span>Ya da buraya yapıştır</span><textarea className="girdi" name="metin" rows={5} placeholder={"Soru: Staj kaç gün?\nCevap: 20 işgünü."} /></label>
          <p className="ipucu">Telefon, e-posta ve uzun numaralar gizlenir; adları sistem bulamaz. Sorular kapalı eklenir, yayımlamadan önce kişi adı kalmadığına bak.</p>
          <div><Gonder>Yükle</Gonder></div>
        </Form>
      </details>
      {kapali > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-4 border-l-4 border-fosfor pl-4">
          <p>{kapali} soru kapalı; öğrenciler görmüyor.</p>
          <Form eylem={sssHepsiniYayimla}><Gonder ikincil onay={`${kapali} sorunun hepsi yayımlansın mı? Kişi adı kalmadığından emin ol; herkes görecek.`}>Hepsini yayımla</Gonder></Form>
        </div>
      )}
      {liste.length ? (
        <div className="grid gap-3">
          {liste.map((s) => (
            <details key={s.id} className="sayfa px-5 py-4">
              <summary className="cursor-pointer font-semibold">{s.soru}{!s.yayinda && <span className="text-soluk"> (kapalı)</span>}</summary>
              <Form eylem={sssKaydet.bind(null, s.id)} className="mt-4 grid max-w-2xl gap-4">
                <label className="alan"><span>Soru</span><input className="girdi" name="soru" defaultValue={s.soru} required maxLength={300} /></label>
                <label className="alan"><span>Yanıt</span><textarea className="girdi" name="yanit" rows={4} defaultValue={s.yanit} required maxLength={2000} /></label>
                <label className="flex items-center gap-2.5"><input type="checkbox" name="yayinda" defaultChecked={s.yayinda} className="size-4.5 accent-lacivert" />Yayında; herkes görür, chatbot kullanır</label>
                <div><Gonder>Kaydet</Gonder></div>
              </Form>
              <Form eylem={sssSil.bind(null, s.id)} className="mt-3"><Gonder ikincil onay="Bu soru ve yanıtı silinsin mi?">Sil</Gonder></Form>
            </details>
          ))}
        </div>
      ) : <Bos>Henüz eklenmiş yanıt yok. Öğrenci sorularını yanıtladıkça burası dolar.</Bos>}
    </>
  );
}
