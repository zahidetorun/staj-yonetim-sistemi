import type { Metadata } from "next";
import Link from "next/link";
import { Baslik, Bos, Kabuk } from "@/components/kabuk";
import { Simge } from "@/components/simge";
import { db } from "@/lib/db";
import { TUR_ADI } from "@/lib/durum";
import { kaydet } from "@/lib/kayit";
import { rolGerekli } from "@/lib/oturum";
import { dbTarihi, gunden, uzunTarih } from "@/lib/tarih";
import { sicilOrtalamasi } from "@/lib/teslim";

export const metadata: Metadata = { title: "Sicil arşivi" };
const EN_FAZLA = 200;
const metin = (d: string | string[] | undefined) => (typeof d === "string" ? d.trim().slice(0, 80) : "");

export default async function Arsiv({ searchParams }: { searchParams: Promise<{ ara?: string | string[]; yil?: string | string[] }> }) {
  const k = await rolGerekli("KOMISYON");
  const p = await searchParams;
  const ara = metin(p.ara);
  const yil = /^20\d\d$/.test(metin(p.yil)) ? Number(metin(p.yil)) : null;
  const icerir = { contains: ara, mode: "insensitive" as const };
  const where = {
    ...(yil && { teslimAlindi: { gte: dbTarihi(`${yil}-01-01`), lt: dbTarihi(`${yil + 1}-01-01`) } }),
    ...(ara && { basvuru: { OR: [{ firma: { ad: icerir } }, { ogrenci: { OR: [{ ogrenciNo: { contains: ara } }, { kullanici: { OR: [{ ad: icerir }, { soyad: icerir }] } }] } }] } }),
  };
  const [liste, toplam, sinirlar] = await Promise.all([
    db.sicilFisi.findMany({
      where, orderBy: { teslimAlindi: "desc" }, take: EN_FAZLA,
      include: {
        basvuru: { select: { id: true, tur: true, firma: { select: { ad: true } }, ogrenci: { select: { ogrenciNo: true, kullanici: { select: { ad: true, soyad: true } } } }, belgeler: { where: { tur: "SICIL_FISI", gecerli: true }, select: { id: true } } } },
      },
    }),
    db.sicilFisi.count({ where }),
    db.sicilFisi.aggregate({ _min: { teslimAlindi: true }, _max: { teslimAlindi: true } }),
  ]);
  if (ara) await kaydet(k.id, "Sicil arşivinde arama yapıldı");
  const [ilk, son] = [sinirlar._min.teslimAlindi?.getUTCFullYear(), sinirlar._max.teslimAlindi?.getUTCFullYear()];
  const yillar = ilk && son ? Array.from({ length: son - ilk + 1 }, (_, i) => son - i) : [];

  return (
    <Kabuk kullanici={k}>
      <Baslik aciklama="Gizli belge: yalnızca komisyon görür ve her açılış kaydedilir.">Sicil arşivi</Baslik>
      <search>
        <form className="mb-6 flex flex-wrap items-end gap-3">
          <label className="alan grow sm:max-w-sm"><span>Öğrenci, numara ya da firma</span><input className="girdi" type="search" name="ara" defaultValue={ara} /></label>
          <label className="alan"><span>Yıl</span><select className="girdi" name="yil" defaultValue={yil ?? ""}><option value="">Hepsi</option>{yillar.map((y) => <option key={y}>{y}</option>)}</select></label>
          <button className="dugme gap-2"><Simge ad="ara" />Ara</button>
        </form>
      </search>
      {toplam > liste.length && <p className="ipucu mb-3">{toplam} kaydın ilk {liste.length} tanesi gösteriliyor. Daraltmak için ara.</p>}
      {liste.length ? (
        <div className="sayfa overflow-x-auto">
          <table className="tablo">
            <thead><tr><th scope="col">Öğrenci</th><th scope="col">Staj</th><th scope="col">Teslim</th><th scope="col">Ortalama</th><th scope="col">Fiş</th></tr></thead>
            <tbody>
              {liste.map((s) => {
                const o = s.basvuru.ogrenci;
                return (
                  <tr key={s.basvuruId}>
                    <td className="whitespace-nowrap"><Link className="bag font-semibold" href={`/komisyon/basvuru/${s.basvuruId}`}>{o.kullanici.ad} {o.kullanici.soyad}</Link><span className="ipucu block">{o.ogrenciNo}</span></td>
                    <td>{TUR_ADI[s.basvuru.tur]}<span className="ipucu block">{s.basvuru.firma?.ad}</span></td>
                    <td className="whitespace-nowrap">{uzunTarih(gunden(s.teslimAlindi))}</td>
                    <td className="whitespace-nowrap">{sicilOrtalamasi(s).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} / 4</td>
                    <td>{s.basvuru.belgeler[0] && <a className="bag font-semibold text-lacivert" href={`/api/belge/${s.basvuru.belgeler[0].id}`} target="_blank" rel="noopener">Aç<span className="sr-only">: {o.kullanici.ad} {o.kullanici.soyad}</span></a>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <Bos>{ara || yil ? "Eşleşen sicil fişi yok." : "Arşiv boş. Öğrenci defterini teslim edince fişi başvurunun sayfasından ekleyebilirsin."}</Bos>}
    </Kabuk>
  );
}
