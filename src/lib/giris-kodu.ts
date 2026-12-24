import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { postaAyari, siteAdresi } from "./bildirim-kanallari/ayar";
import { db } from "./db";
import { hizSiniri } from "./hiz-siniri";
import { CIHAZ_GUN, cihazJetonu, cihazTaniniyor, KOD_DENEME, KOD_DK, kodGerekli, kodJetonu, kodJetonuOku, kodOzeti, kodUret } from "./kod";
import { postaGonder } from "./posta";

const KOD_CEREZI = "sys_kod";
const CIHAZ_CEREZI = "sys_cihaz";
const gonderimIzni = hizSiniri(5, 15 * 60_000);
const cerezAyari = (saniye: number) => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.CEREZ_GUVENLI === "1", path: "/", maxAge: saniye });

type Istek = { id: string; kullaniciId: string | null; eposta: string; uyelik: boolean };
const IMZA = ["", "Balıkesir Üniversitesi Bilgisayar Mühendisliği", "Staj Yönetim Sistemi"];

async function postala(i: Istek, kod: string) {
  if (!i.kullaniciId) {
    // Bu bilgilerle bir hesap olduğu ekranda söylenmez; yalnızca adresin sahibine yazılır.
    return postaGonder({
      kime: i.eposta, konu: "Staj sisteminde bir hesap zaten var",
      metin: ["Merhaba,", "", "Bu e-posta, öğrenci numarası ya da TC kimlik numarasıyla kayıtlı bir hesap var; yeni hesap açılmadı.", `Giriş için: ${await siteAdresi()}/giris`, "Şifreni unuttuysan ya da hesabı sen açmadıysan staj komisyonuna yaz.", ...IMZA].join("\n"),
    });
  }
  const [ne, uyari] = i.uyelik
    ? ["Üyelik kodun", "Bu isteği sen yapmadıysan bu postayı silebilirsin."]
    : ["Giriş kodun", "Giriş yapmaya çalışan sen değilsen şifreni başkası biliyor olabilir; hemen değiştir. Bu kodu kimseyle paylaşma."];
  const sure = `Kod ${KOD_DK} dakika geçerlidir.`;
  await postaGonder({
    kime: i.eposta, konu: `${ne}: ${kod}`,
    metin: ["Merhaba,", "", `${ne}: ${kod}`, "", sure, uyari, ...IMZA].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#1b2540">
<p style="font-size:18px;font-weight:bold;margin:0 0 20px">Staj Yönetim Sistemi</p>
<p style="margin:0 0 8px">${ne}:</p>
<p style="font-size:34px;font-weight:bold;letter-spacing:8px;background:#eef2fb;border-radius:12px;padding:18px;text-align:center;margin:0 0 20px">${kod}</p>
<p style="margin:0 0 8px">${sure}</p>
<p style="margin:0 0 20px;color:#5b6478">${uyari}</p>
<p style="margin:0;font-size:12px;color:#5b6478">Balıkesir Üniversitesi Bilgisayar Mühendisliği</p>
</div>`,
  });
}

/** Kodu üretir, postalar ve bu tarayıcıyı kod ekranına hazırlar. Sorun varsa kullanıcıya gösterilecek metni döndürür. */
export async function kodGonder(g: Omit<Istek, "id"> & { id?: string }): Promise<string | null> {
  if (!gonderimIzni(g.eposta)) return "Çok sık kod istendi. 15 dakika sonra yeniden dene.";
  const i: Istek = { ...g, id: g.id ?? randomUUID() };
  const kod = kodUret();
  try {
    await postala(i, kod);
  } catch (e) {
    console.error("Kod postası gönderilemedi:", e instanceof Error ? e.message : e);
    return "Kod postası gönderilemedi. Biraz sonra yeniden dene; sürerse komisyona yaz.";
  }
  const yeni = { ozet: kodOzeti(i.id, kod), deneme: 0, bitis: new Date(Date.now() + KOD_DK * 60_000) };
  // Süresi dolan satır bir saat daha durur ki aynı ekrandan yeni kod istenebilsin.
  await db.girisKodu.deleteMany({ where: { bitis: { lt: new Date(Date.now() - 60 * 60_000) } } });
  await db.girisKodu.upsert({ where: { id: i.id }, create: { ...i, ...yeni }, update: yeni });
  (await cookies()).set(KOD_CEREZI, await kodJetonu(i.id), cerezAyari(60 * 60));
  return null;
}

export async function bekleyenKod() {
  const id = await kodJetonuOku((await cookies()).get(KOD_CEREZI)?.value);
  return id ? db.girisKodu.findUnique({ where: { id }, include: { kullanici: true } }) : null;
}

/** Doğruysa kodu harcar ve satırı döndürür. Deneme sayısı karşılaştırmadan önce artar; aynı anda gelen istekler sınırı aşamaz. */
export async function kodDogrula(kod: string) {
  const i = await bekleyenKod();
  if (!i) return null;
  const { count } = await db.girisKodu.updateMany({ where: { id: i.id, deneme: { lt: KOD_DENEME }, bitis: { gt: new Date() } }, data: { deneme: { increment: 1 } } });
  if (!count || !i.kullanici) return null;
  if (!(await db.girisKodu.deleteMany({ where: { id: i.id, ozet: kodOzeti(i.id, kod) } })).count) return null;
  (await cookies()).delete(KOD_CEREZI);
  return { uyelik: i.uyelik, kullanici: i.kullanici };
}

type Kisi = { id: string; eposta: string; oturumSurumu: number };
export async function girisKoduSorulsun(k: Kisi) {
  return kodGerekli(k.eposta, (await postaAyari()).adres) && !(await cihazTaniniyor((await cookies()).get(CIHAZ_CEREZI)?.value, k));
}

export const cihaziHatirla = async (k: Kisi) => void (await cookies()).set(CIHAZ_CEREZI, await cihazJetonu(k), cerezAyari(CIHAZ_GUN * 86_400));
