import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { stajKurallari, takvimOku } from "./ayarlar";
import { basvuruyuDenetle, donemEngeli, ekBelgeler, eksikAlanlar, gerekceEksik, gerekenBelgeler, type BasvuruVerisi, type DigerStaj } from "./basvuru";
import { db } from "./db";
import { TUR_ADI } from "./durum";
import { coz } from "./sifreleme";
import { bugun, gunden } from "./tarih";

export const DUZENLENEBILIR = ["TASLAK", "DUZELTME_GEREKLI"] as const;
export const duzenlenebilir = (durum: string) => (DUZENLENEBILIR as readonly string[]).includes(durum);
/** Bu durumdaki başvuru yeni başvuruya ve tarih çakışmasına engel olmaz. */
export const GECERSIZ = ["RED", "IPTAL"] as const;

const iliskiler = {
  firma: true,
  ogrenci: { include: { kullanici: { select: { ad: true, soyad: true, eposta: true, telefon: true } } } },
  belgeler: { orderBy: [{ tur: "asc" }, { surum: "desc" }], include: { onKontrol: { select: { durum: true, sonuc: true } } } },
} satisfies Prisma.StajBasvurusuInclude;

export type BasvuruKaydi = Prisma.StajBasvurusuGetPayload<{ include: typeof iliskiler }>;

export const basvuruOku = (id: string, ogrenciId?: string, baglanti: Prisma.TransactionClient = db) =>
  baglanti.stajBasvurusu.findFirst({ where: { id, ogrenciId }, include: iliskiler });

export function veriyeCevir(b: BasvuruKaydi): BasvuruVerisi {
  const { firma: f, ogrenci: o } = b;
  return {
    tur: b.tur, donem: b.donem, baslangic: b.baslangic && gunden(b.baslangic), cumartesiDahil: b.cumartesiDahil,
    haftaGunleri: b.haftaGunleri, gunSayisi: b.gunSayisi ?? 20, yurtdisi: b.yurtdisi,
    ogrenci: {
      ...o.kullanici, ogrenciNo: o.ogrenciNo, tc: coz(o.tcSifreli), uyruk: o.uyruk, dogumTarihi: o.dogumTarihi && gunden(o.dogumTarihi), oncekiStaj: o.oncekiStaj,
    },
    firma: {
      ad: f?.ad || null, faaliyetAlani: f?.faaliyetAlani ?? null, telefon: f?.telefon ?? null, faks: f?.faks ?? null, eposta: f?.eposta ?? null,
      adres: f?.adres ?? null, calisanSayisi: f?.calisanSayisi ?? null, muhendisSayisi: f?.muhendisSayisi ?? null, muhendisAlani: f?.muhendisAlani ?? null,
      kamuKurumu: f?.kamuKurumu ?? false, vergiNo: f?.vergiNo ?? null, vergiDairesi: f?.vergiDairesi ?? null, sgkNo: f?.sgkNo ?? null,
      bankaAdi: f?.bankaAdi ?? null, iban: f?.ibanSifreli ? coz(f.ibanSifreli) : null,
    },
    yetkili: { adSoyad: b.yetkiliAdSoyad, unvan: b.yetkiliUnvan, eposta: b.yetkiliEposta, telefon: b.yetkiliTelefon },
    ucretli: b.ucretli, devletKatkisi: b.devletKatkisi, ucretTutari: b.ucretTutari === null ? null : Number(b.ucretTutari),
    ek: { sorumluAdSoyad: b.sorumluAdSoyad, sorumluUnvan: b.sorumluUnvan, gerekce: b.baslangicGerekcesi, dersDurumu: b.dersDurumu, dersGunleri: b.dersGunleri },
  };
}

/** Son otomatik denetim, sorunlu kurallar önce */
export async function sonDenetim(basvuruId: string) {
  const d = await db.belgeDenetimi.findFirst({
    where: { basvuruId }, orderBy: { olusturuldu: "desc" }, include: { sonuclar: { include: { kural: true }, orderBy: { kuralNo: "asc" } } },
  });
  if (!d) return null;
  const sec = (...durumlar: string[]) => d.sonuclar.filter((s) => durumlar.includes(s.durum));
  return { ...d, kalan: sec("KALDI"), uyari: sec("UYARI"), gecen: sec("GECTI"), atlanan: sec("ATLANDI") };
}

/** Öğrencinin bu başvuru dışındaki geçerli stajları */
async function digerBasvurular(b: BasvuruKaydi, baglanti: Prisma.TransactionClient) {
  return baglanti.stajBasvurusu.findMany({
    where: { ogrenciId: b.ogrenciId, id: { not: b.id }, durum: { notIn: [...GECERSIZ] } },
    select: { tur: true, durum: true, baslangic: true, bitis: true, kabulEdilenGun: true },
  });
}

/** Başvurunun gönderilmeye ne kadar hazır olduğunu tek yerden hesaplar. */
export async function basvuruDurumu(b: BasvuruKaydi, baglanti: Prisma.TransactionClient = db) {
  const [kurallar, takvim, digerleri] = await Promise.all([stajKurallari(), takvimOku(), digerBasvurular(b, baglanti)]);
  const veri = veriyeCevir(b);
  const digerStajlar: DigerStaj[] = digerleri.flatMap((d) =>
    d.baslangic && d.bitis ? [{ ad: TUR_ADI[d.tur], baslangic: gunden(d.baslangic), bitis: gunden(d.bitis) }] : [],
  );
  // Düzeltme için geri dönen başvuruda süre, ilk gönderim gününe göre değerlendirilir.
  const basvuruGunu = b.gonderildi ? gunden(new Date(b.gonderildi.getTime() + 3 * 3_600_000)) : bugun();
  const { plan, bulgular } = basvuruyuDenetle({ veri, takvim, kurallar, basvuruGunu, bugun: bugun(), digerStajlar, sureEsnek: !!b.sureEsnetildi });
  const eksikler = [...eksikAlanlar(veri), ...(gerekceEksik(veri, kurallar) ? ["Pazartesi dışında başlama sebebin"] : [])];
  const bilgilerTamam = eksikler.length === 0 && !!plan?.bitis && bulgular.every((x) => x.tur !== "hata");
  const gerekenler = gerekenBelgeler(veri).map((tur) => ({ tur, belge: b.belgeler.find((x) => x.tur === tur && x.gecerli) ?? null }));
  const ekler = ekBelgeler({ donem: b.donem, dersDurumu: b.dersDurumu }).map((tur) => ({ tur, belge: b.belgeler.find((x) => x.tur === tur && x.gecerli) ?? null }));
  const engel = donemEngeli(veri, kurallar, basvuruGunu);
  const oncekiStajlar = [...(veri.ogrenci.oncekiStaj ? [veri.ogrenci.oncekiStaj] : []), ...digerleri.filter((d) => d.durum === "KABUL").map((d) => `${TUR_ADI[d.tur]}, ${d.kabulEdilenGun ?? 0} işgünü`)];
  return {
    veri, plan, bulgular, eksikler, bilgilerTamam, gerekenler, ekler, oncekiStajlar, isgunu: veri.gunSayisi, engel,
    gonderilebilir: bilgilerTamam && !engel && gerekenler.every((g) => g.belge) && ekler.every((g) => g.belge),
  };
}
