"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ayarlar } from "@/lib/ayarlar";
import { bildir, roleBildir } from "@/lib/bildirim";
import { db } from "@/lib/db";
import { TUR_ADI } from "@/lib/durum";
import type { FormDurumu } from "@/lib/form";
import { ek3Uret, gonderilebilirler } from "@/lib/gonderim";
import { kaydet } from "@/lib/kayit";
import { rolGerekli } from "@/lib/oturum";
import { postaGonder } from "@/lib/posta";
import { bugun, uzunTarih } from "@/lib/tarih";

const EN_FAZLA_SECIM = 50;
const idListesi = (veri: FormData) => z.array(z.uuid()).min(1, "Önce listeden öğrenci seç.").max(EN_FAZLA_SECIM, `Bir kerede en çok ${EN_FAZLA_SECIM} öğrenci seçebilirsin.`).safeParse([...new Set(veri.getAll("id"))]);

const KARARLAR = {
  onayla: { durum: "ONAYLANDI", islem: "Başvuru onaylandı", baslik: "Başvurun onaylandı", metin: "SGK girişin yapılınca haber vereceğiz. Giriş tamamlanmadan staja başlama." },
  duzeltme: { durum: "DUZELTME_GEREKLI", islem: "Düzeltme istendi", baslik: "Komisyon düzeltme istedi", metin: "Komisyonun notunu oku, düzeltip yeniden gönder." },
  reddet: { durum: "RED", islem: "Başvuru reddedildi", baslik: "Başvurun reddedildi", metin: "Komisyonun notunu oku. Yeni bir başvuru yapabilirsin." },
} as const;

export async function kararVer(id: string, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const s = z.object({ karar: z.enum(["onayla", "duzeltme", "reddet"], "Kararını seç."), not: z.string().trim().max(1000, "Not en çok 1000 karakter olabilir.") })
    .safeParse({ karar: veri.get("karar"), not: veri.get("not") ?? "" });
  if (!s.success) return { hata: s.error.issues[0].message };
  const { karar, not } = s.data;
  if (karar !== "onayla" && not.length < 5) return { hata: "Öğrencinin ne yapacağını bilmesi için bir not yaz." };
  const d = KARARLAR[karar];
  const oldu = await db.$transaction(async (tx) => {
    // Koşullu güncelleme: iki üye aynı anda karar verirse yalnızca ilki geçer.
    const { count } = await tx.stajBasvurusu.updateMany({ where: { id, durum: "KOMISYONDA" }, data: { durum: d.durum, komisyonNotu: not || null } });
    if (!count) return false;
    const b = await tx.stajBasvurusu.findUniqueOrThrow({ where: { id }, select: { ogrenciId: true, tur: true, yurtdisi: true } });
    await tx.durumGecmisi.create({ data: { basvuruId: id, onceki: "KOMISYONDA", yeni: d.durum, yapanId: k.id, aciklama: not || null } });
    const metin = karar === "onayla" && b.yurtdisi ? "Yurtdışı stajında sigortanı kendin yaptırman gerekir." : d.metin;
    await bildir(tx, b.ogrenciId, { baslik: d.baslik, metin: `${TUR_ADI[b.tur]}: ${metin}`, baglanti: `/ogrenci/basvuru/${id}` });
    return true;
  });
  if (!oldu) return { hata: "Bu başvuru için başka bir üye karar vermiş. Sayfayı yenile." };
  await kaydet(k.id, d.islem, id);
  revalidatePath("/komisyon", "layout");
  return { tamam: `${d.islem}.` };
}

