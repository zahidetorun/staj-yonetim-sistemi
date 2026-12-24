"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { SohbetYaniti } from "@/lib/chatbot/yanit";
import { Simge } from "./simge";

type Ileti = { kim: "ben"; metin: string } | { kim: "bot"; yanit: SohbetYaniti; iletildi?: boolean };
const ORNEKLER = ["Staj kaç gün?", "Hangi belgeler gerekli?", "SGK girişimi nasıl kontrol ederim?", "Vlog nasıl olmalı?"];

/** Soru sorma, öneriye dokunma ve komisyona iletme; sağ alttaki pencere ve soru cevap sayfası ortak kullanır. */
function useSohbet() {
  const [iletiler, setIletiler] = useState<Ileti[]>([]);
  const [soru, setSoru] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const alan = useRef<HTMLInputElement>(null);

  async function istek<T>(yol: string, govde: object): Promise<T | null> {
    setHata(null);
    setBekliyor(true);
    try {
      const y = await fetch(yol, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(govde) });
      const d = await y.json().catch(() => null);
      if (y.ok) return d as T;
      setHata(d?.hata ?? "Yanıt alınamadı. Biraz sonra yeniden dene.");
    } catch {
      setHata("Bağlantı koptu. İnternetini kontrol edip yeniden dene.");
    } finally {
      setBekliyor(false);
    }
    return null;
  }

  async function sor(metin: string, anahtar?: string) {
    if (!metin.trim() || bekliyor) return;
    setIletiler((l) => [...l, { kim: "ben", metin }]);
    setSoru("");
    alan.current?.focus({ preventScroll: true });
    const yanit = await istek<SohbetYaniti>("/api/sohbet", anahtar ? { anahtar } : { soru: metin });
    if (yanit) setIletiler((l) => [...l, { kim: "bot", yanit }]);
    else if (!anahtar) setSoru(metin);
  }

  async function ilet(sira: number, soruId: string) {
    if (await istek("/api/sohbet/ilet", { soruId })) setIletiler((l) => l.map((x, i) => (i === sira && x.kim === "bot" ? { ...x, iletildi: true } : x)));
  }
  return { iletiler, soru, setSoru, bekliyor, hata, alan, sor, ilet };
}

const GeminiNotu = () => <p className="ipucu mt-3">Hazır yanıt yetmezse sorun Google'ın Gemini yapay zekâsına gönderilir. Ad, TC ya da telefon yazma.</p>;

/** Sağ altta açılan staj chatbotu */
export function Sohbet({ girisli, gemini }: { girisli: boolean; gemini: boolean }) {
  const [acik, setAcik] = useState(false);
  const { iletiler, soru, setSoru, bekliyor, hata, alan, sor, ilet } = useSohbet();
  const dugme = useRef<HTMLButtonElement>(null);
  const son = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!acik) return;
    alan.current?.focus();
    // Yanıt beklerken düğme kapanınca odak kaybolabilir; Esc bu yüzden belge düzeyinde dinlenir.
    const tus = (e: KeyboardEvent) => { if (e.key === "Escape") { setAcik(false); dugme.current?.focus(); } };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
  }, [acik, alan]);
  useEffect(() => { son.current?.scrollIntoView({ block: "nearest" }); }, [iletiler, bekliyor]);

  const kapat = () => { setAcik(false); dugme.current?.focus(); };

  return (
    <div className="fixed right-4 bottom-4 z-40 sm:right-8 sm:bottom-8">
      {acik && (
        <section
          role="dialog" aria-label="Staj asistanı"
          className="mb-3 flex h-[min(34rem,calc(100dvh-7.5rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl bg-kart shadow-[0_18px_60px_rgb(10_40_120/0.3)] ring-1 ring-cizgi"
        >
          <header className="flex items-center justify-between bg-lacivert px-5 py-3.5 text-white">
            <div><h2 className="text-base">Staj asistanı</h2><p className="text-xs text-white/80">Yönerge ve bölüm kurallarından yanıtlar</p></div>
            <button onClick={kapat} aria-label="Kapat" className="grid size-9 cursor-pointer place-items-center rounded-full text-xl hover:bg-white/15 focus-visible:outline-white">×</button>
          </header>
          <div className="grow overflow-y-auto bg-zemin p-4" aria-live="polite">
            {iletiler.length === 0 && (
              <div>
                <p>Stajla ilgili aklına takılanı yaz. Bilmediğimi {girisli ? "komisyona iletebilirim." : "komisyona iletmem için giriş yapman gerekir."}</p>
                <div className="mt-4 flex flex-wrap gap-2">{ORNEKLER.map((o) => <button key={o} onClick={() => sor(o)} className="cursor-pointer rounded-full bg-buz px-3 py-1.5 text-left text-sm font-medium text-lacivert hover:bg-sis">{o}</button>)}</div>
                {gemini && <GeminiNotu />}
              </div>
            )}
            <div className="grid gap-3">
              {iletiler.map((m, i) =>
                m.kim === "ben" ? <p key={i} className="ml-10 justify-self-end rounded-2xl rounded-br-sm bg-lacivert px-4 py-2.5 break-words text-white">{m.metin}</p>
                  : <Yanit key={i} y={m.yanit} iletildi={!!m.iletildi} girisli={girisli} bekliyor={bekliyor} sor={sor} ilet={(id) => ilet(i, id)} />,
              )}
              {bekliyor && <p className="text-soluk">Bakıyorum</p>}
              {hata && <p className="border-l-4 border-kase pl-3">{hata}</p>}
              <div ref={son} />
            </div>
          </div>
          <form className="flex gap-2 border-t border-cizgi p-3" onSubmit={(e) => { e.preventDefault(); sor(soru); }}>
            <input ref={alan} className="girdi rounded-full!" value={soru} onChange={(e) => setSoru(e.target.value)} maxLength={400} placeholder="Sorunu yaz" aria-label="Sorun" autoComplete="off" />
            <button className="dugme px-4!" disabled={bekliyor || !soru.trim()}>Sor</button>
          </form>
        </section>
      )}
      <button ref={dugme} onClick={() => (acik ? kapat() : setAcik(true))} aria-expanded={acik} className="dugme ml-auto flex gap-2 ring-4 ring-zemin shadow-[0_8px_28px_rgb(10_40_120/0.3)]">
        <Simge ad="soru" boy={22} />{acik ? "Kapat" : "Staj asistanı"}
      </button>
    </div>
  );
}

