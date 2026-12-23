import type { Metadata } from "next";
import Link from "next/link";
import { BasvuruTablosu, basvuruIliskileri, denetimBayragi } from "@/components/basvuru-tablosu";
import { Form, Gonder } from "@/components/form";
import { Baslik, Bos, Kabuk } from "@/components/kabuk";
import { Simge } from "@/components/simge";
import { db } from "@/lib/db";
import type { Durum } from "@/lib/durum";
import { rolGerekli } from "@/lib/oturum";
import { numarayaSureEsnet, topluOnayla } from "../islemler";

export const metadata: Metadata = { title: "Başvurular" };

const GORUNUMLER: Record<string, { ad: string; durumlar: Durum[] }> = {
  inceleme: { ad: "İnceleme bekleyen", durumlar: ["KOMISYONDA"] },
  duzeltme: { ad: "Düzeltmede", durumlar: ["DENETIMDE", "DUZELTME_GEREKLI"] },
  onayli: { ad: "Onaylı", durumlar: ["ONAYLANDI", "BUROYA_ILETILDI", "SGK_TAMAM", "STAJDA"] },
  teslim: { ad: "Teslim ve değerlendirme", durumlar: ["TESLIM_BEKLENIYOR", "DEGERLENDIRMEDE"] },
  biten: { ad: "Sonuçlanan", durumlar: ["KABUL", "RED", "IPTAL"] },
};
const metin = (d: string | string[] | undefined) => (typeof d === "string" ? d.trim().slice(0, 80) : "");

export default async function Basvurular({ searchParams }: { searchParams: Promise<{ gorunum?: string | string[]; ara?: string | string[] }> }) {
  const k = await rolGerekli("KOMISYON");
  const p = await searchParams;
  const ara = metin(p.ara);
  const istenen = metin(p.gorunum);
  const secili = Object.hasOwn(GORUNUMLER, istenen) ? istenen : "inceleme";
  const icerir = { contains: ara, mode: "insensitive" as const };
  // Arama bütün durumlarda yapılır; taslaklar komisyona görünmez.
  const where = ara
    ? { durum: { not: "TASLAK" as const }, OR: [{ firma: { ad: icerir } }, { ogrenci: { OR: [{ ogrenciNo: { contains: ara } }, { kullanici: { OR: [{ ad: icerir }, { soyad: icerir }] } }] } }] }
    : { durum: { in: GORUNUMLER[secili].durumlar } };
  const [sayilar, satirlar] = await Promise.all([
    db.stajBasvurusu.groupBy({ by: ["durum"], _count: true }),
    db.stajBasvurusu.findMany({ where, include: { ...basvuruIliskileri, ...denetimBayragi }, orderBy: { gonderildi: "asc" }, take: 300 }),
  ]);
  const say = (d: Durum[]) => sayilar.filter((s) => d.includes(s.durum)).reduce((t, s) => t + s._count, 0);
  const onayaUygun = (b: (typeof satirlar)[number]) => b.denetimler[0]?.durum === "TAMAMLANDI" && b.denetimler[0].sonuclar.every((s) => s.durum !== "KALDI");
  const uygunlar = new Set(satirlar.filter(onayaUygun).map((b) => b.id));

  return (
    <Kabuk kullanici={k}>
      <Baslik aciklama="En eski başvuru en üstte.">Başvurular</Baslik>
      <search>
        <form className="sayfa mb-6 flex max-w-md items-center rounded-full! pl-5 text-soluk" action="/komisyon/basvurular">
          <Simge ad="ara" />
          <input className="min-h-12 w-full rounded-full bg-transparent px-3 text-murekkep" type="search" name="ara" defaultValue={ara} placeholder="Öğrenci, numara ya da firma" aria-label="Başvuru ara" />
        </form>
      </search>
      {ara ? <p className="mb-5">“{ara}” için {satirlar.length} sonuç. <Link className="bag" href="/komisyon/basvurular">Aramayı temizle</Link></p> : (
        <nav aria-label="Başvuru durumu" className="mb-5 flex flex-wrap gap-2">
          {Object.entries(GORUNUMLER).map(([anahtar, g]) => (
            <Link
              key={anahtar} href={`/komisyon/basvurular?gorunum=${anahtar}`} aria-current={secili === anahtar ? "page" : undefined}
              className="rounded-full bg-buz px-4 py-2 text-lacivert hover:bg-sis aria-[current]:bg-lacivert aria-[current]:font-semibold aria-[current]:text-white"
            >
              {g.ad} ({say(g.durumlar)})
            </Link>
          ))}
        </nav>
      )}
      {!satirlar.length ? <Bos>{ara ? "Eşleşen başvuru yok." : "Bu durumda başvuru yok."}</Bos>
        : !ara && secili === "inceleme" && uygunlar.size ? (
          <Form eylem={topluOnayla} className="grid gap-5">
            <p className="max-w-2xl text-soluk">Denetimde sorun çıkmayanları seçip birlikte onaylayabilirsin. Diğerlerini açıp tek tek incelemen gerekir.</p>
            <BasvuruTablosu satirlar={satirlar} ayrintiYolu="/komisyon/basvuru" secilebilir={(b) => uygunlar.has(b.id)} />
            <div><Gonder onay="Seçtiğin başvurular onaylansın mı? Öğrencilere bildirim gider.">Seçilenleri onayla</Gonder></div>
          </Form>
        ) : <BasvuruTablosu satirlar={satirlar} ayrintiYolu="/komisyon/basvuru" />}
      <details className="sayfa mt-10 p-5">
        <summary className="cursor-pointer font-semibold">Süresi kapanan bir öğrenciye başvuru izni ver</summary>
        <Form temizle eylem={numarayaSureEsnet} className="mt-4 grid max-w-xl gap-3">
          <label className="alan"><span>Öğrenci numarası</span><input className="girdi" name="ogrenciNo" inputMode="numeric" maxLength={12} required /><span className="ipucu">Öğrencinin bekleyen taslağı için yaz başvurusunun kapanışı aranmaz. Öğrenciye bu izinden söz edilmez, kullanımın erişim kaydına yazılır.</span></label>
          <div><Gonder>Süreyi esnet</Gonder></div>
        </Form>
      </details>
    </Kabuk>
  );
}
