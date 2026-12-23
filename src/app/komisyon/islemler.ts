"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ayarlar, stajKurallari, takvimOku } from "@/lib/ayarlar";
import { KAPSAMLAR, type Kapsam } from "@/lib/basvuru";
import { basvuruOku, veriyeCevir } from "@/lib/basvuru-kaydi";
import { bildir, roleBildir } from "@/lib/bildirim";
import { db } from "@/lib/db";
import { ONAY_SONRASI, TALEP_ADI, talepEdilebilir, TUR_ADI } from "@/lib/durum";
import type { FormDurumu } from "@/lib/form";
import { ek3Uret, gonderilebilirler } from "@/lib/gonderim";
import { gerekceIster, stajPlanla } from "@/lib/isgunu";
import { kaydet } from "@/lib/kayit";
import { rolGerekli } from "@/lib/oturum";
import { postaGonder } from "@/lib/posta";
import { bugun, dbTarihi, gunden, uzunTarih } from "@/lib/tarih";

const EN_FAZLA_SECIM = 50;
const idListesi = (veri: FormData) => z.array(z.uuid()).min(1, "Önce listeden öğrenci seç.").max(EN_FAZLA_SECIM, `Bir kerede en çok ${EN_FAZLA_SECIM} öğrenci seçebilirsin.`).safeParse([...new Set(veri.getAll("id"))]);

const KARARLAR = {
  onayla: { durum: "ONAYLANDI", islem: "Başvuru onaylandı", baslik: "Başvurun onaylandı", metin: "SGK girişin yapılınca haber vereceğiz. Giriş tamamlanmadan staja başlama." },
  duzeltme: { durum: "DUZELTME_GEREKLI", islem: "Düzeltme istendi", baslik: "Komisyon düzeltme istedi", metin: "Komisyonun notunu oku, istediği bölümü düzeltip yeniden gönder." },
  reddet: { durum: "RED", islem: "Başvuru reddedildi", baslik: "Başvurun reddedildi", metin: "Komisyonun notunu oku. Yeni bir başvuru yapabilirsin." },
} as const;

export async function kararVer(id: string, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const s = z.object({ karar: z.enum(["onayla", "duzeltme", "reddet"], "Kararını seç."), not: z.string().trim().max(1000, "Not en çok 1000 karakter olabilir.") })
    .safeParse({ karar: veri.get("karar"), not: veri.get("not") ?? "" });
  if (!s.success) return { hata: s.error.issues[0].message };
  const { karar, not } = s.data;
  const kapsam = karar === "duzeltme" ? veri.getAll("kapsam").filter((x): x is Kapsam => typeof x === "string" && Object.hasOwn(KAPSAMLAR, x)) : [];
  if (karar === "duzeltme" && !kapsam.length) return { hata: "Öğrencinin hangi bölümü düzelteceğini seç." };
  if (karar !== "onayla" && not.length < 5) return { hata: "Öğrencinin ne yapacağını bilmesi için bir not yaz." };
  const d = KARARLAR[karar];
  const oldu = await db.$transaction(async (tx) => {
    // Koşullu güncelleme: iki üye aynı anda karar verirse yalnızca ilki geçer.
    const { count } = await tx.stajBasvurusu.updateMany({ where: { id, durum: "KOMISYONDA", incelemeBasladi: { not: null } }, data: { durum: d.durum, komisyonNotu: not || null, duzeltmeKapsami: kapsam } });
    if (!count) return false;
    const b = await tx.stajBasvurusu.findUniqueOrThrow({ where: { id }, select: { ogrenciId: true, tur: true, yurtdisi: true } });
    await tx.durumGecmisi.create({ data: { basvuruId: id, onceki: "KOMISYONDA", yeni: d.durum, yapanId: k.id, aciklama: not || null } });
    const metin = karar === "onayla" && b.yurtdisi ? "Yurtdışı stajında sigortanı kendin yaptırman gerekir." : d.metin;
    await bildir(tx, b.ogrenciId, { baslik: d.baslik, metin: `${TUR_ADI[b.tur]}: ${metin}`, baglanti: `/ogrenci/basvuru/${id}` });
    return true;
  });
  if (!oldu) return { hata: "Bu başvuru incelemeye alınmamış ya da başka bir üye karar vermiş. Sayfayı yenile." };
  await kaydet(k.id, d.islem, id);
  revalidatePath("/komisyon", "layout");
  return { tamam: `${d.islem}.` };
}

