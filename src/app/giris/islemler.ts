"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { kaydet } from "@/lib/kayit";
import { istekIp, oturumAc, oturumdaki, oturumKapat } from "@/lib/oturum";
import { ROL_BILGISI } from "@/lib/roller";

const PENCERE_DK = 15;
const HESAP_SINIRI = 5;
const IP_SINIRI = 50; // kampüs ağı tek IP'den çıkabilir
// Hesap yokken de aynı süre harcansın; yanıt süresinden e-posta tahmin edilemesin.
const BOS_HASH = bcrypt.hashSync("olmayan-hesap", 12);

const girisSemasi = z.object({
  eposta: z.string().trim().toLowerCase().pipe(z.email()),
  sifre: z.string().min(1).max(200),
});

export async function girisYap(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const s = girisSemasi.safeParse({ eposta: veri.get("eposta"), sifre: veri.get("sifre") });
  if (!s.success) return { hata: "E-posta adresini ve şifreni yaz." };
  const { eposta, sifre } = s.data;
  const ip = await istekIp();

  const zaman = { gte: new Date(Date.now() - PENCERE_DK * 60_000) };
  const [hesap, adres] = await Promise.all([
    db.girisDenemesi.count({ where: { eposta, basarili: false, zaman } }),
    db.girisDenemesi.count({ where: { ip, basarili: false, zaman } }),
  ]);
  if (hesap >= HESAP_SINIRI || adres >= IP_SINIRI)
    return { hata: `Çok fazla hatalı deneme yapıldı. ${PENCERE_DK} dakika sonra yeniden dene.` };

  const k = await db.kullanici.findUnique({ where: { eposta } });
  const dogru = (await bcrypt.compare(sifre, k?.sifreHash ?? BOS_HASH)) && !!k?.aktif;
  await db.girisDenemesi.create({ data: { eposta, ip, basarili: dogru } });
  if (!dogru || !k) return { hata: "E-posta ya da şifre hatalı. Hesabın yoksa staj komisyonuna yaz." };

  await db.girisDenemesi.deleteMany({ where: { eposta, basarili: false } });
  await oturumAc(k);
  await kaydet(k.id, "Giriş yapıldı");
  redirect(k.sifreDegistirmeli ? "/sifre" : ROL_BILGISI[k.rol].yol);
}

export async function cikisYap() {
  await oturumKapat();
  redirect("/giris?cikis=1");
}

const sifreSemasi = z
  .object({ eski: z.string().min(1), yeni: z.string().min(10).refine((s) => Buffer.byteLength(s) <= 72), tekrar: z.string() });

export async function sifreDegistir(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const o = await oturumdaki();
  if (!o) redirect("/giris");
  const s = sifreSemasi.safeParse(Object.fromEntries(veri));
  if (!s.success) return { hata: "Yeni şifre en az 10, en çok 72 karakter olmalı." };
  if (s.data.yeni !== s.data.tekrar) return { hata: "Yeni şifreler birbiriyle aynı değil." };
  if (s.data.yeni === s.data.eski) return { hata: "Yeni şifre eskisinden farklı olmalı." };
  const { sifreHash } = await db.kullanici.findUniqueOrThrow({ where: { id: o.id }, select: { sifreHash: true } });
  if (!(await bcrypt.compare(s.data.eski, sifreHash))) return { hata: "Şu anki şifren hatalı." };

  // Sürüm artınca diğer cihazlardaki oturumlar kapanır.
  const k = await db.kullanici.update({
    where: { id: o.id },
    data: { sifreHash: await bcrypt.hash(s.data.yeni, 12), sifreDegistirmeli: false, oturumSurumu: { increment: 1 } },
  });
  await oturumAc(k);
  await kaydet(k.id, "Şifre değiştirildi");
  redirect(ROL_BILGISI[k.rol].yol);
}
