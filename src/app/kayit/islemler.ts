"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { adSoyadGecerli, ogrenciNoGecerli, yabanciKimlik } from "@/lib/bicim";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { kodGonder } from "@/lib/giris-kodu";
import { hizSiniri } from "@/lib/hiz-siniri";
import { tcGecerli } from "@/lib/kimlik";
import { istekIp } from "@/lib/oturum";
import { ozetle, sifrele } from "@/lib/sifreleme";
import { bugun, dbTarihi, gunGecerli } from "@/lib/tarih";
import { numaraUyumlu, okulEpostasi } from "@/lib/uyelik";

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

  const hata = await kodGonder({ kullaniciId: id, eposta, uyelik: true });
  if (hata) return { hata };
  redirect("/giris/kod");
}