/** Başvuruyu kilitler: bu andan sonra öğrenci geri çekemez, belge değiştiremez. */
export async function incelemeyeAl(id: string, _: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const oldu = await db.$transaction(async (tx) => {
    const { count } = await tx.stajBasvurusu.updateMany({ where: { id, durum: "KOMISYONDA", incelemeBasladi: null }, data: { incelemeBasladi: new Date(), inceleyenId: k.id } });
    if (!count) return false;
    const b = await tx.stajBasvurusu.findUniqueOrThrow({ where: { id }, select: { ogrenciId: true, tur: true } });
    await tx.durumGecmisi.create({ data: { basvuruId: id, onceki: "KOMISYONDA", yeni: "KOMISYONDA", yapanId: k.id, aciklama: "İncelemeye alındı" } });
    await bildir(tx, b.ogrenciId, { baslik: "Başvurunuz incelemeye alındı", metin: `${TUR_ADI[b.tur]}: karar çıkana kadar başvuruyu geri çekemez ve değiştiremezsin.`, baglanti: `/ogrenci/basvuru/${id}` });
    return true;
  });
  if (!oldu) return { hata: "Öğrenci başvuruyu geri çekmiş ya da başka bir üye incelemeye almış. Sayfayı yenile." };
  await kaydet(k.id, "Başvuru incelemeye alındı", id);
  revalidatePath("/komisyon", "layout");
  return { tamam: "İncelemeye alındı." };
}

/** Süre kuralını tek başvuruda esnetir. Öğrenciye bildirilmez; kimin yaptığı erişim kaydına yazılır. */
export async function sureEsnet(id: string, esnet: boolean, _: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const { count } = await db.stajBasvurusu.updateMany({ where: { id, sureEsnetildi: esnet ? null : { not: null } }, data: { sureEsnetildi: esnet ? new Date() : null } });
  if (!count) return { hata: "Bu başvurunun durumu değişmiş. Sayfayı yenile." };
  await kaydet(k.id, esnet ? "Başvuru süresi esnetildi" : "Süre esnetmesi geri alındı", id);
  revalidatePath("/komisyon", "layout");
  return { tamam: esnet ? "Süre bu başvuru için esnetildi. Öğrenciye bilgi gitmez." : "Esnetme geri alındı." };
}

/** Dönem kapandığı için gönderemeyen öğrencinin taslağını, numarasından bulup açar. */
export async function numarayaSureEsnet(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const no = String(veri.get("ogrenciNo") ?? "").trim();
  if (!/^\d{12}$/.test(no)) return { hata: "12 haneli öğrenci numarasını yaz." };
  const liste = await db.stajBasvurusu.findMany({ where: { ogrenci: { ogrenciNo: no }, durum: { in: ["TASLAK", "DUZELTME_GEREKLI"] }, sureEsnetildi: null }, select: { id: true } });
  if (!liste.length) return { hata: "Bu numaranın bekleyen bir taslağı yok. Öğrenci önce başvurusunu taslak olarak kaydetmeli." };
  await db.stajBasvurusu.updateMany({ where: { id: { in: liste.map((b) => b.id) } }, data: { sureEsnetildi: new Date() } });
  for (const b of liste) await kaydet(k.id, "Başvuru süresi esnetildi", b.id);
  return { tamam: `${liste.length} taslak için süre esnetildi. Öğrenciye bilgi gitmez; başvurusunu gönderebilir.` };
}

/** Islak imzalı ve kaşeli Staj Başvuru Belgesi elden alınınca işaretlenir. */
export async function belgeTeslimIsaretle(id: string, alindi: boolean, _: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const { count } = await db.stajBasvurusu.updateMany({ where: { id, durum: { in: [...ONAY_SONRASI] }, belgeTeslimAlindi: alindi ? null : { not: null } }, data: { belgeTeslimAlindi: alindi ? dbTarihi(bugun()) : null } });
  if (!count) return { hata: "Bu başvurunun durumu değişmiş. Sayfayı yenile." };
  await kaydet(k.id, alindi ? "Başvuru belgesi elden alındı" : "Başvuru belgesi teslim işareti geri alındı", id);
  revalidatePath("/komisyon", "layout");
  return { tamam: alindi ? "Teslim alındı olarak işaretlendi." : "İşaret geri alındı." };
}