/** Soru cevap sayfasındaki soru alanı; yanıtlar altında sıralanır. */
export function SoruKutusu({ girisli, gemini }: { girisli: boolean; gemini: boolean }) {
  const { iletiler, soru, setSoru, bekliyor, hata, alan, sor, ilet } = useSohbet();
  return (
    <div className="sayfa p-5">
      <form className="flex flex-wrap gap-3" onSubmit={(e) => { e.preventDefault(); sor(soru); }}>
        <input ref={alan} className="girdi min-w-0 grow basis-60" value={soru} onChange={(e) => setSoru(e.target.value)} maxLength={400} placeholder="Örneğin: Yaz stajına en geç ne zaman başvurabilirim?" aria-label="Sorun" autoComplete="off" />
        <button className="dugme" disabled={bekliyor || !soru.trim()}>Sor</button>
      </form>
      {gemini && <GeminiNotu />}
      <div aria-live="polite" className="grid gap-3 not-empty:mt-5">
        {iletiler.map((m, i) =>
          m.kim === "ben" ? <p key={i} className="font-semibold break-words">{m.metin}</p>
            : <Yanit key={i} y={m.yanit} iletildi={!!m.iletildi} girisli={girisli} bekliyor={bekliyor} sor={sor} ilet={(id) => ilet(i, id)} />)}
        {bekliyor && <p className="text-soluk">Bakıyorum; yapay zekâya sorulursa bir dakikayı bulabilir.</p>}
        {hata && <p className="border-l-4 border-kase pl-3">{hata}</p>}
      </div>
    </div>
  );
}

function Yanit({ y, iletildi, girisli, bekliyor, sor, ilet }: { y: SohbetYaniti; iletildi: boolean; girisli: boolean; bekliyor: boolean; sor: (m: string, a?: string) => void; ilet: (id: string) => void }) {
  const dis = y.baglanti?.yol.startsWith("http");
  return (
    <div className="mr-4 justify-self-start rounded-2xl rounded-bl-sm bg-kart px-4 py-3 ring-1 ring-cizgi">
      {y.oncedenSoruldu && <p className="ipucu">Daha önce soruldu, böyle cevaplandı:</p>}
      {y.baslik && <p className="font-semibold text-lacivert">{y.baslik}</p>}
      <p className="break-words whitespace-pre-line">{y.metin}</p>
      {y.yapayZeka && <p className="mt-2 border-l-4 border-fosfor pl-3 text-sm">Bu yanıtı yapay zekâ, staj belgelerinden derledi. Komisyon kontrol edecek ve gerekirse değiştirecek.</p>}
      {y.baglanti && <p className="mt-2">{dis ? <a className="bag font-semibold text-lacivert" href={y.baglanti.yol} target="_blank" rel="noopener">{y.baglanti.ad}</a> : <Link className="bag font-semibold text-lacivert" href={y.baglanti.yol}>{y.baglanti.ad}</Link>}</p>}
      {y.kaynak && <p className="ipucu mt-2">Kaynak: {y.kaynak}</p>}
      {y.oneriler.length > 0 && (
        <div className="mt-3">
          {y.tur === "yanit" && <p className="ipucu mb-1.5">Bunu mu soruyordun?</p>}
          <div className="grid justify-items-start gap-1.5">{y.oneriler.map((o) => <button key={o.anahtar} disabled={bekliyor} onClick={() => sor(o.baslik, o.anahtar)} className="cursor-pointer rounded-xl bg-buz px-3 py-1.5 text-left text-sm font-medium text-lacivert hover:bg-sis">{o.baslik}</button>)}</div>
        </div>
      )}
      {iletildi ? <p className="mt-3 border-l-4 border-yesil pl-3 text-sm">Komisyona ilettim. Yanıt gelince bildirim alacaksın.</p>
        : y.soruId ? <button disabled={bekliyor} onClick={() => ilet(y.soruId!)} className="bag mt-3 block cursor-pointer text-sm text-soluk">{y.tur === "oneri" ? "Hiçbiri değil, komisyona sor" : y.tur === "kapsam_disi" ? "Bu stajla ilgili, komisyona sor" : "Yanıt yetmedi, komisyona sor"}</button>
        : y.tur === "oneri" && !girisli && <p className="ipucu mt-3"><Link className="bag" href="/giris">Giriş yaparsan</Link> sorunu komisyona iletebilirim.</p>}
    </div>
  );
}
