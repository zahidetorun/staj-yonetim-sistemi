import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Baslik, Kabuk } from "@/components/kabuk";
import { stajKurallari, takvimOku } from "@/lib/ayarlar";
import type { BasvuruVerisi } from "@/lib/basvuru";
import { GECERSIZ } from "@/lib/basvuru-kaydi";
import { db } from "@/lib/db";
import { tcMaskele } from "@/lib/kimlik";
import { rolGerekli } from "@/lib/oturum";
import { coz } from "@/lib/sifreleme";
import { bugun, gunden } from "@/lib/tarih";
import { Adimlar } from "@/components/basvuru-adimlari";
import { BasvuruFormu } from "../formu";

export const metadata: Metadata = { title: "Staj başvurusu" };

export default async function YeniBasvuru({ searchParams }: { searchParams: Promise<{ tur?: string | string[] }> }) {
  const k = await rolGerekli("OGRENCI");
  const tur = (await searchParams).tur === "STAJ_II" ? "STAJ_II" : "STAJ_I";
  const [o, mevcut, takvim, kurallar] = await Promise.all([
    db.ogrenci.findUniqueOrThrow({ where: { kullaniciId: k.id }, select: { ogrenciNo: true, dogumTarihi: true, tcSifreli: true, oncekiStaj: true } }),
    db.stajBasvurusu.findFirst({ where: { ogrenciId: k.id, tur, durum: { notIn: [...GECERSIZ] } }, select: { id: true } }),
    takvimOku(), stajKurallari(),
  ]);
  if (mevcut) redirect(`/ogrenci/basvuru/${mevcut.id}`);
  const ilk: BasvuruVerisi = {
    tur, donem: "YAZ", baslangic: null, cumartesiDahil: false, haftaGunleri: [], gunSayisi: kurallar.isgunu, yurtdisi: false, ucretli: false, devletKatkisi: false, ucretTutari: null,
    ek: { sorumluAdSoyad: null, sorumluUnvan: null, gerekce: null, dersDurumu: null, dersGunleri: [] },
    ogrenci: { ad: k.ad, soyad: k.soyad, eposta: k.eposta, telefon: k.telefon, ogrenciNo: o.ogrenciNo, tc: tcMaskele(coz(o.tcSifreli)), dogumTarihi: o.dogumTarihi && gunden(o.dogumTarihi), oncekiStaj: o.oncekiStaj },
    firma: {
      ad: null, faaliyetAlani: null, telefon: null, faks: null, eposta: null, adres: null, calisanSayisi: null, muhendisSayisi: null, muhendisAlani: null,
      kamuKurumu: false, vergiNo: null, vergiDairesi: null, sgkNo: null, bankaAdi: null, iban: null,
    },
    yetkili: { adSoyad: null, unvan: null, eposta: null, telefon: null },
  };
  return (
    <Kabuk kullanici={k}>
      <p className="mb-3"><Link className="bag" href="/ogrenci">Stajlarım</Link></p>
      <Baslik aciklama="Resmî formlar bu bilgilerle doldurulur. Firmadan almadıklarını boş bırakıp sonra tamamlayabilirsin.">Staj başvurusu</Baslik>
      <Adimlar etkin={1} />
      <BasvuruFormu id={null} adim={1} kapsam={[]} ilk={ilk} takvim={takvim} kurallar={kurallar} bugun={bugun()} />
    </Kabuk>
  );
}
