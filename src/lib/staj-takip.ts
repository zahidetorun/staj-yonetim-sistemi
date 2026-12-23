import "server-only";
import type { BasvuruDurumu, Prisma } from "@/generated/prisma/client";
import { ayarlar, teslimKurallari } from "./ayarlar";
import { bildir, roleBildir } from "./bildirim";
import { db } from "./db";
import { TUR_ADI } from "./durum";
import { gonderilebilirler } from "./gonderim";
import { buroSonGunu } from "./isgunu";
import { bugun, dbTarihi, gunden, gunEkle, uzunTarih } from "./tarih";
import { sonTeslimGunu } from "./teslim";

/** Tarihi gelen stajları ilerletir: SGK tamam → sürüyor → teslim bekleniyor. Tekrar çalışması zararsızdır. */
export async function stajlariIlerlet() {
  const gun = dbTarihi(bugun());
  const gecis = async (where: Prisma.StajBasvurusuWhereInput, yeni: BasvuruDurumu, aciklama: string, baslik: string, metin: string) => {
    for (const b of await db.stajBasvurusu.findMany({ where, select: { id: true, durum: true, ogrenciId: true, tur: true }, take: 200 }))
      await db.$transaction(async (tx) => {
        const { count } = await tx.stajBasvurusu.updateMany({ where: { id: b.id, durum: b.durum }, data: { durum: yeni } });
        if (!count) return;
        await tx.durumGecmisi.create({ data: { basvuruId: b.id, onceki: b.durum, yeni, aciklama } });
        await bildir(tx, b.ogrenciId, { baslik, metin: `${TUR_ADI[b.tur]}: ${metin}`, baglanti: `/ogrenci/basvuru/${b.id}` });
      });
  };
  await gecis(
    { baslangic: { lte: gun }, OR: [{ durum: "SGK_TAMAM" }, { durum: "ONAYLANDI", yurtdisi: true }] },
    "STAJDA", "Başlangıç tarihi geldi", "Stajın başladı", "Defterini her gün doldur; vlogun için ilk günden görüntü al.",
  );
  await gecis({ durum: "STAJDA", bitis: { lt: gun } }, "TESLIM_BEKLENIYOR", "Staj tarihi doldu", "Defterini teslim et", "Stajın bitti. Defterini ve vlogunu yükle, sicil fişini zarfıyla komisyona ver.");
  // Doğrulanmayan üyelik istekleri TC taşır; bir hafta sonra silinir.
  await db.kullanici.deleteMany({ where: { rol: "OGRENCI", epostaDogrulandi: null, olusturuldu: { lt: new Date(Date.now() - 7 * 86_400_000) } } });
  await hatirlat();
}

