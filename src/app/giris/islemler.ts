"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import type { FormDurumu } from "@/lib/form";
import { bekleyenKod, cihaziHatirla, girisKoduSorulsun, kodDogrula, kodGonder } from "@/lib/giris-kodu";
import { kaydet } from "@/lib/kayit";
import { kodOku } from "@/lib/kod";
import { istekIp, oturumAc, oturumdaki, oturumKapat } from "@/lib/oturum";
import { ROL_BILGISI } from "@/lib/roller";

const PENCERE_DK = 15;
const HESAP_SINIRI = 5;
const IP_SINIRI = 50; // kampüs ağı tek IP'den çıkabilir
// Hesap yokken de aynı süre harcansın; yanıt süresinden e-posta tahmin edilemesin.
const BOS_HASH = bcrypt.hashSync("olmayan-hesap", 12);

const girisSemasi = z.object({
  kullanici: z.string().trim().toLowerCase().min(3).max(200),
  sifre: z.string().min(1).max(200),
});

export async function girisYap(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const s = girisSemasi.safeParse({ kullanici: veri.get("kullanici"), sifre: veri.get("sifre") });
  if (!s.success) return { hata: "Öğrenci numaranı ya da e-postanı ve şifreni yaz." };
  const { kullanici, sifre } = s.data;
  const k = await db.kullanici.findFirst({ where: kullanici.includes("@") ? { eposta: kullanici } : { ogrenci: { ogrenciNo: kullanici } } });
  // Numara ve e-postayla yapılan denemeler aynı sayaca yazılır.
  const eposta = k?.eposta ?? kullanici;
  const ip = await istekIp();

  const zaman = { gte: new Date(Date.now() - PENCERE_DK * 60_000) };
  const [hesap, adres] = await Promise.all([
    db.girisDenemesi.count({ where: { eposta, basarili: false, zaman } }),
    db.girisDenemesi.count({ where: { ip, basarili: false, zaman } }),
  ]);
  if (hesap >= HESAP_SINIRI || adres >= IP_SINIRI)
    return { hata: `Çok fazla hatalı deneme yapıldı. ${PENCERE_DK} dakika sonra yeniden dene.` };

  const dogru = (await bcrypt.compare(sifre, k?.sifreHash ?? BOS_HASH)) && !!k?.aktif;
  await db.girisDenemesi.create({ data: { eposta, ip, basarili: dogru } });
  if (!dogru || !k) return { hata: "Kullanıcı adı ya da şifre hatalı. Hesabın yoksa üye ol." };

  await db.girisDenemesi.deleteMany({ where: { eposta, basarili: false } });
  // Üyeliğini yarıda bırakan öğrenci, kodu buradan alıp tamamlar.
  const uyelik = !k.epostaDogrulandi;
  if (uyelik || (await girisKoduSorulsun(k))) {
    const hata = await kodGonder({ kullaniciId: k.id, eposta: k.eposta, uyelik });
    if (hata) return { hata };
    redirect("/giris/kod");
  }
  await oturumAc(k);
  await kaydet(k.id, "Giriş yapıldı");
  redirect(k.sifreDegistirmeli ? "/sifre" : ROL_BILGISI[k.rol].yol);
}

export async function kodlaGir(_: FormDurumu, veri: FormData): Promise<FormDurumu> {
  const kod = kodOku(veri.get("kod"));
  if (!kod) return { hata: "Postadaki 6 rakamı yaz." };
  const s = await kodDogrula(kod);
  if (!s) return { hata: "Kod hatalı ya da süresi dolmuş. En son gelen kodu yaz ya da yeni kod iste." };
  const k = s.kullanici;
  if (!k.aktif) return { hata: "Hesabın kapalı. Komisyona yaz." };
  if (!k.epostaDogrulandi) {
    await db.kullanici.update({ where: { id: k.id }, data: { epostaDogrulandi: new Date() } });
    await kaydet(k.id, "Üyelik doğrulandı");
  }
  if (veri.get("hatirla") === "evet") await cihaziHatirla(k);
  await oturumAc(k);
  await kaydet(k.id, "Giriş yapıldı", undefined, "E-posta koduyla");
  redirect(k.sifreDegistirmeli ? "/sifre" : ROL_BILGISI[k.rol].yol);
}

export async function yeniKod(_: FormDurumu): Promise<FormDurumu> {
  const i = await bekleyenKod();
  if (!i) return { hata: "Bu isteğin süresi dolmuş. Giriş sayfasından yeniden başla." };
  const hata = await kodGonder({ id: i.id, kullaniciId: i.kullaniciId, eposta: i.eposta, uyelik: i.uyelik });
  return hata ? { hata } : { tamam: "Yeni kod gönderildi. Öncekiler artık geçmez." };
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
