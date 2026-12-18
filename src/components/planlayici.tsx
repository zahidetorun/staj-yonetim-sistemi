"use client";

import { useMemo, useState } from "react";
import { stajPlanla, type Bulgu, type Donem, type StajKurallari, type TakvimGirdisi } from "@/lib/isgunu";
import { gunAdi, gunEkle, gunGecerli, haftaninGunu, kisaTarih, uzunTarih } from "@/lib/tarih";

const GUNLER = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const ISARET: Record<Bulgu["tur"], { ad: string; sinif: string }> = {
  hata: { ad: "Uygun değil", sinif: "border-kase" },
  uyari: { ad: "Dikkat", sinif: "border-fosfor" },
  bilgi: { ad: "Bilgi", sinif: "border-lacivert" },
};

type PlanlayiciOzellikleri = {
  takvim: TakvimGirdisi[]; kurallar: StajKurallari; bugun: string; ilkBaslangic: string;
  /** Başvuru formunda kayıtlı değerler */
  ilk?: { donem: Donem; cumartesi: boolean; haftaGunleri: number[] };
};

/** Ana sayfada tek başına, başvuru ekranında formun parçası olarak çalışır; alan adları bu yüzden var. */
export function Planlayici(p: PlanlayiciOzellikleri) {
  const [baslangic, setBaslangic] = useState(p.ilkBaslangic);
  const [donem, setDonem] = useState<Donem>(p.ilk?.donem ?? "YAZ");
  const [cumartesi, setCumartesi] = useState(p.ilk?.cumartesi ?? false);
  const [haftaGunleri, setHaftaGunleri] = useState(p.ilk?.haftaGunleri.length ? p.ilk.haftaGunleri : [1, 2, 3]);

  const gecerli = gunGecerli(baslangic) && baslangic >= "2020-01-01" && baslangic <= "2099-12-31";
  const plan = useMemo(
    () =>
      gecerli
        ? stajPlanla({ baslangic, donem, cumartesi, haftaGunleri, takvim: p.takvim, kurallar: p.kurallar, bugun: p.bugun })
        : null,
    [gecerli, baslangic, donem, cumartesi, haftaGunleri, p],
  );
  const uygun = plan?.bitis && !plan.bulgular.some((b) => b.tur === "hata");

  return (
    <div className="sayfa grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="grid content-start gap-5 border-b border-cizgi p-5 sm:p-6 lg:border-r lg:border-b-0">
        <fieldset>
          <legend className="mb-1 font-semibold">Dönem</legend>
          <div className="grid grid-cols-2 overflow-hidden rounded-full border border-[#34486c]">
            {(["YAZ", "DONEM_ICI"] as const).map((d) => (
              <label key={d} className="cursor-pointer p-2.5 text-center has-checked:bg-lacivert has-checked:text-gece has-focus-visible:outline-3 has-focus-visible:outline-murekkep-acik">
                <input type="radio" name="donem" value={d} className="sr-only" checked={donem === d} onChange={() => setDonem(d)} />
                {d === "YAZ" ? "Yaz" : "Dönem içi"}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="alan">
          <span>Başlangıç</span>
          <input type="date" name="baslangic" className="girdi" value={baslangic} onChange={(e) => setBaslangic(e.target.value)} />
        </label>

        {donem === "YAZ" ? (
          <label className="flex items-start gap-2.5">
            <input type="checkbox" name="cumartesi" className="mt-1 size-4.5 accent-lacivert" checked={cumartesi} onChange={(e) => setCumartesi(e.target.checked)} />
            <span>
              Firma cumartesi çalışıyor
              <span className="ipucu block">Komisyonun onayı gerekir.</span>
            </span>
          </label>
        ) : (
          <fieldset>
            <legend className="mb-1 font-semibold">Firmaya gideceğin günler</legend>
            <div className="grid grid-cols-3 gap-x-3 gap-y-2">
              {GUNLER.slice(0, 6).map((ad, i) => (
                <label key={ad} className="flex items-center gap-2">
                  <input
                    type="checkbox" name="haftaGunleri" value={i + 1} className="size-4.5 accent-lacivert" checked={haftaGunleri.includes(i + 1)}
                    onChange={(e) => setHaftaGunleri((h) => (e.target.checked ? [...h, i + 1] : h.filter((x) => x !== i + 1)))}
                  />
                  {ad}
                </label>
              ))}
            </div>
            <p className="ipucu mt-2">Devam zorunluluğu olan dersinin bulunduğu günleri seçme.</p>
          </fieldset>
        )}

        <dl className="grid gap-3 border-t border-cizgi pt-5" aria-live="polite">
          <div>
            <dt className="ipucu">Stajın son günü</dt>
            <dd className="text-xl font-bold">{plan?.bitis ? uzunTarih(plan.bitis) : "Hesaplanamadı"}</dd>
          </div>
          <div>
            <dt className="ipucu">Son başvuru günü</dt>
            <dd className="text-xl font-bold">{plan ? uzunTarih(plan.sonBasvuru) : "Başlangıç tarihi seç"}</dd>
          </div>
        </dl>
      </div>

      <div className="min-w-0 p-5 sm:p-6">
        {plan && plan.gunler.length > 0 ? (
          <Takvim gunler={plan.gunler} />
        ) : (
          <p>Takvimi görmek için geçerli bir başlangıç tarihi ve çalışma günü seç.</p>
        )}
        <div aria-live="polite" className="mt-5 grid gap-2.5">
          {uygun && plan.bulgular.every((b) => b.tur === "bilgi") && (
            <p className="border-l-4 border-yesil pl-3">Bu plan {p.kurallar.isgunu} işgününü tamamlıyor ve başvuru tarihlerine uyuyor.</p>
          )}
          {plan?.bulgular.map((b) => (
            <p key={b.metin} className={`border-l-4 pl-3 ${ISARET[b.tur].sinif}`}>
              <strong>{ISARET[b.tur].ad}:</strong> {b.metin}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

function Takvim({ gunler }: { gunler: ReturnType<typeof stajPlanla>["gunler"] }) {
  const ilk = gunler[0].tarih;
  const son = gunler[gunler.length - 1].tarih;
  const basi = gunEkle(ilk, 1 - haftaninGunu(ilk));
  const harita = new Map(gunler.map((g) => [g.tarih, g]));
  const haftalar: string[][] = [];
  for (let h = basi; h <= son; h = gunEkle(h, 7)) haftalar.push(Array.from({ length: 7 }, (_, i) => gunEkle(h, i)));

  return (
    <>
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">Staj günleri takvimi</caption>
        <thead>
          <tr>{GUNLER.map((g) => <th key={g} scope="col" className="ipucu pb-1.5 text-left font-medium">{g}</th>)}</tr>
        </thead>
        <tbody>
          {haftalar.map((hafta, hi) => (
            <tr key={hafta[0]}>
              {hafta.map((t, i) => {
                const g = harita.get(t);
                const zemin =
                  g?.durum === "staj" ? (g.sinav ? "bg-fosfor text-gece" : "bg-buz") : g?.durum === "tatil" ? "bg-kart text-kase" : "bg-kart text-soluk";
                return (
                  <td key={t} className={`h-13 border border-cizgi p-1.5 align-top sm:h-16 ${zemin}`} title={g?.ad ?? g?.sinav}>
                    <span className="block text-xs whitespace-nowrap">
                      {(hi === 0 && i === 0) || t.endsWith("-01") ? kisaTarih(t) : Number(t.slice(8))}
                    </span>
                    {g?.durum === "staj" && (
                      <span className="block text-lg leading-tight font-bold">
                        {g.sira}<span className="sr-only">. staj günü, {gunAdi(t)}{g.sinav ? `, ${g.sinav}` : ""}</span>
                      </span>
                    )}
                    {g?.durum === "tatil" && (
                      <span className="block truncate text-xs font-semibold"><span className="sm:hidden">Tatil</span><span className="hidden sm:inline">{g.ad}</span></span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="ipucu mt-3 flex flex-wrap gap-x-5 gap-y-1">
        <li><i className="mr-1.5 inline-block size-3 border border-cizgi bg-buz align-[-1px]" />Staj günü, sırasıyla</li>
        <li><i className="mr-1.5 inline-block size-3 border border-cizgi bg-fosfor align-[-1px]" />Sınavla çakışan gün</li>
        <li className="text-kase">Resmî tatil</li>
      </ul>
    </>
  );
}
