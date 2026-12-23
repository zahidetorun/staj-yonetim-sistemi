"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { stajKurallari, takvimOku } from "@/lib/ayarlar";
import { basvuruDurumu, basvuruOku, duzenlenebilir, GECERSIZ, sonDenetim, veriyeCevir } from "@/lib/basvuru-kaydi";
import { defterleriIsle, teslimiBildir } from "@/lib/denetim/defter-kuyrugu";
import { denetimleriIsle } from "@/lib/denetim/kuyruk";
import { roleBildir } from "@/lib/bildirim";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { stajPlanla } from "@/lib/isgunu";
import { kaydet } from "@/lib/kayit";
import { ibanGecerli, ibanSade } from "@/lib/kimlik";
import { rolGerekli } from "@/lib/oturum";
import { sifrele } from "@/lib/sifreleme";
import { cepGecerli, dahiliGecerli, telefonGecerli, yetkiliAdiGecerli } from "@/lib/bicim";
import { bugun, dbTarihi, gunGecerli } from "@/lib/tarih";

// Taslak yarım kaydedilebilir: boş alan null olur, dolu alan geçerli olmak zorundadır.
const bosIse = <T extends z.ZodType>(s: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null), s.nullable());
const metin = (ad: string, en: number) => bosIse(z.string().max(en, `${ad} en çok ${en} karakter olabilir.`));
const telefon = (ad: string, gecerli: (t: string) => boolean, ipucu: string) =>
  bosIse(z.string().max(50).regex(/^[\d+()\s/,;.-]+$/, `${ad} yalnızca rakamlardan oluşmalı.`).refine(gecerli, `${ad} geçerli değil. ${ipucu}`));
const HAT = "Alan koduyla yaz; 850'li ve 444'lü numaralar da olur.";
const eposta = (ad: string) => bosIse(z.email(`${ad} geçerli bir adres değil.`).max(120));
const sayi = (ad: string) => bosIse(z.string().regex(/^\d{1,6}$/, `${ad} bir tam sayı olmalı.`).transform(Number).refine((n) => n > 0, `${ad} sıfırdan büyük olmalı.`));
const tarih = bosIse(z.string().refine((g) => gunGecerli(g) && g >= "1950-01-01" && g <= "2099-12-31", "Geçerli bir tarih seç."));
const secim = z.preprocess((v) => v === "on", z.boolean());

