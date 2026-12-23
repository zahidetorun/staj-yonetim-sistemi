import Link from "next/link";

const ADIMLAR = ["Bilgilerin", "İşyeri", "Yetkili", "Staj tarihleri", "İmzalı form", "Gözden geçir ve gönder"];

/** Başvurunun altı adımı. Taslak kayıtlıysa öğrenci istediği adımdan devam edebilir. */
export function Adimlar({ id, etkin }: { id?: string; etkin: number }) {
  const yol = (n: number) => (n <= 4 ? `/ogrenci/basvuru/${id}/duzenle?adim=${n}` : `/ogrenci/basvuru/${id}${n === 5 ? "#belgeler" : "#gonder"}`);
  return (
    <nav aria-label="Başvuru adımları" className="mb-8">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {ADIMLAR.map((ad, i) => {
          const n = i + 1;
          const sinif = "flex h-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium";
          const ic = <><span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${n === etkin ? "bg-white text-lacivert" : "bg-lacivert text-white"}`}>{n}</span>{ad}</>;
          return (
            <li key={ad}>
              {n === etkin ? <span aria-current="step" className={`${sinif} bg-lacivert text-white`}>{ic}</span>
                : id ? <Link href={yol(n)} className={`${sinif} bg-buz text-lacivert hover:bg-sis`}>{ic}</Link>
                : <span className={`${sinif} bg-kart text-soluk ring-1 ring-cizgi`}>{ic}</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