/** Büroya gönderilmemiş onay geri alınabilir. */
export async function onayiGeriAl(id: string, _: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const oldu = await db.$transaction(async (tx) => {
    const { count } = await tx.stajBasvurusu.updateMany({ where: { id, durum: "ONAYLANDI", topluGonderimId: null }, data: { durum: "KOMISYONDA" } });
    if (!count) return false;
    const b = await tx.stajBasvurusu.findUniqueOrThrow({ where: { id }, select: { ogrenciId: true, tur: true } });
    await tx.durumGecmisi.create({ data: { basvuruId: id, onceki: "ONAYLANDI", yeni: "KOMISYONDA", yapanId: k.id, aciklama: "Onay geri alındı" } });
    await bildir(tx, b.ogrenciId, { baslik: "Onayın geri alındı", metin: `${TUR_ADI[b.tur]} başvurun yeniden inceleniyor.`, baglanti: `/ogrenci/basvuru/${id}` });
    return true;
  });
  if (!oldu) return { hata: "Başvuru büroya iletilmiş ya da durumu değişmiş; onay geri alınamaz." };
  await kaydet(k.id, "Onay geri alındı", id);
  revalidatePath("/komisyon", "layout");
  return { tamam: "Onay geri alındı." };
}

/** Yalnızca otomatik denetimde sorun çıkmamış başvurular toplu onaylanabilir; diğerleri tek tek açılır. */
export async function topluOnayla(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const s = idListesi(veri);
  if (!s.success) return { hata: s.error.issues[0].message };
  let sayi = 0;
  for (const id of s.data) {
    const onaylandi = await db.$transaction(async (tx) => {
      const d = await tx.belgeDenetimi.findFirst({ where: { basvuruId: id }, orderBy: { olusturuldu: "desc" }, include: { sonuclar: { where: { durum: "KALDI" } } } });
      if (d?.durum !== "TAMAMLANDI" || d.sonuclar.length) return false;
      const { count } = await tx.stajBasvurusu.updateMany({ where: { id, durum: "KOMISYONDA" }, data: { durum: "ONAYLANDI", komisyonNotu: null } });
      if (!count) return false;
      const b = await tx.stajBasvurusu.findUniqueOrThrow({ where: { id }, select: { ogrenciId: true, tur: true } });
      await tx.durumGecmisi.create({ data: { basvuruId: id, onceki: "KOMISYONDA", yeni: "ONAYLANDI", yapanId: k.id, aciklama: "Toplu onay" } });
      await bildir(tx, b.ogrenciId, { baslik: KARARLAR.onayla.baslik, metin: `${TUR_ADI[b.tur]}: ${KARARLAR.onayla.metin}`, baglanti: `/ogrenci/basvuru/${id}` });
      return true;
    });
    if (onaylandi) {
      sayi++;
      await kaydet(k.id, KARARLAR.onayla.islem, id, "Toplu onay");
    }
  }
  revalidatePath("/komisyon", "layout");
  const kalan = s.data.length - sayi;
  if (!sayi) return { hata: "Seçtiklerin toplu onaylanamadı. Durumları değişmiş olabilir; tek tek aç." };
  return { tamam: `${sayi} başvuru onaylandı.${kalan ? ` ${kalan} tanesi elle incelenmeli.` : ""}` };
}

