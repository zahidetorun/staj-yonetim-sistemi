"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { bilgiyiEsitle } from "@/lib/chatbot/arama";
import { adSoyadGecerli, ogrenciNoGecerli, yabanciKimlik } from "@/lib/bicim";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { kaydet } from "@/lib/kayit";
import { tcGecerli } from "@/lib/kimlik";
import { rolGerekli } from "@/lib/oturum";
import { ROL_BILGISI, ROLLER } from "@/lib/roller";
import { geciciSifre, ozetle, sifrele } from "@/lib/sifreleme";
import { bugun, dbTarihi, gunGecerli, uzunTarih } from "@/lib/tarih";

const tarih = z.string().refine(gunGecerli, "Geçerli bir tarih seç.");
const bosIse = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === "" || v === null ? undefined : v), s.optional());
const ilkHata = (e: z.ZodError) => ({ hata: e.issues[0].message });

const kullaniciSemasi = z.object({
  ad: z.string().trim().min(1, "Ad yaz.").max(80),
  soyad: z.string().trim().min(1, "Soyad yaz.").max(80),
  eposta: z.string().trim().toLowerCase().pipe(z.email("Geçerli bir e-posta yaz.")),
  telefon: bosIse(z.string().trim().max(30)),
  rol: z.enum(ROLLER, "Rol seç."),
});
const ogrenciSemasi = z.object({
  ogrenciNo: z.string().trim().refine((n) => ogrenciNoGecerli(n, Number(bugun().slice(0, 4))), "Öğrenci numarası 12 hanelidir ve YYYY13709NNN düzenindedir; örneğin 202313709045."),
  tc: z.string().trim().refine(tcGecerli, "TC kimlik numarası hatalı. 11 haneyi kontrol et."),
  dogumTarihi: bosIse(tarih),
  danismanId: bosIse(z.uuid("Danışman seç.")),
  uyruk: bosIse(z.string().trim().regex(/^[\p{L} ]{2,40}$/u, "Uyruğu yalnızca harflerle yaz.")),
}).refine((o) => !yabanciKimlik(o.tc) || o.uyruk, "99 ile başlayan numarada uyruğu da yaz.");

export async function kullaniciEkle(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const ham = Object.fromEntries(veri);
  const s = kullaniciSemasi.safeParse(ham);
  if (!s.success) return ilkHata(s.error);

  let ogrenci;
  if (s.data.rol === "OGRENCI") {
    const o = ogrenciSemasi.safeParse(ham);
    if (!o.success) return ilkHata(o.error);
    if (!adSoyadGecerli(`${s.data.ad} ${s.data.soyad}`)) return { hata: "Ad ve soyad yalnızca harflerden oluşmalı, her sözcük en az iki harf olmalı." };
    const { tc, dogumTarihi, danismanId, ogrenciNo } = o.data;
    if (danismanId && !(await db.kullanici.findFirst({ where: { id: danismanId, rol: "DANISMAN" } }))) return { hata: "Danışman bulunamadı." };
    ogrenci = { create: { ogrenciNo, danismanId, uyruk: yabanciKimlik(tc) ? o.data.uyruk : null, tcSifreli: sifrele(tc), tcOzet: ozetle(tc), dogumTarihi: dogumTarihi && dbTarihi(dogumTarihi) } };
  }

  const sifre = geciciSifre();
  try {
    const k = await db.kullanici.create({ data: { ...s.data, sifreHash: await bcrypt.hash(sifre, 12), ogrenci } });
    await kaydet(y.id, "Kullanıcı eklendi", k.id, ROL_BILGISI[k.rol].ad);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return { hata: "Bu e-posta, öğrenci numarası ya da TC kimlik numarası zaten kayıtlı." };
    throw e;
  }
  revalidatePath("/yonetim/kullanicilar");
  return { tamam: `${s.data.ad} ${s.data.soyad} eklendi.`, geciciSifre: sifre };
}

export async function etkinlikDegistir(id: string, aktif: boolean, _: FormDurumu): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  // Kendi hesabını kapatamadığı için sistemde her zaman en az bir etkin yönetici kalır.
  if (id === y.id) return { hata: "Kendi hesabını kapatamazsın." };
  await db.kullanici.update({ where: { id }, data: { aktif, oturumSurumu: { increment: 1 } } });
  await kaydet(y.id, aktif ? "Hesap açıldı" : "Hesap kapatıldı", id);
  revalidatePath("/yonetim/kullanicilar");
  return null;
}