const basvuruSemasi = z.object({
  tur: z.enum(["STAJ_I", "STAJ_II"], "Staj türünü seç."),
  donem: z.enum(["YAZ", "DONEM_ICI"], "Dönemi seç."),
  baslangic: tarih,
  cumartesi: secim,
  haftaGunleri: z.array(z.coerce.number().int().min(1).max(6)).max(6).transform((g) => [...new Set(g)].sort()),
  yurtdisi: secim,
  telefon: telefon("Telefonun", cepGecerli, "5 ile başlayan cep telefonunu yaz."),
  dogumTarihi: tarih,
  firmaAd: metin("Firma adı", 150),
  faaliyetAlani: metin("Faaliyet alanı", 120),
  adres: metin("Firma adresi", 250),
  firmaTelefon: telefon("Firma telefonu", telefonGecerli, HAT),
  faks: telefon("Faks", telefonGecerli, HAT),
  firmaEposta: eposta("Firma e-postası"),
  calisanSayisi: sayi("Çalışan sayısı"),
  muhendisSayisi: sayi("Mühendis sayısı"),
  muhendisAlani: metin("Mühendislerin alanı", 100),
  kamuKurumu: secim,
  yetkiliAdSoyad: bosIse(z.string().max(120, "Yetkilinin adı en çok 120 karakter olabilir.").refine(yetkiliAdiGecerli, "Yetkilinin adını ve soyadını yalnızca harflerle yaz.")),
  yetkiliUnvan: metin("Yetkilinin görevi", 100),
  yetkiliEposta: eposta("Yetkilinin e-postası"),
  yetkiliTelefon: telefon("Yetkilinin telefonu", (t) => telefonGecerli(t) || dahiliGecerli(t), "Alan koduyla ya da dahili numara olarak yaz."),
  ucretli: secim,
  devletKatkisi: secim,
  ucretTutari: bosIse(
    z.string().transform((t) => t.replace(/\s|TL|₺/gi, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."))
      .refine((t) => /^\d{1,7}(\.\d{1,2})?$/.test(t) && Number(t) > 0, "Ücreti rakamla yaz; örneğin 8.500 ya da 8500,50.").transform(Number),
  ),
  vergiNo: bosIse(z.string().regex(/^\d{10,11}$/, "Vergi numarası 10 hanelidir (şahıs firmasında 11).")),
  vergiDairesi: metin("Vergi dairesi", 100),
  sgkNo: bosIse(z.string().max(40).regex(/^[\d\s.-]+$/, "SGK işyeri numarası yalnızca rakamlardan oluşur.")),
  bankaAdi: metin("Banka ve şube", 120),
  iban: bosIse(z.string().refine(ibanGecerli, "IBAN hatalı. TR ile başlayan 26 karakteri kontrol et.").transform(ibanSade)),
});

class KullaniciHatasi extends Error {}

/** Aynı öğrencinin eşzamanlı işlemlerini sıraya sokar. */
const ogrenciyiKilitle = (tx: Prisma.TransactionClient, id: string) =>
  tx.$queryRaw`SELECT 1 FROM ogrenci WHERE "kullaniciId" = ${id}::uuid FOR UPDATE`;

export async function basvuruKaydet(id: string | null, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("OGRENCI");
  const s = basvuruSemasi.safeParse({ ...Object.fromEntries(veri), haftaGunleri: veri.getAll("haftaGunleri") });
  if (!s.success) return { hata: s.error.issues[0].message };
  const d = s.data;
  const [kurallar, takvim] = await Promise.all([stajKurallari(), takvimOku()]);

  const donemIci = d.donem === "DONEM_ICI";
  const haftaGunleri = donemIci ? d.haftaGunleri : [];
  const cumartesiDahil = donemIci ? haftaGunleri.includes(6) : d.cumartesi;
  const bitis = d.baslangic
    ? stajPlanla({ baslangic: d.baslangic, donem: d.donem, cumartesi: cumartesiDahil, haftaGunleri, takvim, kurallar, bugun: bugun() }).bitis
    : null;
  const devletKatkisi = d.ucretli && d.devletKatkisi;
  const firma = {
    ad: d.firmaAd ?? "", faaliyetAlani: d.faaliyetAlani, adres: d.adres, telefon: d.firmaTelefon, faks: d.faks, eposta: d.firmaEposta,
    calisanSayisi: d.calisanSayisi, muhendisSayisi: d.muhendisSayisi, muhendisAlani: d.muhendisAlani, kamuKurumu: d.kamuKurumu,
    // Katkı istenmiyorsa banka ve vergi bilgisi hiç saklanmaz.
    vergiNo: devletKatkisi ? d.vergiNo : null, vergiDairesi: devletKatkisi ? d.vergiDairesi : null, sgkNo: devletKatkisi ? d.sgkNo : null,
    bankaAdi: devletKatkisi ? d.bankaAdi : null, ibanSifreli: devletKatkisi && d.iban ? sifrele(d.iban) : null,
  };
  const basvuru = {
    tur: d.tur, donem: d.donem, baslangic: d.baslangic && dbTarihi(d.baslangic), bitis: bitis && dbTarihi(bitis), gunSayisi: bitis ? kurallar.isgunu : null,
    cumartesiDahil, haftaGunleri, yurtdisi: d.yurtdisi, ucretli: d.ucretli, devletKatkisi, ucretTutari: d.ucretli ? d.ucretTutari : null,
    yetkiliAdSoyad: d.yetkiliAdSoyad, yetkiliUnvan: d.yetkiliUnvan, yetkiliEposta: d.yetkiliEposta, yetkiliTelefon: d.yetkiliTelefon,
  };

  let kayitId: string;
  try {
    kayitId = await db.$transaction(async (tx) => {
      await ogrenciyiKilitle(tx, k.id);
      const eski = id ? await basvuruOku(id, k.id, tx) : null;
      if (id && !eski) throw new KullaniciHatasi("Başvuru bulunamadı.");
      if (eski && !duzenlenebilir(eski.durum)) throw new KullaniciHatasi("Bu başvuru komisyona gönderilmiş; artık değiştirilemez.");
      const ayni = await tx.stajBasvurusu.count({
        where: { ogrenciId: k.id, tur: d.tur, durum: { notIn: [...GECERSIZ] }, ...(id && { id: { not: id } }) },
      });
      if (ayni) throw new KullaniciHatasi("Bu staj için zaten bir başvurun var.");

      await tx.kullanici.update({ where: { id: k.id }, data: { telefon: d.telefon } });
      // Kayıtlı doğum tarihi öğrenci tarafından değiştirilemez, yalnızca boşsa girilebilir.
      if (d.dogumTarihi) await tx.ogrenci.updateMany({ where: { kullaniciId: k.id, dogumTarihi: null }, data: { dogumTarihi: dbTarihi(d.dogumTarihi) } });

      if (!eski) {
        const yeni = await tx.stajBasvurusu.create({
          data: { ...basvuru, ogrenci: { connect: { kullaniciId: k.id } }, firma: { create: firma }, durumGecmisi: { create: { yeni: "TASLAK", yapanId: k.id } } },
        });
        return yeni.id;
      }
      const ortak = eski.firmaId ? await tx.stajBasvurusu.count({ where: { firmaId: eski.firmaId, id: { not: eski.id } } }) : 1;
      await tx.stajBasvurusu.update({
        where: { id: eski.id },
        data: { ...basvuru, firma: ortak ? { create: firma } : { update: firma } },
      });
      const yeni = await basvuruOku(eski.id, k.id, tx);
      if (JSON.stringify(veriyeCevir(yeni!)) !== JSON.stringify(veriyeCevir(eski)))
        await tx.belge.updateMany({ where: { basvuruId: eski.id, tur: { in: ["EK1", "EK1A", "EK2"] } }, data: { gecerli: false } });
      return eski.id;
    });
  } catch (e) {
    if (e instanceof KullaniciHatasi) return { hata: e.message };
    throw e;
  }
  revalidatePath("/ogrenci", "layout");
  redirect(`/ogrenci/basvuru/${kayitId}`);
}

export async function basvuruGonder(id: string, _: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli("OGRENCI");
  const hata = await db.$transaction(async (tx) => {
    await ogrenciyiKilitle(tx, k.id);
    const b = await basvuruOku(id, k.id, tx);
    if (!b) return "Başvuru bulunamadı.";
    if (!duzenlenebilir(b.durum)) return "Bu başvuru zaten gönderilmiş.";
    if (!(await basvuruDurumu(b, tx)).gonderilebilir) return "Başvuru henüz hazır değil. Eksikleri tamamlayıp yeniden dene.";
    await tx.stajBasvurusu.update({
      where: { id },
      data: {
        durum: "DENETIMDE", gonderildi: b.gonderildi ?? new Date(), komisyonNotu: null,
        durumGecmisi: { create: { onceki: b.durum, yeni: "DENETIMDE", yapanId: k.id } },
        denetimler: { create: {} },
      },
    });
    return null;
  });
  if (hata) return { hata };
  await kaydet(k.id, "Başvuru gönderildi", id);
  revalidatePath("/ogrenci", "layout");
  // Yanıt gittikten sonra hemen başla; kaçırılırsa arka plandaki kuyruk 10 saniye içinde alır.
  after(() => denetimleriIsle());
  return null;
}

/** Otomatik denetim yanılıyorsa öğrenci belgeyi değiştirmeden komisyona iletebilir; işaretler komisyona görünür. */
export async function denetimeItiraz(id: string, _: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli("OGRENCI");
  const hata = await db.$transaction(async (tx) => {
    await ogrenciyiKilitle(tx, k.id);
    const b = await basvuruOku(id, k.id, tx);
    if (b?.durum !== "DUZELTME_GEREKLI") return "Bu başvuru düzeltme beklemiyor.";
    if (!(await itirazEdilebilir(id))) return "Bu başvuruyu komisyon geri çevirdi; notundaki düzeltmeyi yap.";
    if (!(await basvuruDurumu(b, tx)).gonderilebilir) return "Bilgiler ya da belgeler eksik. Önce onları tamamla.";
    await tx.stajBasvurusu.update({
      where: { id },
      data: { durum: "KOMISYONDA", durumGecmisi: { create: { onceki: b.durum, yeni: "KOMISYONDA", yapanId: k.id, aciklama: "Öğrenci otomatik denetimin yanıldığını bildirdi" } } },
    });
    await roleBildir(tx, "KOMISYON", { baslik: "Denetime itiraz", metin: `${k.ad} ${k.soyad}, belgesinin elle incelenmesini istiyor.`, baglanti: `/komisyon/basvuru/${id}` });
    return null;
  });
  if (hata) return { hata };
  await kaydet(k.id, "Otomatik denetime itiraz edildi", id);
  revalidatePath("/ogrenci", "layout");
  return null;
}

/** Başvuruyu geri çeviren komisyon değil, otomatik denetim mi? */
async function itirazEdilebilir(id: string) {
  const [son, d] = await Promise.all([db.durumGecmisi.findFirst({ where: { basvuruId: id }, orderBy: { id: "desc" } }), sonDenetim(id)]);
  return son?.onceki === "DENETIMDE" && !!d?.kalan.length;
}

export async function taslakSil(id: string, _: FormDurumu): Promise<FormDurumu> {
  const k = await rolGerekli("OGRENCI");
  await db.$transaction(async (tx) => {
    const b = await tx.stajBasvurusu.findFirst({ where: { id, ogrenciId: k.id, durum: "TASLAK" }, select: { firmaId: true } });
    if (!b) return;
    await tx.stajBasvurusu.delete({ where: { id } });
    if (b.firmaId) await tx.firma.deleteMany({ where: { id: b.firmaId, basvurular: { none: {} } } });
  });
  revalidatePath("/ogrenci");
  redirect("/ogrenci");
}

const vlogSemasi = z.url({ protocol: /^https$/, error: "Vlog bağlantısını https:// ile başlayan tam adres olarak yaz." }).max(500);

/** Defteri ve vlogu komisyona teslim eder. */
export async function teslimEt(id: string, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const k = await rolGerekli("OGRENCI");
  const v = vlogSemasi.safeParse(String(veri.get("vlog") ?? "").trim());
  if (!v.success) return { hata: v.error.issues[0].message };
  const hata = await db.$transaction(async (tx) => {
    const b = await tx.stajBasvurusu.findFirst({
      where: { id, ogrenciId: k.id, durum: "TESLIM_BEKLENIYOR" }, select: { id: true, tur: true, _count: { select: { belgeler: { where: { tur: "STAJ_DEFTERI", gecerli: true } } } } },
    });
    if (!b) return "Bu staj teslim beklemiyor. Sayfayı yenile.";
    if (!b._count.belgeler) return "Önce defterinin taranmış PDF'ini yükle.";
    const { count } = await tx.stajBasvurusu.updateMany({ where: { id, durum: "TESLIM_BEKLENIYOR" }, data: { durum: "DEGERLENDIRMEDE", vlogAdresi: v.data, teslimEdildi: new Date(), komisyonNotu: null } });
    if (!count) return "Bu staj teslim beklemiyor. Sayfayı yenile.";
    await tx.durumGecmisi.create({ data: { basvuruId: id, onceki: "TESLIM_BEKLENIYOR", yeni: "DEGERLENDIRMEDE", yapanId: k.id, aciklama: "Defter teslim edildi" } });
    await tx.defterOzeti.deleteMany({ where: { basvuruId: id } });
    await tx.defterOzeti.create({ data: { basvuruId: id } });
    await teslimiBildir(tx, b, `${k.ad} ${k.soyad}`);
    return null;
  });
  if (hata) return { hata };
  await kaydet(k.id, "Staj defteri teslim edildi", id);
  revalidatePath("/ogrenci", "layout");
  after(() => defterleriIsle());
  return null;
}
