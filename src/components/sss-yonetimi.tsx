import { Form, Gonder } from "./form";
import { Bos } from "./kabuk";
import { sssKaydet, sssSil } from "@/lib/chatbot/sss-islemleri";
import { db } from "@/lib/db";

/** Chatbotun hocalardan öğrendiği soru-yanıtlar; komisyon ve yönetici kullanır */
export async function SssYonetimi() {
  const liste = await db.sssKaydi.findMany({ orderBy: { id: "desc" }, take: 200 });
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
      {liste.length ? (
        <div className="grid gap-3">
          {liste.map((s) => (
            <details key={s.id} className="sayfa px-5 py-4">
              <summary className="cursor-pointer font-semibold">{s.soru}{!s.yayinda && <span className="text-soluk"> (kapalı)</span>}</summary>
              <Form eylem={sssKaydet.bind(null, s.id)} className="mt-4 grid max-w-2xl gap-4">
                <label className="alan"><span>Soru</span><input className="girdi" name="soru" defaultValue={s.soru} required maxLength={300} /></label>
                <label className="alan"><span>Yanıt</span><textarea className="girdi" name="yanit" rows={4} defaultValue={s.yanit} required maxLength={2000} /></label>
                <label className="flex items-center gap-2.5"><input type="checkbox" name="yayinda" defaultChecked={s.yayinda} className="size-4.5 accent-lacivert" />Chatbot kullansın</label>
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