/** Başkan, üyelerin yetkilerine ek olarak staj kurallarını değiştirir ve süre esnetmelerini görür. Aynı anda bir kişi başkan olur. */
export async function baskanYap(id: string, baskan: boolean, _: FormDurumu): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const oldu = await db.$transaction(async (tx) => {
    if (baskan && (await tx.kullanici.count({ where: { id, rol: "KOMISYON" } }))) await tx.kullanici.updateMany({ where: { baskan: true }, data: { baskan: false } });
    return (await tx.kullanici.updateMany({ where: { id, rol: "KOMISYON" }, data: { baskan } })).count;
  });
  if (!oldu) return { hata: "Yalnızca komisyon üyesi başkan olabilir." };
  await kaydet(y.id, baskan ? "Komisyon başkanı seçildi" : "Komisyon başkanlığı kaldırıldı", id);
  revalidatePath("/yonetim/kullanicilar");
  return null;
}

export async function danismanAta(id: string, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const s = bosIse(z.uuid("Danışman seç.")).safeParse(veri.get("danismanId"));
  if (!s.success) return ilkHata(s.error);
  if (s.data && !(await db.kullanici.count({ where: { id: s.data, rol: "DANISMAN" } }))) return { hata: "Danışman bulunamadı." };
  await db.ogrenci.update({ where: { kullaniciId: id }, data: { danismanId: s.data ?? null } });
  await kaydet(y.id, "Danışman atandı", id);
  revalidatePath("/yonetim/kullanicilar");
  return { tamam: "Danışman kaydedildi." };
}

export async function sifreSifirla(id: string, _: FormDurumu): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  if (id === y.id) return { hata: "Kendi şifreni üstteki menüden değiştir." };
  const sifre = geciciSifre();
  const k = await db.kullanici.update({
    where: { id },
    data: { sifreHash: await bcrypt.hash(sifre, 12), sifreDegistirmeli: true, oturumSurumu: { increment: 1 } },
  });
  await db.girisDenemesi.deleteMany({ where: { eposta: k.eposta, basarili: false } });
  await kaydet(y.id, "Şifre sıfırlandı", id);
  return { geciciSifre: sifre };
}

const ayarSemalari = {
  SAYI: z.string().regex(/^\d{1,3}$/, "0-999 arası bir tam sayı yaz."),
  TARIH: tarih,
  AY_GUN: z.string().refine((g) => gunGecerli(`2001-${g}`), "Tarihi AA-GG biçiminde yaz; örneğin 06-01."),
  EVET_HAYIR: z.enum(["evet", "hayir"]),
  EPOSTA: z.email("Geçerli bir e-posta yaz."),
};
// Planlayıcının anlamlı sonuç verebilmesi için gereken aralıklar
const sayiAraliklari: Record<string, [number, number]> = {
  "staj.isgunu": [1, 60], "staj.haftalik_en_az": [1, 6], "basvuru.donem_ici_son_gun": [1, 28], "basvuru.onceden_gun": [0, 90], "basvuru.yaz_ek_gun": [0, 30],
};

