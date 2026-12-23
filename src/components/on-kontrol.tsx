import { gorselModelAyarli } from "@/lib/denetim/gorsel-model";
import type { OnMadde } from "@/lib/denetim/model-karari";
import { Yenile } from "./yenile";

type Kayit = { durum: string; sonuc: unknown } | null | undefined;
const SONUC = { var: ["Var", "bg-yesil"], yok: ["Yok", "bg-kase"], emin_degil: ["Emin değilim", "bg-fosfor"] } as const;
const ISLAK = { islak: "Islak görünüyor", supheli: "Sonradan resim olarak eklenmiş olabilir", emin_degil: "Islak mı, anlaşılamadı" } as const;

/** Komisyonun ve öğrencinin gördüğü imza ve kaşe ön kontrolü. Karar değildir. */
export function OnKontrolSonucu({ kayit, ogrenci }: { kayit: Kayit; ogrenci?: boolean }) {
  if (kayit?.durum !== "TAMAMLANDI" && !gorselModelAyarli()) return <Elle neden="Yapay zekâ modeli kurulu değil." ogrenci={ogrenci} />;
  if (!kayit) return <Elle neden="Bu belge için ön kontrol yapılmadı." ogrenci={ogrenci} />;
  if (kayit.durum === "HATA") return <Elle neden="Yapay zekâ modeli bu belgeye bakamadı." ogrenci={ogrenci} />;
  if (kayit.durum !== "TAMAMLANDI") return <p className="border-l-4 border-lacivert pl-3">Yapay zekâ imzalara ve kaşeye bakıyor; ekran kartı olmayan bilgisayarda birkaç dakika sürebilir.<Yenile saniye={6} /></p>;
  const maddeler = kayit.sonuc as OnMadde[];
  return (
    <div>
      <ul className="sayfa">
        {maddeler.map((m) => (
          <li key={m.kod} className="border-b border-cizgi px-5 py-3.5 last:border-0">
            <p className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="font-semibold">{m.ad}</span><span className="inline-flex items-baseline gap-2 font-semibold"><i aria-hidden className={`size-2.5 rounded-full ${SONUC[m.sonuc][1]}`} />{SONUC[m.sonuc][0]}</span></p>
            {m.islak && <p className={m.islak === "islak" ? "" : "font-medium"}>{ISLAK[m.islak]}</p>}
            <p className="ipucu">{m.gerekce}</p>
          </li>
        ))}
      </ul>
      <p className="ipucu mt-2">{ogrenci ? "Bu bir ön kontroldür ve yanılabilir. Eksik görünen bir şey varsa göndermeden önce formuna bir daha bak." : "Bu bir ön kontroldür, yanılabilir. Yapay zekâ başvuru reddetmez; son karar komisyonundur."}</p>
    </div>
  );
}

function Elle({ neden, ogrenci }: { neden: string; ogrenci?: boolean }) {
  return <p className="border-l-4 border-fosfor pl-3"><strong>Elle kontrol gerekli.</strong> {neden} {ogrenci ? "Başvurunu yine de gönderebilirsin; imza ve kaşeye komisyon bakar." : "İmzalara ve kaşeye belgeden bak."}</p>;
}

/** Göndermeden önce öğrenciye söylenecek eksikler */
export const onKontrolEksikleri = (kayit: Kayit) =>
  kayit?.durum === "TAMAMLANDI" ? (kayit.sonuc as OnMadde[]).filter((m) => m.sonuc === "yok" || m.islak === "supheli").map((m) => (m.sonuc === "yok" ? `${m.ad} görünmüyor` : `${m.ad} resim olarak eklenmiş görünüyor`)) : [];