/** Seçilen onaylı öğrencilerin listesini Excel ekiyle staj bürosuna yollar. */
export async function buroyaGonder(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const s = idListesi(veri);
  if (!s.success) return { hata: s.error.issues[0].message };
  const alici = (await ayarlar()).get("buro.eposta");
  if (!alici) return { hata: "Staj bürosunun e-posta adresi tanımlı değil. Yöneticiye haber ver." };

  // Önce ayır, sonra postala: aynı öğrenci iki ayrı listeyle gidemez.
  const g = await db.$transaction(async (tx) => {
    const g = await tx.topluGonderim.create({ data: { gonderenId: k.id, aliciEposta: alici, ogrenciSayisi: s.data.length } });
    const { count } = await tx.stajBasvurusu.updateMany({ where: { id: { in: s.data }, ...gonderilebilirler() }, data: { topluGonderimId: g.id } });
    if (count !== s.data.length) throw new Error("DEGISMIS");
    return g;
  }).catch((e) => {
    if (e instanceof Error && e.message === "DEGISMIS") return null;
    throw e;
  });
  if (!g) return { hata: "Listedeki bir başvurunun durumu değişmiş. Sayfayı yenileyip yeniden seç." };

  try {
    const { dosya, ilkBaslangic } = await ek3Uret(s.data);
    const n = s.data.length;
    await postaGonder({
      kime: alici, yanitAdresi: k.eposta,
      konu: `Staj SGK girişi: ${n} öğrenci (${uzunTarih(bugun())})`,
      metin: [
        "Merhaba,", "",
        `Bilgisayar Mühendisliği Staj Komisyonu ${n} öğrencinin stajını onayladı. SGK işe giriş bildirimleri için gereken bilgiler ekteki EK-3 listesinde.`,
        ...(ilkBaslangic ? ["", `En erken staj ${uzunTarih(ilkBaslangic)} günü başlıyor. Öğrenciler girişleri görünmeden staja başlayamadığı için bu tarihten önce tamamlanması gerekiyor.`] : []),
        "", "Listede eksik ya da hatalı bir bilgi görürseniz bu e-postayı yanıtlayabilirsiniz.", "", "Kolay gelsin,", `${k.ad} ${k.soyad}`, "Bilgisayar Mühendisliği Staj Komisyonu",
      ].join("\n"),
      ekler: [{ ad: `staj-listesi-${bugun()}.xlsx`, icerik: dosya }],
    });
  } catch (e) {
    const neden = e instanceof Error ? e.message : "Bilinmeyen hata";
    console.error("Toplu gönderim başarısız:", neden);
    await db.$transaction([
      db.stajBasvurusu.updateMany({ where: { topluGonderimId: g.id }, data: { topluGonderimId: null } }),
      db.topluGonderim.update({ where: { id: g.id }, data: { hata: neden.slice(0, 300) } }),
    ]);
    revalidatePath("/komisyon/gonderim");
    return { hata: "E-posta gönderilemedi; öğrenciler listede duruyor. Biraz sonra yeniden dene, sürerse yöneticiye haber ver." };
  }

  await db.$transaction(async (tx) => {
    await tx.topluGonderim.update({ where: { id: g.id }, data: { gonderildi: new Date() } });
    const liste = await tx.stajBasvurusu.findMany({ where: { topluGonderimId: g.id }, select: { id: true } });
    await tx.stajBasvurusu.updateMany({ where: { topluGonderimId: g.id }, data: { durum: "BUROYA_ILETILDI" } });
    await tx.durumGecmisi.createMany({ data: liste.map((b) => ({ basvuruId: b.id, onceki: "ONAYLANDI" as const, yeni: "BUROYA_ILETILDI" as const, yapanId: k.id })) });
    await roleBildir(tx, "BURO", { baslik: "Yeni staj listesi", metin: `${liste.length} öğrencinin SGK girişi bekleniyor.`, baglanti: "/buro" });
  });
  await kaydet(k.id, "Büroya liste gönderildi", g.id, `${s.data.length} öğrenci`);
  revalidatePath("/komisyon", "layout");
  return { tamam: `${s.data.length} öğrencinin listesi ${alici} adresine gönderildi.` };
}

const SONUCLAR = {
  kabul: { durum: "KABUL", islem: "Staj kabul edildi", baslik: "Stajın kabul edildi" },
  geri: { durum: "TESLIM_BEKLENIYOR", islem: "Defter geri çevrildi", baslik: "Defterinde düzeltme gerekli" },
  ret: { durum: "RED", islem: "Staj reddedildi", baslik: "Stajın reddedildi" },
} as const;