export async function ayarlariKaydet(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI", "KOMISYON");
  if (y.rol === "KOMISYON" && !y.baskan) return { hata: "Staj kurallarını yalnızca komisyon başkanı değiştirebilir." };
  const kayitli = await db.ayar.findMany();
  const degisen: { anahtar: string; deger: string; eski: string }[] = [];
  for (const a of kayitli) {
    const ham = veri.get(a.anahtar);
    if (typeof ham !== "string") continue;
    const s = ayarSemalari[a.tur].safeParse(ham.trim());
    if (!s.success) return { hata: `${a.ad}: ${s.error.issues[0].message}` };
    const aralik = sayiAraliklari[a.anahtar];
    if (aralik && (Number(s.data) < aralik[0] || Number(s.data) > aralik[1]))
      return { hata: `${a.ad}: ${aralik[0]}-${aralik[1]} arası bir sayı yaz.` };
    if (s.data !== a.deger) degisen.push({ anahtar: a.anahtar, deger: s.data, eski: a.deger });
  }
  const son = (ad: string) => degisen.find((d) => d.anahtar === ad)?.deger ?? kayitli.find((a) => a.anahtar === ad)?.deger ?? "";
  if (son("basvuru.yaz_baslangic") >= son("basvuru.yaz_son")) return { hata: "Yaz başvurularının kapanışı açılışından sonra olmalı." };
  if (!degisen.length) return { tamam: "Değişiklik yok." };

  await db.$transaction(degisen.map((d) => db.ayar.update({ where: { anahtar: d.anahtar }, data: { deger: d.deger } })));
  for (const d of degisen) await kaydet(y.id, "Ayar değiştirildi", d.anahtar, `${d.eski} > ${d.deger}`);
  for (const yol of ["/yonetim/ayarlar", "/komisyon/baskan"]) revalidatePath(yol);
  // Chatbot yanıtlarındaki sayı ve tarihler de güncellensin.
  after(() => bilgiyiEsitle());
  return { tamam: `${degisen.length} ayar kaydedildi.` };
}

const olaySemasi = z
  .object({
    ad: z.string().trim().min(2, "Ad yaz.").max(120),
    tur: z.enum(["RESMI_TATIL", "YARIM_GUN", "SINAV", "DERS_DONEMI", "YAZ_OKULU"], "Tür seç."),
    baslangic: tarih,
    bitis: bosIse(tarih),
  })
  .refine((o) => !o.bitis || o.bitis >= o.baslangic, "Bitiş başlangıçtan önce olamaz.");

const takvimDegisti = () => {
  for (const y of ["/yonetim/takvim", "/komisyon/takvim", "/ogrenci"]) revalidatePath(y, "layout");
};

async function olayYaz(id: number | null, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI", "KOMISYON");
  const s = olaySemasi.safeParse(Object.fromEntries(veri));
  if (!s.success) return ilkHata(s.error);
  const { ad, tur, baslangic, bitis = baslangic } = s.data;
  const data = { ad, tur, baslangic: dbTarihi(baslangic), bitis: dbTarihi(bitis) };
  try {
    if (id === null) await db.takvimOlayi.create({ data });
    else if (!(await db.takvimOlayi.updateMany({ where: { id }, data })).count) return { hata: "Bu kayıt silinmiş. Sayfayı yenile." };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { hata: "Bu ad ve başlangıç tarihi takvimde zaten var." };
    throw e;
  }
  await kaydet(y.id, id === null ? "Takvime eklendi" : "Takvim değiştirildi", ad, uzunTarih(baslangic));
  takvimDegisti();
  return { tamam: id === null ? `${ad} eklendi.` : "Kaydedildi." };
}
export const olayEkle = async (_: FormDurumu, veri: FormData): Promise<FormDurumu> => olayYaz(null, veri);
export const olayDegistir = async (id: number, _: FormDurumu, veri: FormData): Promise<FormDurumu> => olayYaz(id, veri);

export async function olaySil(id: number, _: FormDurumu): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI", "KOMISYON");
  const { count } = await db.takvimOlayi.deleteMany({ where: { id } });
  if (count) await kaydet(y.id, "Takvimden silindi", String(id));
  takvimDegisti();
  return null;
}

export async function kuralDegistir(no: number, aktif: boolean, _: FormDurumu): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const k = await db.denetimKurali.update({ where: { no }, data: { aktif } });
  await kaydet(y.id, aktif ? "Denetim kuralı açıldı" : "Denetim kuralı kapatıldı", k.kod);
  revalidatePath("/yonetim/denetim");
  return null;
}

export async function istemKaydet(kod: string, _: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const y = await rolGerekli("YONETICI");
  const s = z.string().trim().min(20, "Komut en az 20 karakter olmalı.").max(4000, "Komut çok uzun.").safeParse(veri.get("metin"));
  if (!s.success) return ilkHata(s.error);
  const i = await db.istemSablonu.update({ where: { kod }, data: { metin: s.data, surum: { increment: 1 } } });
  await kaydet(y.id, "Yapay zekâ komutu değiştirildi", kod, `${i.surum}. sürüm`);
  revalidatePath("/yonetim/denetim");
  return { tamam: "Komut kaydedildi." };
}