/** Onay sonrası iptal ya da tarih değişikliği isteğine karar verir. */
export async function talepKarari(talepId: number, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("KOMISYON");
  const s = z.object({ karar: z.enum(["kabul", "ret"], "Kararını seç."), yanit: z.string().trim().max(1000, "Not en çok 1000 karakter olabilir.") }).safeParse({ karar: veri.get("karar"), yanit: veri.get("yanit") ?? "" });
  if (!s.success) return { hata: s.error.issues[0].message };
  const { karar, yanit } = s.data;
  if (karar === "ret" && yanit.length < 5) return { hata: "Öğrencinin nedenini bilmesi için bir not yaz." };
  const [kurallar, takvim, ayar] = await Promise.all([stajKurallari(), takvimOku(), ayarlar()]);

  const sonuc = await db.$transaction(async (tx) => {
    const t = await tx.degisiklikTalebi.findUnique({ where: { id: talepId } });
    const b = t && (await basvuruOku(t.basvuruId, undefined, tx));
    if (!t || !b || t.durum !== "BEKLIYOR") return { hata: "Bu istek için karar verilmiş. Sayfayı yenile." };
    if (karar === "kabul" && !talepEdilebilir(t.tur, b.durum)) return { hata: "Başvurunun durumu değişmiş; bu istek artık kabul edilemez." };
    const v = veriyeCevir(b);
    const yeni = t.yeniBaslangic && gunden(t.yeniBaslangic);
    const yeniBitis = yeni && yeni > bugun()
      ? stajPlanla({ baslangic: yeni, donem: v.donem, cumartesi: v.cumartesiDahil, haftaGunleri: v.haftaGunleri, takvim, kurallar, bugun: bugun(), gunSayisi: v.gunSayisi }).bitis : null;
    if (karar === "kabul" && t.tur === "TARIH" && !yeniBitis) return { hata: "İstenen tarih artık uygun değil. İsteği reddedip öğrenciden yeni tarih iste." };
    const { count } = await tx.degisiklikTalebi.updateMany({ where: { id: t.id, durum: "BEKLIYOR" }, data: { durum: karar === "kabul" ? "KABUL" : "RED", yanit: yanit || null, kararVerenId: k.id, kararZamani: new Date() } });
    if (!count) return { hata: "Bu istek için karar verilmiş. Sayfayı yenile." };
    const ogrenci = `${b.ogrenci.kullanici.ad} ${b.ogrenci.kullanici.soyad}`;
    const eski = `${b.baslangic ? uzunTarih(gunden(b.baslangic)) : "?"} - ${b.bitis ? uzunTarih(gunden(b.bitis)) : "?"}`;
    const adres = `/ogrenci/basvuru/${b.id}`;
    if (karar === "ret") {
      await bildir(tx, b.ogrenciId, { baslik: `${TALEP_ADI[t.tur]} isteğin reddedildi`, metin: `${TUR_ADI[b.tur]}: ${yanit}`, baglanti: adres });
      return { id: b.id, tur: t.tur, buro: null };
    }
    if (t.tur === "IPTAL" || !yeni || !yeniBitis) {
      const g = await tx.stajBasvurusu.updateMany({ where: { id: b.id, durum: b.durum }, data: { durum: "IPTAL", komisyonNotu: yanit || null } });
      if (!g.count) throw new Error("Başvurunun durumu işlem sırasında değişti");
      await tx.durumGecmisi.create({ data: { basvuruId: b.id, onceki: b.durum, yeni: "IPTAL", yapanId: k.id, aciklama: "Öğrencinin iptal isteği kabul edildi" } });
      await bildir(tx, b.ogrenciId, { baslik: "Stajın iptal edildi", metin: `${TUR_ADI[b.tur]}: iptal isteğin kabul edildi. Yeni bir başvuru yapabilirsin.`, baglanti: adres });
    } else {
      const g = await tx.stajBasvurusu.updateMany({
        where: { id: b.id, durum: b.durum },
        data: {
          durum: "DUZELTME_GEREKLI", baslangic: dbTarihi(yeni), bitis: dbTarihi(yeniBitis), topluGonderimId: null, incelemeBasladi: null, inceleyenId: null, belgeTeslimAlindi: null,
          duzeltmeKapsami: ["form"], gonderildi: t.olusturuldu, sureEsnetildi: b.sureEsnetildi ?? new Date(), baslangicGerekcesi: gerekceIster({ ...v, baslangic: yeni }, kurallar) ? t.aciklama.slice(0, 500) : null,
          komisyonNotu: `Tarih değişikliğin kabul edildi. Yeni tarihli formu indir, yeniden imzalat ve yükle.${yanit ? ` ${yanit}` : ""}`,
        },
      });
      if (!g.count) throw new Error("Başvurunun durumu işlem sırasında değişti");
      await tx.belge.updateMany({ where: { basvuruId: b.id, tur: { in: ["EK1", "EK1A", "EK2", "ONAYLI_KABUL"] } }, data: { gecerli: false } });
      await tx.durumGecmisi.create({ data: { basvuruId: b.id, onceki: b.durum, yeni: "DUZELTME_GEREKLI", yapanId: k.id, aciklama: `Tarih değişikliği kabul edildi: ${uzunTarih(yeni)} - ${uzunTarih(yeniBitis)}` } });
      await bildir(tx, b.ogrenciId, { baslik: "Tarih değişikliğin kabul edildi", metin: `${TUR_ADI[b.tur]}: yeni tarihli formu indir, imzalatıp yükle ve yeniden gönder. SGK girişin yeni tarihe göre yapılmadan staja başlama.`, baglanti: adres });
    }
    // Büronun listesine girmiş stajda, yapılacak ya da yapılmış SGK girişi değişir.
    if (!["BUROYA_ILETILDI", "SGK_TAMAM", "STAJDA"].includes(b.durum) || b.yurtdisi) return { id: b.id, tur: t.tur, buro: null };
    const metin = `${ogrenci}, ${b.ogrenci.ogrenciNo}: ${eski} tarihli staj ${t.tur === "IPTAL" ? "iptal edildi" : "başka tarihe alındı; yeni liste ayrıca gelecek"}. Yapıldıysa SGK girişinin düzeltilmesi gerekir.`;
    await roleBildir(tx, "BURO", { baslik: t.tur === "IPTAL" ? "Staj iptal edildi" : "Staj tarihi değişti", metin, baglanti: "/buro" });
    return { id: b.id, tur: t.tur, buro: metin };
  });
  if (sonuc.hata !== undefined) return { hata: sonuc.hata };
  await kaydet(k.id, `${TALEP_ADI[sonuc.tur]} isteği ${karar === "kabul" ? "kabul edildi" : "reddedildi"}`, sonuc.id);
  revalidatePath("/komisyon", "layout");
  const alici = ayar.get("buro.eposta");
  if (sonuc.buro && alici) {
    try {
      await postaGonder({ kime: alici, yanitAdresi: k.eposta, konu: sonuc.tur === "IPTAL" ? "Staj iptali" : "Staj tarihi değişikliği", metin: ["Merhaba,", "", sonuc.buro, "", "Kolay gelsin,", `${k.ad} ${k.soyad}`, "Bilgisayar Mühendisliği Staj Komisyonu"].join("\n") });
    } catch (e) {
      console.error("Büroya değişiklik postası gönderilemedi:", e instanceof Error ? e.message : e);
      return { tamam: `Karar kaydedildi, ama ${alici} adresine e-posta gönderilemedi. Büroya ayrıca haber ver.` };
    }
  }
  return { tamam: karar === "kabul" ? "İstek kabul edildi." : "İstek reddedildi." };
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
      await tx.stajBasvurusu.updateMany({ where: { id, incelemeBasladi: null }, data: { incelemeBasladi: new Date(), inceleyenId: k.id } });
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
      await bildir(tx, b.ogrenci.danismanId, { baslik: "Öğrencinin stajı başarılı", metin: `${b.ogrenci.kullanici.ad} ${b.ogrenci.kullanici.soyad}, ${TUR_ADI[b.tur]}. OBS'ye başarılı olarak işleyebilirsin.`, baglanti: "/danisman" });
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
