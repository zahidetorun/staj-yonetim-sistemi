import "server-only";
import { basvuruDurumu, basvuruOku } from "../basvuru-kaydi";
import { bildir, roleBildir } from "../bildirim";
import { db } from "../db";
import { TUR_ADI } from "../durum";
import { dosyaCoz } from "../sifreleme";
import { bugun, gunden } from "../tarih";
import { belgeSonuclariniEkle, bilgiKurallari, karar } from "./kurallar";
import { onKontrolSonucu } from "./on-kontrol";
import { belgeKurallari, belgeyiOku, firmaAlani } from "./servis";

const EN_FAZLA_DENEME = 3;

/** Sıradaki denetimi ayırır. Yarıda kalmış işler (sunucu kapanması) 10 dakika sonra yeniden alınır. */
async function siradakiniAl() {
  const satir = await db.$queryRaw<{ id: string; basvuruId: string; deneme: number }[]>`
    UPDATE belge_denetimi SET durum = 'CALISIYOR', basladi = now(), deneme = deneme + 1
    WHERE id = (
      SELECT id FROM belge_denetimi
      WHERE (durum = 'BEKLIYOR' AND (basladi IS NULL OR basladi < now() - interval '30 seconds'))
         OR (durum = 'CALISIYOR' AND basladi < now() - interval '10 minutes')
      ORDER BY "olusturuldu" LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING id, "basvuruId", deneme`;
  return satir[0] ?? null;
}

async function denetle(basvuruId: string) {
  const b = await basvuruOku(basvuruId);
  if (!b || b.durum !== "DENETIMDE") return null;
  const d = await basvuruDurumu(b);
  const [tanimlar, sablonlar, alan] = await Promise.all([
    db.denetimKurali.findMany(), db.belgeSablonu.findMany({ select: { kod: true, revizyonNo: true } }), firmaAlani(d.veri.firma.faaliyetAlani),
  ]);
  let s = { ...bilgiKurallari(d.veri, d.bulgular, Number(bugun().slice(0, 4))), firma_alani: alan };
  for (const { tur, belge } of d.gerekenler) {
    if (!belge || !b.bitis) throw new Error("Denetlenecek belge yok");
    const model = await onKontrolSonucu(belge.id);
    const icerik = await db.belgeIcerigi.findUniqueOrThrow({ where: { belgeId: belge.id } });
    s = belgeSonuclariniEkle(s, tur, belgeKurallari(await belgeyiOku({
      tur, veri: dosyaCoz(icerik.veriSifreli, belge.id), mime: belge.mimeTuru, yuklendi: belge.yuklendi, basvuru: d.veri, bitis: gunden(b.bitis),
      revizyon: sablonlar.find((x) => x.kod === tur)?.revizyonNo ?? null,
    }), model, d.veri, tur, belge.yuklendi)) as typeof s;
  }
  return karar(tanimlar, s);
}

/** "Eksikler: Firma kaşesi, Öğrenci imzası ve tarihi." */
const eksikleriYaz = async (satirlar: { kuralNo: number; durum: string }[]) => {
  const adlar = await db.denetimKurali.findMany({ where: { no: { in: satirlar.filter((x) => x.durum === "KALDI").map((x) => x.kuralNo) } }, orderBy: { no: "asc" }, select: { ad: true } });
  return adlar.length ? `Eksikler: ${adlar.map((a) => a.ad).join(", ")}.` : "Denetimde eksik bulundu.";
};

async function sonuclandir(id: string, basvuruId: string, sonuc: Awaited<ReturnType<typeof denetle>>, hata?: string) {
  const eksikler = sonuc?.geriDonsun ? await eksikleriYaz(sonuc.satirlar) : "";
  await db.$transaction(async (tx) => {
    // Öğrenci bu sırada başvurusunu geri çektiyse denetim kaydı silinmiştir; sonucu kullanılmaz.
    const kayit = await tx.belgeDenetimi.updateMany({ where: { id }, data: { durum: hata ? "HATA" : "TAMAMLANDI", hata, bitti: new Date() } });
    if (!kayit.count) return;
    if (sonuc) {
      await tx.kuralSonucu.deleteMany({ where: { denetimId: id } });
      await tx.kuralSonucu.createMany({ data: sonuc.satirlar.map((x) => ({ ...x, denetimId: id })) });
    }
    const yeni = sonuc?.geriDonsun ? ("DUZELTME_GEREKLI" as const) : ("KOMISYONDA" as const);
    const { count } = await tx.stajBasvurusu.updateMany({ where: { id: basvuruId, durum: "DENETIMDE" }, data: { durum: yeni } });
    if (!count) return;
    const b = await tx.stajBasvurusu.findUniqueOrThrow({
      where: { id: basvuruId }, select: { tur: true, ogrenciId: true, ogrenci: { select: { kullanici: { select: { ad: true, soyad: true } } } } },
    });
    const kisi = `${b.ogrenci.kullanici.ad} ${b.ogrenci.kullanici.soyad}`;
    if (yeni === "DUZELTME_GEREKLI")
      await bildir(tx, b.ogrenciId, { baslik: "Belgende düzeltme gerekli", metin: `${TUR_ADI[b.tur]} başvurunu düzeltip yeniden yükle. ${eksikler}`, baglanti: `/ogrenci/basvuru/${basvuruId}` });
    else {
      await bildir(tx, b.ogrenciId, { baslik: "Başvurun komisyona ulaştı", metin: `${TUR_ADI[b.tur]} başvurun inceleme sırasında.`, baglanti: `/ogrenci/basvuru/${basvuruId}` });
      await roleBildir(tx, "KOMISYON", { baslik: "Yeni başvuru", metin: `${kisi}, ${TUR_ADI[b.tur]}`, baglanti: `/komisyon/basvuru/${basvuruId}` });
    }
    await tx.durumGecmisi.create({
      data: { basvuruId, onceki: "DENETIMDE", yeni, aciklama: hata ? "Otomatik denetim yapılamadı" : sonuc?.geriDonsun ? "Otomatik denetim eksik buldu" : "Otomatik denetim tamamlandı" },
    });
  });
}

const durumu = globalThis as unknown as { denetimCalisiyor?: boolean };

/** Bekleyen denetimleri sırayla işler. Aynı anda tek döngü çalışır. */
export async function denetimleriIsle() {
  if (durumu.denetimCalisiyor) return;
  durumu.denetimCalisiyor = true;
  try {
    for (let is = await siradakiniAl(); is; is = await siradakiniAl()) {
      try {
        await sonuclandir(is.id, is.basvuruId, await denetle(is.basvuruId));
      } catch (e) {
        const neden = e instanceof Error ? e.message : "Bilinmeyen hata";
        console.error(`Denetim başarısız (${is.deneme}. deneme):`, neden);
        // Servis çalışmıyor diye öğrenci bekletilmez: son denemeden sonra komisyon elle inceler.
        if (is.deneme >= EN_FAZLA_DENEME) await sonuclandir(is.id, is.basvuruId, null, neden.slice(0, 300));
        else await db.belgeDenetimi.updateMany({ where: { id: is.id }, data: { durum: "BEKLIYOR" } });
      }
    }
  } finally {
    durumu.denetimCalisiyor = false;
  }
}
