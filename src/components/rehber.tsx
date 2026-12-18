import type { BelgeSablonu } from "@/generated/prisma/client";
import type { Asama } from "@/lib/surec";

export function Adimlar({ asamalar }: { asamalar: Asama[] }) {
  return (
    <div className="grid gap-6">
      {asamalar.map((asama) => (
        <div key={asama.ad} className="sayfa grid gap-5 p-5 sm:p-7 md:grid-cols-[9rem_1fr]">
          <h3 className="text-xl text-lacivert">{asama.ad}</h3>
          <ol start={asama.adimlar[0].no} className="grid gap-x-8 gap-y-6 xl:grid-cols-2">
            {asama.adimlar.map((a) => (
              <li key={a.no} className="grid grid-cols-[2.75rem_1fr]">
                <span aria-hidden className="grid size-8 place-items-center rounded-full bg-buz text-sm font-semibold text-lacivert">{a.no}</span>
                <div>
                  <h4 className="pt-1 leading-snug font-semibold">{a.ad}</h4>
                  <p className="mt-1">{a.metin}</p>
                  {a.dikkat && <p className="mt-1 font-medium text-kase">{a.dikkat}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

export function Formlar({ sablonlar }: { sablonlar: BelgeSablonu[] }) {
  return (
    <ul className="sayfa">
      {sablonlar.map((s) => (
        <li key={s.kod} className="grid items-center gap-x-6 gap-y-1 border-b border-cizgi px-5 py-3.5 last:border-0 sm:grid-cols-[1fr_auto]">
          <div>
            <p className="font-semibold">{s.ad}</p>
            <p className="ipucu">{s.aciklama}{s.dokumanNo && ` (${s.dokumanNo}, revizyon ${s.revizyonNo})`}</p>
          </div>
          <a className="bag font-semibold text-lacivert" href={s.dosyaYolu} download>{s.bicim} indir<span className="sr-only">: {s.ad}</span></a>
        </li>
      ))}
    </ul>
  );
}