/** Defter ve sicil fişi incelendikten sonra stajın sonucu */
export async function sonucVer(id: string, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const s = z.object({ sonuc: z.enum(["kabul", "geri", "ret"], "Sonucu seç."), gun: z.coerce.number().int().optional(), not: z.string().trim().max(1000, "Not en çok 1000 karakter olabilir.") })
    .safeParse({ sonuc: veri.get("sonuc"), gun: veri.get("gun") || undefined, not: veri.get("not") ?? "" });
  if (!s.success) return { hata: s.error.issues[0].message };
  const { sonuc, gun, not } = s.data;
  if (sonuc !== "kabul" && not.length < 5) return { hata: "Öğrencinin nedenini bilmesi için bir not yaz." };
  const d = SONUCLAR[sonuc];

  const hata = await db.$transaction(async (tx) => {
    const b = await tx.stajBasvurusu.findUnique({
      where: { id }, select: { durum: true, tur: true, ogrenciId: true, gunSayisi: true, sicilFisi: { select: { basvuruId: true } }, ogrenci: { select: { danismanId: true, kullanici: { select: { ad: true, soyad: true } } } } },
    });
    if (b?.durum !== "DEGERLENDIRMEDE") return "Bu stajın durumu değişmiş. Sayfayı yenile.";
    const enCok = b.gunSayisi ?? 0;
    if (sonuc === "kabul") {
      if (!b.sicilFisi) return "Önce sicil fişini arşivle; fiş olmadan staj kabul edilemez.";
      if (!gun || gun < 1 || gun > enCok) return `Kabul edilen gün 1-${enCok} arasında olmalı.`;
      if (gun < enCok && not.length < 5) return "Bir kısmı kabul edilen stajda nedenini not olarak yaz.";
    }
    const { count } = await tx.stajBasvurusu.updateMany({
      where: { id, durum: "DEGERLENDIRMEDE" },
      data: { durum: d.durum, komisyonNotu: not || null, ...(sonuc === "kabul" ? { kabulEdilenGun: gun } : sonuc === "geri" ? { teslimEdildi: null } : {}) },
    });
    if (!count) return "Bu stajın durumu değişmiş. Sayfayı yenile.";
    if (sonuc === "geri") {
      // Yeni defter istenir; eski özet geçersizdir.
      await tx.defterOzeti.deleteMany({ where: { basvuruId: id } });
      await tx.belge.updateMany({ where: { basvuruId: id, tur: "STAJ_DEFTERI" }, data: { gecerli: false } });
    }
    await tx.durumGecmisi.create({ data: { basvuruId: id, onceki: "DEGERLENDIRMEDE", yeni: d.durum, yapanId: k.id, aciklama: sonuc === "kabul" ? `${gun} işgünü kabul edildi${not ? `. ${not}` : ""}` : not } });
    const metin = sonuc === "kabul" ? `${gun} işgünün kabul edildi.${gun! < enCok ? " Komisyonun notunu oku." : ""}` : "Komisyonun notunu oku.";
    await bildir(tx, b.ogrenciId, { baslik: d.baslik, metin: `${TUR_ADI[b.tur]}: ${metin}`, baglanti: `/ogrenci/basvuru/${id}` });
    if (sonuc === "kabul" && b.ogrenci.danismanId)
      await bildir(tx, b.ogrenci.danismanId, { baslik: "Not girilecek staj var", metin: `${b.ogrenci.kullanici.ad} ${b.ogrenci.kullanici.soyad}, ${TUR_ADI[b.tur]}`, baglanti: "/danisman" });
    return null;
  });
  if (hata) return { hata };
  await kaydet(k.id, d.islem, id);
  revalidatePath("/komisyon", "layout");
  return { tamam: `${d.islem}.` };
}

/** Okunamayan defteri yeniden sıraya alır. */
export async function defteriYenidenOku(id: string, _: FormDurumu): Promise<FormDurumu> {
  await rolGerekli("KOMISYON");
  const { count } = await db.defterOzeti.updateMany({ where: { basvuruId: id, durum: "HATA" }, data: { durum: "BEKLIYOR", deneme: 0, basladi: null, hata: null } });
  revalidatePath(`/komisyon/basvuru/${id}`);
  return count ? { tamam: "Defter yeniden okunmak üzere sıraya alındı." } : { hata: "Defter zaten okunuyor." };
}
