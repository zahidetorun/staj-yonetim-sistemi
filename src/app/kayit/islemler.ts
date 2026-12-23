"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { adSoyadGecerli, ogrenciNoGecerli, yabanciKimlik } from "@/lib/bicim";
import { siteAdresi } from "@/lib/bildirim-kanallari/ayar";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { hizSiniri } from "@/lib/hiz-siniri";
import { kaydet } from "@/lib/kayit";
import { tcGecerli } from "@/lib/kimlik";
import { istekIp } from "@/lib/oturum";
import { postaGonder } from "@/lib/posta";
import { ozetle, sifrele } from "@/lib/sifreleme";
import { bugun, dbTarihi, gunGecerli } from "@/lib/tarih";
import { dogrulamaJetonu, dogrulamaOku, numaraUyumlu, okulEpostasi } from "@/lib/uyelik";

const ipIzni = hizSiniri(30, 60 * 60_000); // kampüs ağı tek IP'den çıkabilir
const adresIzni = hizSiniri(4, 60 * 60_000);

const bosIse = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === "" ? undefined : v), s.optional());
const sema = z.object({
  ogrenciNo: z.string().trim().refine((n) => ogrenciNoGecerli(n, Number(bugun().slice(0, 4))), "Öğrenci numarası 12 hanelidir ve YYYY13709NNN düzenindedir."),
  ad: z.string().trim().min(2, "Adını yaz.").max(80),
  soyad: z.string().trim().min(2, "Soyadını yaz.").max(80),
  eposta: z.string().trim().toLowerCase().pipe(z.email("Geçerli bir e-posta yaz.")).refine((e) => okulEpostasi(e), "Okul e-postanı yaz."),
  tc: z.string().trim().refine(tcGecerli, "TC kimlik numarası hatalı. 11 haneyi kontrol et."),
  uyruk: bosIse(z.string().trim().regex(/^[\p{L} ]{2,40}$/u, "Uyruğu yalnızca harflerle yaz.")),
  dogumTarihi: z.string().refine((g) => gunGecerli(g) && g < bugun(), "Doğum tarihini seç."),
  danismanId: bosIse(z.uuid("Danışman seç.")),
  sifre: z.string().min(10, "Şifre en az 10 karakter olmalı.").refine((s) => Buffer.byteLength(s) <= 72, "Şifre en çok 72 karakter olabilir."),
  tekrar: z.string(),
}).refine((g) => g.sifre === g.tekrar, "Şifreler birbiriyle aynı değil.")
  .refine((g) => adSoyadGecerli(`${g.ad} ${g.soyad}`), "Ad ve soyad yalnızca harflerden oluşmalı, her sözcük en az iki harf olmalı.")
  .refine((g) => !yabanciKimlik(g.tc) || g.uyruk, "99 ile başlayan numarada uyruğunu da yaz.")
  .refine((g) => numaraUyumlu(g.eposta, g.ogrenciNo), "E-posta adresindeki numara öğrenci numaranla aynı değil.");

const IMZA = ["", "Balıkesir Üniversitesi Bilgisayar Mühendisliği", "Staj Yönetim Sistemi"];

export async function uyeOl(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const s = sema.safeParse(Object.fromEntries(veri));
  if (!s.success) return { hata: s.error.issues[0].message };
  const { ogrenciNo, ad, soyad, eposta, tc, uyruk, dogumTarihi, danismanId, sifre } = s.data;
  if (!ipIzni(await istekIp()) || !adresIzni(eposta)) return { hata: "Çok sık denendi. Bir saat sonra yeniden dene." };
  if (danismanId && !(await db.kullanici.count({ where: { id: danismanId, rol: "DANISMAN", aktif: true } }))) return { hata: "Danışman bulunamadı." };

  const tcOzet = ozetle(tc);
  const ayni = { OR: [{ eposta }, { ogrenci: { OR: [{ ogrenciNo }, { tcOzet }] } }] };
  const sifreHash = await bcrypt.hash(sifre, 12);
  let id: string | null = null;
  try {
    id = await db.$transaction(async (tx) => {
      // Doğrulanmamış eski denemeler yer tutmaz; doğrulanmış hesaba dokunulmaz.
      await tx.kullanici.deleteMany({ where: { ...ayni, rol: "OGRENCI", epostaDogrulandi: null } });
      if (await tx.kullanici.count({ where: ayni })) return null;
      const k = await tx.kullanici.create({
        data: {
          eposta, ad, soyad, sifreHash, rol: "OGRENCI", sifreDegistirmeli: false, epostaDogrulandi: null,
          ogrenci: { create: { ogrenciNo, danismanId, uyruk: yabanciKimlik(tc) ? uyruk : null, tcSifreli: sifrele(tc), tcOzet, dogumTarihi: dbTarihi(dogumTarihi) } },
        },
      });
      return k.id;
    });
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
  }

  const site = await siteAdresi();
  try {
    // Bu bilgilerle bir hesap olduğu ekranda söylenmez; yalnızca adresin sahibine yazılır.
    await postaGonder(id ? {
      kime: eposta, konu: "Staj sistemi üyeliğini doğrula",
      metin: [`Merhaba ${ad},`, "", "Üyeliğini tamamlamak için 24 saat içinde şu bağlantıyı aç:", `${site}/kayit/dogrula?j=${await dogrulamaJetonu(id)}`, "", "Bu isteği sen yapmadıysan bu postayı silebilirsin.", ...IMZA].join("\n"),
    } : {
      kime: eposta, konu: "Staj sisteminde bir hesap zaten var",
      metin: ["Merhaba,", "", "Bu e-posta, öğrenci numarası ya da TC kimlik numarasıyla kayıtlı bir hesap var; yeni hesap açılmadı.", `Giriş için: ${site}/giris`, "Şifreni unuttuysan ya da hesabı sen açmadıysan staj komisyonuna yaz.", ...IMZA].join("\n"),
    });
  } catch (e) {
    console.error("Doğrulama postası gönderilemedi:", e instanceof Error ? e.message : e);
    return { hata: "Doğrulama postası gönderilemedi. Biraz sonra yeniden dene; sürerse komisyona yaz." };
  }
  return { tamam: `${eposta} adresine bir bağlantı gönderdik. Üyeliğin, bağlantıyı açınca tamamlanır. Posta gelmediyse istenmeyen klasörüne bak.` };
}

export async function epostaDogrula(jeton: string, _: FormDurumu): Promise<FormDurumu> {
  const id = await dogrulamaOku(jeton);
  const k = id && (await db.kullanici.findUnique({ where: { id }, select: { epostaDogrulandi: true } }));
  if (!k) return { hata: "Bağlantının süresi dolmuş ya da daha yeni bir üyelik isteği var. Yeniden üye ol." };
  if (!k.epostaDogrulandi) {
    await db.kullanici.update({ where: { id }, data: { epostaDogrulandi: new Date() } });
    await kaydet(id, "Üyelik doğrulandı");
  }
  redirect("/giris?dogrulandi=1");
}
