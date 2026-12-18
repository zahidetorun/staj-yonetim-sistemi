import { DURUMLAR, TUR_ADI, type Durum } from "@/lib/durum";

const DURAKLAR = ["Başvuru", "Onay", "SGK", "Staj", "Defter"] as const;
/** Başvurunun hangi durakta olduğu: 0 başvuru … 4 defter, 5 bitti */
const DURAK: Partial<Record<Durum, number>> = {
  TASLAK: 0, DENETIMDE: 0, DUZELTME_GEREKLI: 0, KOMISYONDA: 1, ONAYLANDI: 2, BUROYA_ILETILDI: 2, SGK_TAMAM: 3, STAJDA: 3,
  TESLIM_BEKLENIYOR: 4, DEGERLENDIRMEDE: 4, KABUL: 5,
};

export type Ilerleme = { tur: keyof typeof TUR_ADI; durum: Durum; biten: number; toplam: number; ornek?: boolean };

/** Stajın kaçıncı gününde olunduğunu iri sayılar, dolan çubuk ve duraklarla gösterir. */
export function StajIlerlemesi({ tur, durum, biten, toplam, ornek }: Ilerleme) {
  const kalan = Math.max(0, toplam - biten);
  const durak = DURAK[durum] ?? 0;
  const oran = toplam ? Math.min(1, biten / toplam) : 0;
  const baslik = durum === "STAJDA" ? <>{biten}. gün.<br /><span className="text-lacivert">{kalan} gün kaldı.</span></>
    : durak < 3 ? <>{toplam} gün.<br /><span className="text-lacivert">{DURUMLAR[durum].ad}.</span></>
    : <>{toplam} gün<br /><span className="text-lacivert">tamam.</span></>;
  return (
    <div className="relative z-10 w-full rounded-2xl bg-zemin/70 p-5 ring-1 ring-cizgi sm:p-6">
      <p className="flex items-center gap-2 text-sm text-soluk">
        <i aria-hidden className="nabiz size-2 rounded-full bg-lacivert" />{TUR_ADI[tur]}{ornek && " (örnek)"}
      </p>
      <p className="buyuk-baslik mt-3 text-3xl sm:text-4xl">{baslik}</p>
      <div className="mt-5 h-3 overflow-hidden rounded-full bg-buz" role="progressbar" aria-label="Tamamlanan işgünü" aria-valuemin={0} aria-valuemax={toplam} aria-valuenow={biten}>
        <div className="dolan h-full rounded-full bg-lacivert" style={{ width: `${oran * 100}%` }} />
      </div>
      <ol className="mt-5 grid grid-cols-5 gap-1 text-center text-xs" aria-label="Staj aşamaları">
        {DURAKLAR.map((d, i) => (
          <li key={d} className={i < durak ? "text-lacivert" : i === durak ? "font-semibold text-murekkep" : "text-soluk"}>
            <i aria-hidden className={`mx-auto mb-1.5 block size-3 rounded-full ${i < durak ? "bg-lacivert" : i === durak ? "nabiz bg-murekkep ring-4 ring-lacivert/30" : "bg-lila"}`} />
            {d}{i < durak && <span className="sr-only"> (tamamlandı)</span>}{i === durak && <span className="sr-only"> (şu an)</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
