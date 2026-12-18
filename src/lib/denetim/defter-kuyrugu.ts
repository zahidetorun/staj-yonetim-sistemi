import "server-only";
import { z } from "zod";
import { roleBildir } from "../bildirim";
import { db } from "../db";
import { TUR_ADI } from "../durum";
import { maskele } from "../maske";
import { dosyaCoz, sifrele } from "../sifreleme";
import { dilModeliVar, modeleSor } from "./dil-modeli";

const EN_FAZLA_DENEME = 3;
const EN_UZUN_METIN = 45_000;

const kalem = z.object({ ad: z.string(), en: z.number(), puan: z.number(), aciklama: z.string() });
const sayfalar = z.array(z.number().int());
const yanitSemasi = z.union([
  z.object({ okunamadi: z.string() }),
  z.object({
    sayfaSayisi: z.number().int(), gunlukSayfa: z.number().int(), imzaliSayfa: z.number().int(), imzasiz: sayfalar, belirsiz: sayfalar, tarihsiz: sayfalar,
    benzer: sayfalar, karekodlar: z.array(z.string()), elYazisi: z.boolean(), puan: z.number().int().nullable(), kalemler: z.array(kalem), konular: z.array(z.string()), metin: z.string(), ozet: z.string(),
  }),
]);

async function siradakiniAl() {
  const s = await db.$queryRaw<{ basvuruId: string; deneme: number }[]>`
    UPDATE defter_ozeti SET durum = 'CALISIYOR', basladi = now(), deneme = deneme + 1
    WHERE "basvuruId" = (
      SELECT "basvuruId" FROM defter_ozeti
      WHERE (durum = 'BEKLIYOR' AND (basladi IS NULL OR basladi < now() - interval '30 seconds')) OR (durum = 'CALISIYOR' AND basladi < now() - interval '30 minutes')
      ORDER BY "olusturuldu" LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING "basvuruId", deneme`;
  return s[0] ?? null;
}

async function isle(basvuruId: string) {
  const b = await db.stajBasvurusu.findUniqueOrThrow({
    where: { id: basvuruId },
    include: { firma: { select: { ad: true } }, ogrenci: { select: { kullanici: { select: { ad: true, soyad: true } } } }, belgeler: { where: { tur: "STAJ_DEFTERI", gecerli: true }, include: { icerik: true } } },
  });
  const belge = b.belgeler[0];
  if (!belge?.icerik) throw new Error("Defter dosyası yok");
  const form = new FormData();
  form.set("dosya", new Blob([dosyaCoz(belge.icerik.veriSifreli, belge.id)], { type: "application/pdf" }), "defter.pdf");
  form.set("gun", String(b.gunSayisi ?? 20));
  const y = await fetch(`${process.env.DENETIM_ADRESI ?? "http://localhost:8000"}/defter`, {
    method: "POST", body: form, headers: { "X-Servis-Anahtari": process.env.SERVIS_ANAHTARI ?? "" }, signal: AbortSignal.timeout(20 * 60_000),
  });
  if (!y.ok) throw new Error(`Okuma servisi ${y.status} döndü`);
  const r = yanitSemasi.parse(await y.json());
  if ("okunamadi" in r) return { durum: "HATA" as const, hata: r.okunamadi };

  let ozet = r.ozet;
  let puan = r.puan;
  let yontem = "kural";
  let gerekce = r.elYazisi ? "Sayfaların çoğu el yazısı ya da okunaksız olduğu için özet ve puan çıkarılamadı." : "Puan yalnızca defterin biçimine bakar: sayfa sayısı, onaylar, tarihler, anlatımın uzunluğu ve tekrar.";
  if (dilModeliVar() && !r.elYazisi && r.metin.length > 200) {
    const { ad, soyad } = b.ogrenci.kullanici;
    const gizli = maskele(r.metin, [`${ad} ${soyad}`, ad, soyad, b.firma?.ad, b.yetkiliAdSoyad]).slice(0, EN_UZUN_METIN);
    try {
      const k = z.object({ ozet: z.string().min(40).max(5000), puan: z.number().min(0).max(100), gerekce: z.string().max(1000) })
        .parse(await modeleSor("defter_ozeti", `Staj defteri (${b.gunSayisi} işgünü):\n"""\n${gizli}\n"""`, 180_000));
      [ozet, puan, gerekce, yontem] = [k.ozet, Math.round(k.puan), k.gerekce, "yapay zekâ"];
    } catch (e) {
      console.error("Dil modeli defteri özetleyemedi, kural tabanlı özet kullanılıyor:", e instanceof Error ? e.message : e);
    }
  }
  const { sayfaSayisi, imzaliSayfa, gunlukSayfa, imzasiz, belirsiz, tarihsiz, benzer, karekodlar, elYazisi, kalemler, konular } = r;
  return {
    durum: "TAMAMLANDI" as const, hata: null, sayfaSayisi, imzaliSayfa, ozetSifreli: ozet ? sifrele(ozet) : null, kalitePuani: puan, puanGerekcesi: gerekce, yontem,
    bulgular: { gunlukSayfa, imzasiz, belirsiz, tarihsiz, benzer, karekodlar, elYazisi, kalemler, konular },
  };
}

const durumu = globalThis as unknown as { defterCalisiyor?: boolean };

export async function defterleriIsle() {
  if (durumu.defterCalisiyor) return;
  durumu.defterCalisiyor = true;
  try {
    for (let is = await siradakiniAl(); is; is = await siradakiniAl()) {
      const { basvuruId } = is;
      try {
        // updateMany: bu arada defter geri çevrilip kayıt silindiyse sonuç sessizce atılır.
        await db.defterOzeti.updateMany({ where: { basvuruId, durum: "CALISIYOR" }, data: await isle(basvuruId) });
      } catch (e) {
        const neden = e instanceof Error ? e.message : "Bilinmeyen hata";
        console.error(`Defter okunamadı (${is.deneme}. deneme):`, neden);
        await db.defterOzeti.updateMany({ where: { basvuruId, durum: "CALISIYOR" }, data: is.deneme >= EN_FAZLA_DENEME ? { durum: "HATA", hata: "Okuma servisine ulaşılamadı." } : { durum: "BEKLIYOR" } });
      }
    }
  } finally {
    durumu.defterCalisiyor = false;
  }
}

/** Teslim anında çağrılır; komisyon haberi beklemeden alır. */
export async function teslimiBildir(tx: Parameters<typeof roleBildir>[0], b: { id: string; tur: keyof typeof TUR_ADI }, kisi: string) {
  await roleBildir(tx, "KOMISYON", { baslik: "Staj defteri teslim edildi", metin: `${kisi}, ${TUR_ADI[b.tur]}`, baglanti: `/komisyon/basvuru/${b.id}` });
}