/** Yaklaşan tarihleri hatırlatır. Her hatırlatma, tarih değişmedikçe bir kez gider. */
async function hatirlat() {
  const [a, teslim] = await Promise.all([ayarlar(), teslimKurallari()]);
  const gun = bugun();
  const sayi = (ad: string) => Number(a.get(ad) ?? 0);
  const sec = { id: true, ogrenciId: true, tur: true, durum: true, donem: true, baslangic: true, bitis: true } as const;
  type B = Prisma.StajBasvurusuGetPayload<{ select: typeof sec }>;
  const birKez = (b: B, kod: string, baslik: string, metin: string, gorevli?: { rol: "KOMISYON" | "BURO"; baslik: string; metin: string; baglanti: string }) =>
    db.$transaction(async (tx) => {
      const { count } = await tx.hatirlatma.createMany({ data: [{ basvuruId: b.id, kod }], skipDuplicates: true });
      if (!count) return;
      await bildir(tx, b.ogrenciId, { baslik, metin: `${TUR_ADI[b.tur]}: ${metin}`, baglanti: `/ogrenci/basvuru/${b.id}` });
      if (gorevli) await roleBildir(tx, gorevli.rol, { baslik: gorevli.baslik, metin: gorevli.metin, baglanti: gorevli.baglanti });
    });
  const yaklasan = (kala: number, durum: BasvuruDurumu[]) =>
    db.stajBasvurusu.findMany({ where: { durum: { in: durum }, baslangic: { gt: dbTarihi(gun), lte: dbTarihi(gunEkle(gun, kala)) } }, select: sec, take: 500 });

  for (const b of await yaklasan(sayi("onay.hatirlatma_gun"), ["DUZELTME_GEREKLI", "KOMISYONDA"])) {
    const tarih = gunden(b.baslangic!);
    if (b.durum === "DUZELTME_GEREKLI") await birKez(b, `duzeltme:${tarih}`, "Düzeltmen bekleniyor", `stajın ${uzunTarih(tarih)} günü başlıyor ama belgendeki eksik hâlâ duruyor. Düzeltip yeniden gönder.`);
    else await birKez(b, `onay:${tarih}`, "Başvurun henüz onaylanmadı", `stajın ${uzunTarih(tarih)} günü başlıyor. Komisyona hatırlatma gönderdik; onay gelmeden staja başlama.`,
      { rol: "KOMISYON", baslik: "Onay bekleyen yakın tarihli staj", metin: `Staj ${uzunTarih(tarih)} günü başlıyor, başvuru hâlâ inceleme sırasında.`, baglanti: `/komisyon/basvuru/${b.id}` });
  }
  // Büro listeyi, stajın başladığı haftadan önceki çarşamba ister; komisyona salı sabahından itibaren hatırlatılır.
  const bekleyen = (await db.stajBasvurusu.findMany({ where: { ...gonderilebilirler(), baslangic: { gt: dbTarihi(gun), lte: dbTarihi(gunEkle(gun, 14)) } }, select: sec, take: 500 }))
    .filter((b) => gunEkle(buroSonGunu(gunden(b.baslangic!)), -1) <= gun);
  if (bekleyen.length)
    await db.$transaction(async (tx) => {
      const yeni: typeof bekleyen = [];
      for (const b of bekleyen) if ((await tx.hatirlatma.createMany({ data: [{ basvuruId: b.id, kod: `buro:${gunden(b.baslangic!)}` }], skipDuplicates: true })).count) yeni.push(b);
      if (!yeni.length) return;
      const son = yeni.map((b) => buroSonGunu(gunden(b.baslangic!))).sort()[0];
      await roleBildir(tx, "KOMISYON", { baslik: "SGK listesi gönderilmeli", metin: `${yeni.length} onaylı staj henüz büroya gönderilmedi. Büro listeyi en geç ${uzunTarih(son)} çarşamba günü istiyor.`, baglanti: "/komisyon/gonderim" });
    });
  for (const b of await yaklasan(sayi("sgk.kontrol_gun"), ["SGK_TAMAM", "BUROYA_ILETILDI"])) {
    const tarih = gunden(b.baslangic!);
    if (b.durum === "SGK_TAMAM") await birKez(b, `sgk:${tarih}`, "SGK girişini kontrol et", `stajın ${uzunTarih(tarih)} günü başlıyor. e-Devlet'te 4A işe giriş kaydın görünüyor mu, bak.`);
    else await birKez(b, `sgkyok:${tarih}`, "SGK girişin henüz yapılmadı", `stajın ${uzunTarih(tarih)} günü başlıyor. Staj bürosuna hatırlatma gönderdik; girişin görünmeden staja başlama.`,
      { rol: "BURO", baslik: "SGK girişi bekleyen yakın tarihli staj", metin: `Staj ${uzunTarih(tarih)} günü başlıyor, girişi henüz işaretlenmedi.`, baglanti: "/buro" });
  }
  for (const b of await db.stajBasvurusu.findMany({ where: { durum: "TESLIM_BEKLENIYOR" }, select: sec, take: 500 })) {
    const son = sonTeslimGunu({ donem: b.donem, bitis: b.bitis && gunden(b.bitis) }, teslim);
    if (son && gun <= son && gunEkle(gun, 7) >= son) await birKez(b, `teslim:${son}`, "Defter teslimi yaklaşıyor", `defterini, vlogunu ve sicil fişini en geç ${uzunTarih(son)} günü teslim et.`);
  }
}
