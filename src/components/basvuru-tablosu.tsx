import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { DurumEtiketi } from "./kabuk";
import { TumunuSec } from "./tumunu-sec";
import { DONEM_ADI, TUR_ADI, type Durum } from "@/lib/durum";
import { gunden, kisaTarih, uzunTarih } from "@/lib/tarih";

export type Satir = {
  id: string; durum: Durum; donem: keyof typeof DONEM_ADI; tur: keyof typeof TUR_ADI;
  baslangic: Date | null; bitis: Date | null; gunSayisi: number | null; kabulEdilenGun: number | null;
  firma: { ad: string } | null;
  denetimler?: { durum: string; sonuclar: { durum: string }[] }[];
  ogrenci: { ogrenciNo: string; kullanici: { ad: string; soyad: string } };
};

/** Komisyon listesindeki yeşil/sarı/kırmızı bayrak */
export const denetimBayragi = {
  denetimler: {
    orderBy: { olusturuldu: "desc" }, take: 1,
    select: { durum: true, sonuclar: { where: { durum: { in: ["KALDI", "UYARI"] } }, select: { durum: true } } },
  },
} satisfies Prisma.StajBasvurusuInclude;

function Bayrak({ d }: { d: NonNullable<Satir["denetimler"]>[number] | undefined }) {
  if (!d || d.durum === "HATA") return <span className="ipucu block">Denetlenmedi, elle incele</span>;
  if (d.durum !== "TAMAMLANDI") return <span className="ipucu block">Denetleniyor</span>;
  const kaldi = d.sonuclar.filter((s) => s.durum === "KALDI").length;
  const uyari = d.sonuclar.length - kaldi;
  const [renk, metin] = kaldi ? ["bg-kase", `${kaldi} sorun${uyari ? `, ${uyari} uyarı` : ""}`] : uyari ? ["bg-fosfor", `${uyari} uyarı`] : ["bg-yesil", "Denetimden geçti"];
  return <span className="mt-1 flex items-baseline gap-2 text-sm"><i aria-hidden className={`size-2.5 shrink-0 rounded-full ${renk}`} />{metin}</span>;
}

/** Sorgularda kullanılacak ilişkiler; TC ve telefon bilerek alınmaz. */
export const basvuruIliskileri = {
  firma: { select: { ad: true } },
  ogrenci: { select: { ogrenciNo: true, kullanici: { select: { ad: true, soyad: true } } } },
} as const;

export function BasvuruTablosu({ satirlar, ayrintiYolu, secilebilir, sutun = "hepsi" }: {
  satirlar: Satir[]; ayrintiYolu?: string;
  /** Yan sütunlu dar sayfalarda yalnızca biri gösterilir */
  sutun?: "hepsi" | "tarih" | "denetim";
  /** Verilirse satır başına onay kutusu koyar; false dönen satır seçilemez. Tablo bir <Form> içinde olmalıdır. */
  secilebilir?: (s: Satir) => boolean;
}) {
  return (
    <div className="sayfa overflow-x-auto">
      <table className="tablo">
        <thead>
          <tr>{secilebilir && <th scope="col" className="w-10"><TumunuSec /></th>}<th scope="col">Öğrenci</th><th scope="col">Staj</th><th scope="col">Firma</th>{sutun !== "denetim" && <th scope="col">Tarihler</th>}{sutun !== "tarih" && <th scope="col">{sutun === "denetim" ? "Denetim" : "Durum"}</th>}</tr>
        </thead>
        <tbody>
          {satirlar.map((b) => (
            <tr key={b.id}>
              {secilebilir && <td><input type="checkbox" name="id" value={b.id} disabled={!secilebilir(b)} aria-label={`${b.ogrenci.kullanici.ad} ${b.ogrenci.kullanici.soyad} seç`} className="size-4.5 accent-lacivert disabled:opacity-30" /></td>}
              <td className="whitespace-nowrap">
                {ayrintiYolu ? (
                  <Link className="bag font-semibold" href={`${ayrintiYolu}/${b.id}`}>{b.ogrenci.kullanici.ad} {b.ogrenci.kullanici.soyad}</Link>
                ) : (
                  <span className="font-semibold">{b.ogrenci.kullanici.ad} {b.ogrenci.kullanici.soyad}</span>
                )}
                <span className="ipucu block">{b.ogrenci.ogrenciNo}</span></td>
              <td className="whitespace-nowrap">{TUR_ADI[b.tur]}<span className="ipucu block">{DONEM_ADI[b.donem]}</span></td>
              <td>{b.firma?.ad ?? "Seçilmedi"}</td>
              {sutun !== "denetim" && <td className="whitespace-nowrap">
                {b.baslangic && b.bitis ? `${kisaTarih(gunden(b.baslangic))} - ${uzunTarih(gunden(b.bitis))}` : "Seçilmedi"}
                <span className="ipucu block">{b.kabulEdilenGun !== null ? `${b.kabulEdilenGun} işgünü kabul edildi` : b.gunSayisi !== null && `${b.gunSayisi} işgünü`}</span>
              </td>}
              {sutun !== "tarih" && <td className="whitespace-nowrap">{sutun === "hepsi" && <DurumEtiketi durum={b.durum} />}{b.denetimler && <Bayrak d={b.denetimler[0]} />}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
