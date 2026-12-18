import type { DefterOzeti } from "@/generated/prisma/client";
import { coz } from "@/lib/sifreleme";
import { ayniAdres, type DefterBulgulari } from "@/lib/teslim";

// Numaralar PDF'in sayfa sırasıdır; kapak 1. sayfadır.
const liste = (s: number[]) => `${s.slice(0, 15).join(", ")}${s.length > 15 ? " …" : ""}. sayfa`;

/** Komisyonun gördüğü defter raporu: puan, uyarılar, bir sayfalık özet */
export function DefterRaporu({ o, vlog, gun }: { o: DefterOzeti; vlog: string | null; gun: number }) {
  const b = o.bulgular as unknown as DefterBulgulari;
  const uyarilar = [
    b.gunlukSayfa < gun && `${gun} işgünü için ${b.gunlukSayfa} günlük sayfası var.`,
    b.imzasiz.length > 0 && `İmza ya da kaşe görünmüyor: ${liste(b.imzasiz)}.`,
    b.belirsiz.length > 0 && `Onayı seçilemedi, bakılmalı: ${liste(b.belirsiz)}.`,
    b.tarihsiz.length > 0 && `Tarih okunamadı: ${liste(b.tarihsiz)}.`,
    b.benzer.length > 0 && `Önceki bir sayfanın neredeyse aynısı: ${liste(b.benzer)}.`,
    vlog && (b.karekodlar.length === 0 ? "Defterde vlog karekodu bulunamadı." : !b.karekodlar.some((k) => ayniAdres(k, vlog)) && "Defterdeki karekod, verilen vlog bağlantısıyla aynı değil."),
  ].filter(Boolean);
  const ozet = o.ozetSifreli ? coz(o.ozetSifreli) : null;
  const yapayZeka = o.yontem === "yapay zekâ";
  return (
    <div className="grid gap-5">
      <div className="sayfa grid gap-5 p-5 sm:grid-cols-[8rem_1fr] sm:p-6">
        <div className="text-center">
          <p className="text-4xl font-bold text-lacivert">{o.kalitePuani ?? "-"}</p>
          <p className="ipucu">{yapayZeka ? "içerik puanı / 100" : "biçim puanı / 100"}</p>
        </div>
        <div>
          <p>{o.puanGerekcesi}</p>
          <details className="mt-2"><summary className="cursor-pointer font-semibold text-lacivert">Defterin biçimi</summary>
            <ul className="mt-2 grid gap-1">{b.kalemler.map((k) => <li key={k.ad} className="flex flex-wrap justify-between gap-x-4"><span>{k.ad}: <span className="text-soluk">{k.aciklama}</span></span><span className="font-semibold">{k.puan} / {k.en}</span></li>)}</ul>
          </details>
          <p className="ipucu mt-2">Puan yalnızca yol gösterir; kararı komisyon verir.</p>
        </div>
      </div>
      {uyarilar.length > 0 && <div><ul className="sayfa">{uyarilar.map((u) => <li key={String(u)} className="border-b border-l-8 border-b-cizgi border-l-fosfor px-4 py-3 last:border-b-0">{u}</li>)}</ul><p className="ipucu mt-2">Sayfa numaraları PDF&apos;e göredir; kapak 1. sayfadır.</p></div>}
      {ozet && (
        <div className="sayfa p-5 sm:p-6">
          <h3 className="text-lg">Özet</h3>
          <p className="ipucu mb-3">{yapayZeka ? "Yapay zekâ yazdı; önemli noktaları defterden kontrol et." : "Defterin kendi cümlelerinden seçildi."}</p>
          {b.konular.length > 0 && <p className="mb-3"><strong>Konular:</strong> {b.konular.join(", ")}</p>}
          <div className="grid max-w-prose gap-3">{ozet.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
        </div>
      )}
    </div>
  );
}
