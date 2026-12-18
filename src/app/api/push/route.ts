import { z } from "zod";
import { apiKullanicisi, baskaSiteden, hataYaniti } from "@/lib/api";
import { pushAdresiGecerli } from "@/lib/bildirim-kanallari/kurallar";
import { db } from "@/lib/db";
import { ROLLER } from "@/lib/roller";

const EN_FAZLA_CIHAZ = 8;
const adres = z.string().max(1000);
const sema = z.object({ adres: adres.refine(pushAdresiGecerli), p256dh: z.string().regex(/^[\w-]{80,100}=*$/), auth: z.string().regex(/^[\w-]{16,40}=*$/) });

/** Bu cihazı bildirimlere açar. Aynı tarayıcıda başka hesap açılırsa abonelik yeni hesaba geçer. */
export async function POST(istek: Request) {
  if (baskaSiteden(istek)) return hataYaniti("İstek reddedildi.", 403);
  const k = await apiKullanicisi(...ROLLER);
  if (!k) return hataYaniti("Giriş yap.", 401);
  const s = sema.safeParse(await istek.json().catch(() => null));
  if (!s.success) return hataYaniti("Bu tarayıcının bildirim servisi desteklenmiyor.", 400);
  const { adres, ...anahtarlar } = s.data;
  await db.pushAbonelik.upsert({ where: { adres }, create: { adres, ...anahtarlar, kullaniciId: k.id }, update: { ...anahtarlar, kullaniciId: k.id } });
  const eskiler = await db.pushAbonelik.findMany({ where: { kullaniciId: k.id }, orderBy: { olusturuldu: "desc" }, skip: EN_FAZLA_CIHAZ, select: { adres: true } });
  if (eskiler.length) await db.pushAbonelik.deleteMany({ where: { adres: { in: eskiler.map((e) => e.adres) } } });
  return Response.json({ tamam: true });
}

export async function DELETE(istek: Request) {
  if (baskaSiteden(istek)) return hataYaniti("İstek reddedildi.", 403);
  const k = await apiKullanicisi(...ROLLER);
  if (!k) return hataYaniti("Giriş yap.", 401);
  const s = z.object({ adres }).safeParse(await istek.json().catch(() => null));
  if (!s.success) return hataYaniti("Cihaz bulunamadı.", 400);
  await db.pushAbonelik.deleteMany({ where: { adres: s.data.adres, kullaniciId: k.id } });
  return Response.json({ tamam: true });
}
