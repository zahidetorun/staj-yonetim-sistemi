type Satir = { kuralNo: number; mesaj: string | null; kural: { ad: string; aciklama: string } };

/** Belge denetiminin sonucu: önce sorunlar, geçen kurallar kapalı listede */
export function DenetimSonucu({ kalan, uyari = [], gecen = [], atlanan = [] }: { kalan: Satir[]; uyari?: Satir[]; gecen?: Satir[]; atlanan?: Satir[] }) {
  const sorunlar = [...kalan.map((s) => [s, "border-l-kase", "Sorun"] as const), ...uyari.map((s) => [s, "border-l-fosfor", "Uyarı"] as const)];
  return (
    <div className="grid gap-3">
      {sorunlar.length > 0 && (
        <ul className="sayfa">
          {sorunlar.map(([s, renk, ad]) => (
            <li key={s.kuralNo} className={`border-b border-l-8 border-b-cizgi px-4 py-3 last:border-b-0 ${renk}`}>
              <p className="font-semibold"><span className="sr-only">{ad}: </span>{s.kuralNo < 100 && `${s.kuralNo}. `}{s.kural.ad}</p>
              <p>{s.mesaj ?? s.kural.aciklama}</p>
            </li>
          ))}
        </ul>
      )}
      {gecen.length > 0 && (
        <details className="sayfa px-4 py-3">
          <summary className="cursor-pointer font-semibold text-yesil">{gecen.length} noktada sorun yok</summary>
          <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">{gecen.map((s) => <li key={s.kuralNo}>{s.kural.ad}</li>)}</ul>
        </details>
      )}
      {atlanan.length > 0 && <p className="ipucu">Bakılmadı: {atlanan.map((s) => s.kural.ad).join(", ")}</p>}
    </div>
  );
}
