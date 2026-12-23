"use client";

import { useMemo, useState } from "react";
import { EN_COK_GUN, gerekceIster, sayilmayanGunler, stajPlanla, type Bulgu, type Donem, type StajKurallari, type TakvimGirdisi } from "@/lib/isgunu";
import { gunAdi, gunEkle, gunGecerli, haftaninGunu, kisaTarih, uzunTarih } from "@/lib/tarih";

const GUNLER = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const ISARET: Record<Bulgu["tur"], { ad: string; sinif: string }> = {
  hata: { ad: "Uygun değil", sinif: "border-kase" },
  uyari: { ad: "Dikkat", sinif: "border-fosfor" },
  bilgi: { ad: "Bilgi", sinif: "border-lacivert" },
};

type DersDurumu = "DEVAM_EDIYOR" | "DERSLERI_BITTI";
type PlanlayiciOzellikleri = {
  takvim: TakvimGirdisi[]; kurallar: StajKurallari; bugun: string; ilkBaslangic: string;
  /** Başvuru formunda kayıtlı değerler */
  ilk?: { donem: Donem; cumartesi: boolean; haftaGunleri: number[]; gunSayisi: number; gerekce: string | null; dersDurumu: DersDurumu | null; dersGunleri: number[] };
};

/** Ana sayfada tek başına, başvuru ekranında formun parçası olarak çalışır; alan adları bu yüzden var. */
export function Planlayici(p: PlanlayiciOzellikleri) {
  const [baslangic, setBaslangic] = useState(p.ilkBaslangic);
  const [donem, setDonem] = useState<Donem>(p.ilk?.donem ?? "YAZ");
  const [cumartesi, setCumartesi] = useState(p.ilk?.cumartesi ?? false);
  const [haftaGunleri, setHaftaGunleri] = useState(p.ilk?.haftaGunleri.length ? p.ilk.haftaGunleri : [1, 2, 3]);

  const [gunSayisi, setGunSayisi] = useState(String(p.ilk?.gunSayisi ?? p.kurallar.isgunu));
  const [dersDurumu, setDersDurumu] = useState<DersDurumu | null>(p.ilk?.dersDurumu ?? null);
  const [dersGunleri, setDersGunleri] = useState(p.ilk?.dersGunleri ?? []);
  const hedef = Math.min(EN_COK_GUN, Math.max(1, Number(gunSayisi) || p.kurallar.isgunu));

  const gecerli = gunGecerli(baslangic) && baslangic >= "2020-01-01" && baslangic <= "2099-12-31";
  const plan = useMemo(
    () =>
      gecerli
        ? stajPlanla({ baslangic, donem, cumartesi, haftaGunleri, takvim: p.takvim, kurallar: p.kurallar, bugun: p.bugun, gunSayisi: hedef,
            dersGunleri: dersDurumu === "DEVAM_EDIYOR" ? dersGunleri : [], dersleriBitti: donem === "DONEM_ICI" && dersDurumu === "DERSLERI_BITTI" })
        : null,
    [gecerli, baslangic, donem, cumartesi, haftaGunleri, hedef, dersDurumu, dersGunleri, p],
  );
  const gerekce = gecerli && gerekceIster({ baslangic, donem, haftaGunleri }, p.kurallar);
  const sayilmayan = plan ? sayilmayanGunler(plan, donem) : [];
  const uygun = plan?.bitis && !plan.bulgular.some((b) => b.tur === "hata");

  return (
    <div className="sayfa grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="grid content-start gap-5 border-b border-cizgi p-5 sm:p-6 lg:border-r lg:border-b-0">
        <fieldset>
          <legend className="mb-1 font-semibold">Dönem</legend>
          <div className="grid grid-cols-2 overflow-hidden rounded-full border border-[#8490b3]">
            {(["YAZ", "DONEM_ICI"] as const).map((d) => (
              <label key={d} className="cursor-pointer p-2.5 text-center has-checked:bg-lacivert has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-murekkep-acik">
                <input type="radio" name="donem" value={d} className="sr-only" checked={donem === d} onChange={() => setDonem(d)} />
                {d === "YAZ" ? "Yaz" : "Dönem içi"}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="alan">
          <span>Başlangıç</span>
          <input type="date" name="baslangic" className="girdi" value={baslangic} onChange={(e) => setBaslangic(e.target.value)} />
          <span className="ipucu">Pazartesi başlaman önerilir.</span>
        </label>
        {p.ilk && gerekce && (
          <label className="alan border-l-4 border-fosfor pl-3">
            <span>Pazartesi başlamama sebebin</span>
            <textarea className="girdi" name="gerekce" rows={3} maxLength={500} defaultValue={p.ilk.gerekce ?? ""} />
            <span className="ipucu">Zorunlu. Komisyon bu sebebi okur.</span>
          </label>
        )}
        <label className="alan">
          <span>Staj gün sayısı</span>
          <input type="number" name="gunSayisi" className="girdi" value={gunSayisi} onChange={(e) => setGunSayisi(e.target.value)} />
          <span className="ipucu">Bir zorunlu staj {p.kurallar.isgunu} işgünüdür. Bitişi sistem hesaplar.</span>
        </label>

        {donem === "YAZ" ? (
          <label className="flex items-start gap-2.5">
            <input type="checkbox" name="cumartesi" className="mt-1 size-4.5 accent-lacivert" checked={cumartesi} onChange={(e) => setCumartesi(e.target.checked)} />
            <span>
              Cumartesi günleri de çalışacağım
              <span className="ipucu block">Beyanın yeterli, ayrıca onay gerekmez.</span>
            </span>
          </label>
        ) : (
          <>
          {p.ilk && (
            <fieldset className="grid gap-2">
              <legend className="mb-1 font-semibold">Ders durumun</legend>
              {([["DEVAM_EDIYOR", "Derslerim devam ediyor", "Ders programını ve transkriptini yüklersin."], ["DERSLERI_BITTI", "Derslerimi bitirdim, mezun durumdayım", "Yalnızca transkriptini yüklersin."]] as const).map(([d, ad, ipucu]) => (
                <label key={d} className="flex items-start gap-2.5">
                  <input type="radio" name="dersDurumu" value={d} className="mt-1 size-4 accent-lacivert" checked={dersDurumu === d} onChange={() => setDersDurumu(d)} />
                  <span>{ad}<span className="ipucu block">{ipucu}</span></span>
                </label>
              ))}
            </fieldset>
          )}
          {p.ilk && dersDurumu === "DEVAM_EDIYOR" && <GunSecimi ad="dersGunleri" baslik="Dersinin olduğu günler" secili={dersGunleri} degistir={setDersGunleri} />}
          <GunSecimi ad="haftaGunleri" baslik="Firmaya gideceğin günler" secili={haftaGunleri} degistir={setHaftaGunleri} ipucu="Devam zorunluluğu olan dersinin bulunduğu günleri seçme." />
          </>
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
        {sayilmayan.length > 0 && (
          <div className="mt-5">
            <h3 className="font-semibold">Staj gününden sayılmayanlar</h3>
            <ul className="mt-1 grid gap-0.5">{sayilmayan.map((s) => <li key={s.ad}><span className="font-medium">{s.ad}:</span> <span className="text-soluk">{s.gunler}</span></li>)}</ul>
          </div>
        )}
        <div aria-live="polite" className="mt-5 grid gap-2.5">
          {uygun && plan.bulgular.every((b) => b.tur === "bilgi") && (
            <p className="border-l-4 border-yesil pl-3">Bu plan {hedef} işgününü tamamlıyor ve başvuru tarihlerine uyuyor.</p>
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

function GunSecimi({ ad, baslik, secili, degistir, ipucu }: { ad: string; baslik: string; secili: number[]; degistir: (f: (h: number[]) => number[]) => void; ipucu?: string }) {
  return (
    <fieldset>
      <legend className="mb-1 font-semibold">{baslik}</legend>
      <div className="grid grid-cols-3 gap-x-3 gap-y-2">
        {GUNLER.slice(0, 6).map((g, i) => (
          <label key={g} className="flex items-center gap-2">
            <input
              type="checkbox" name={ad} value={i + 1} className="size-4.5 accent-lacivert" checked={secili.includes(i + 1)}
              onChange={(e) => degistir((h) => (e.target.checked ? [...h, i + 1] : h.filter((x) => x !== i + 1)))}
            />
            {g}
          </label>
        ))}
      </div>
      {ipucu && <p className="ipucu mt-2">{ipucu}</p>}
    </fieldset>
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
                  g?.durum === "staj" ? (g.sinav ? "bg-fosfor" : "bg-buz") : g?.durum === "tatil" ? "bg-kart text-kase" : "bg-kart text-soluk";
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
