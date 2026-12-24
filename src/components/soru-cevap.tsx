import { SoruKutusu } from "./sohbet";
import { geminiVar } from "@/lib/denetim/dil-modeli";
import { Bos } from "./kabuk";
import { sade } from "@/lib/chatbot/metin";
import { db } from "@/lib/db";
import { zamanYaz } from "@/lib/tarih";

const EN_FAZLA = 60;

/** Komisyonun onayladığı sorular. Soruyu kimin sorduğu bu ekrana hiç getirilmez. */
export async function SoruCevap({ ara, yol, ogrenciId }: { ara: string; yol: string; ogrenciId?: string }) {
  const [hepsi, benim] = await Promise.all([
    db.sssKaydi.findMany({ where: { yayinda: true }, orderBy: { guncellendi: "desc" }, select: { id: true, soru: true, yanit: true } }),
    ogrenciId ? db.chatSorusu.findMany({ where: { soranId: ogrenciId, durum: { in: ["KONTROL_BEKLIYOR", "HOCA_BEKLIYOR", "HOCA_YANITLADI"] } }, orderBy: { id: "desc" }, take: 20, select: { id: true, soru: true, yanit: true, durum: true, olusturuldu: true } }) : [],
  ]);
  const sozcukler = sade(ara).split(" ").filter((s) => s.length > 1);
  const bulunan = hepsi.filter((s) => { const m = sade(`${s.soru} ${s.yanit}`); return sozcukler.every((x) => m.includes(x)); });
  return (
    <div className="grid gap-12">
      <section>
        <h2 className="mb-1 text-2xl">Sorunu yaz</h2>
        <p className="mb-4 text-soluk">Daha önce sorulduysa yanıtı hemen gelir. {ogrenciId ? "Yanıt yetmezse komisyona iletebilirsin; adın hiçbir yerde yayımlanmaz." : "Komisyona sormak için giriş yapman gerekir."}</p>
        <SoruKutusu girisli={!!ogrenciId} gemini={geminiVar()} />
      </section>
      {benim.length > 0 && (
        <section>
          <h2 className="mb-4 text-2xl">Senin soruların</h2>
          <ul className="sayfa">
            {benim.map((s) => (
              <li key={String(s.id)} className="border-b border-cizgi px-5 py-4 last:border-0">
                <p className="font-semibold break-words">{s.soru}</p>
                {s.yanit && s.durum !== "HOCA_BEKLIYOR" && <p className="break-words whitespace-pre-line">{s.yanit}</p>}
                <p className="ipucu">{zamanYaz(s.olusturuldu)}. {s.durum === "HOCA_YANITLADI" ? "Komisyon yanıtladı." : s.durum === "HOCA_BEKLIYOR" ? "Komisyonun yanıtı bekleniyor." : "Yapay zekâ yanıtı; komisyon henüz kontrol etmedi, değişebilir."}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-4 text-2xl">Daha önce sorulanlar</h2>
        <search>
          <form action={yol} className="mb-5 flex max-w-lg items-end gap-3">
            <label className="alan grow"><span>Sorularda ara</span><input className="girdi" type="search" name="ara" defaultValue={ara} /></label>
            <button className="dugme">Ara</button>
          </form>
        </search>
        {bulunan.length ? (
          <div className="grid gap-3">
            {bulunan.slice(0, EN_FAZLA).map((s) => (
              <details key={s.id} className="sayfa px-5 py-4">
                <summary className="cursor-pointer font-semibold break-words">{s.soru}</summary>
                <p className="mt-3 break-words whitespace-pre-line">{s.yanit}</p>
                <p className="ipucu mt-2">Staj komisyonunun yanıtı</p>
              </details>
            ))}
            {bulunan.length > EN_FAZLA && <p className="ipucu">İlk {EN_FAZLA} soru gösteriliyor. Daraltmak için ara.</p>}
          </div>
        ) : <Bos>{ara ? `“${ara}” ile eşleşen soru yok. Yukarıya yazıp sorabilirsin.` : "Henüz yayımlanmış soru yok. Yukarıdan sorabilirsin."}</Bos>}
      </section>
    </div>
  );
}
