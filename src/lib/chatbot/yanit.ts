import "server-only";
import { z } from "zod";
import type { SoruDurumu } from "@/generated/prisma/client";
import { db } from "../db";
import { asistanModeliVar, geminiVar, modeleSor } from "../denetim/dil-modeli";
import { DURUMLAR, TUR_ADI } from "../durum";
import { maskele } from "../maske";
import type { Rol } from "../roller";
import { roleBildir } from "../bildirim";
import { ara, SSS_ONEKI } from "./arama";
import { kapsam, kararVer, sade, type Karar } from "./metin";

export type SohbetYaniti = {
  /** Komisyona iletilebilecek sorunun kimliği; girişsiz kullanıcıda null */
  soruId: string | null;
  tur: "yanit" | "oneri" | "kapsam_disi";
  baslik?: string;
  metin: string;
  kaynak?: string;
  /** Komisyonun daha önce yanıtladığı benzer soru */
  oncedenSoruldu?: boolean;
  /** Yapay zekâ derledi; komisyon henüz kontrol etmedi */
  yapayZeka?: boolean;
  baglanti?: { ad: string; yol: string };
  oneriler: { anahtar: string; baslik: string }[];
};
type Kisi = { id: string; ad: string; soyad: string; rol: Rol } | null;

const KAPSAM_METNI = "Ben yalnızca staj konularında yardımcı olabiliyorum: başvuru, belgeler, SGK, defter, vlog ve teslim. Diğer konular için danışmanına ya da öğrenci işlerine sorabilirsin.";
const modelYaniti = z.object({ durum: z.enum(["yanit", "bilmiyorum", "kapsam_disi"]), yanit: z.string().max(2000).default(""), kaynaklar: z.array(z.string()).default([]) });

const parcaOku = (anahtarlar: string[]) => db.bilgiParcasi.findMany({ where: { anahtar: { in: anahtarlar } } }).then((l) => anahtarlar.flatMap((a) => l.find((p) => p.anahtar === a) ?? []));
type Parca = Awaited<ReturnType<typeof parcaOku>>[number];
const parcadan = (p: Parca) => ({ baslik: p.baslik, metin: p.metin, kaynak: p.kaynak, ...(p.baglantiAd && p.baglantiYol && { baglanti: { ad: p.baglantiAd, yol: p.baglantiYol } }) });

const DURUM_SORUSU = /\b(basvurum|stajim|belgem|defterim)\b.*\b(ne durumda|hangi asama|ne asamada|onaylandi mi|kabul edildi mi|durumu|ne oldu)\b/;

/** "Başvurum ne durumda?" sorusunu öğrencinin kendi kaydından yanıtlar. Bu bilgi dil modeline gitmez. */
async function kendiDurumu(soru: string, k: Kisi): Promise<SohbetYaniti | null> {
  if (k?.rol !== "OGRENCI" || !DURUM_SORUSU.test(sade(soru))) return null;
  const liste = await db.stajBasvurusu.findMany({ where: { ogrenciId: k.id, durum: { not: "IPTAL" } }, orderBy: { olusturuldu: "desc" }, select: { id: true, tur: true, durum: true } });
  const metin = liste.length ? liste.map((b) => `${TUR_ADI[b.tur]}: ${DURUMLAR[b.durum].ad}.`).join(" ") : "Henüz bir staj başvurun yok.";
  return { soruId: null, tur: "yanit", baslik: "Başvurularının durumu", metin, oneriler: [], baglanti: liste[0] ? { ad: "Başvurumu aç", yol: `/ogrenci/basvuru/${liste[0].id}` } : { ad: "Panelime git", yol: "/ogrenci" } };
}

/** Modele verilecek bilgiler. Gemini bütün maddeleri okuyabilir; yerel küçük modele yalnızca en yakın birkaçı verilir. */
async function modelBilgisi(yakinlar: Parca[]): Promise<Parca[]> {
  if (!geminiVar()) return yakinlar;
  const kalan = await db.bilgiParcasi.findMany({ where: { anahtar: { notIn: yakinlar.map((p) => p.anahtar) }, NOT: { anahtar: { startsWith: SSS_ONEKI } } }, orderBy: { anahtar: "asc" } });
  return [...yakinlar, ...kalan];
}

async function modelIle(soru: string, yakinlar: Parca[]): Promise<{ karar: Karar; metin: string; parca?: Parca } | null> {
  if (!asistanModeliVar()) return null;
  try {
    const parcalar = await modelBilgisi(yakinlar);
    if (!parcalar.length) return null;
    const belge = parcalar.map((p) => `[${p.anahtar}] ${p.baslik}\n${p.metin}`).join("\n\n");
    const y = modelYaniti.parse(await modeleSor("chatbot", `Bilgiler:\n"""\n${belge}\n"""\n\nÖğrencinin sorusu: ${JSON.stringify(soru)}`, geminiVar() ? 30_000 : 90_000));
    if (y.durum === "kapsam_disi") return { karar: "KAPSAM_DISI", metin: "" };
    const parca = parcalar.find((p) => y.kaynaklar.includes(p.anahtar));
    // Kaynak gösteremeyen yanıt kullanılmaz: uydurma olabilir.
    return y.durum === "yanit" && y.yanit.trim() && parca ? { karar: "YANIT", metin: y.yanit.trim(), parca } : { karar: "BILMIYOR", metin: "" };
  } catch (e) {
    console.error("Chatbot dil modeli kullanılamadı, hazır yanıtlara dönüldü:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Kişisel bilgisi gizlenmiş soruya yanıt seçer; hiçbir şey kaydetmez. scripts/asistan-olc.ts de bunu ölçer. */
export async function yanitSec(soru: string) {
  const konu = kapsam(soru);
  const { adaylar, esik } = await ara(soru);
  const parcalar = await parcaOku(adaylar.slice(0, 5).map((a) => a.anahtar));
  let karar = kararVer(adaylar[0]?.puan ?? 0, adaylar[1]?.puan ?? 0, konu, esik);
  let secilen: Parca | undefined = parcalar[0];
  let metin = secilen?.metin ?? "";
  // Önce komisyonun onayladığı benzer soru: kendi eşiğini geçiyorsa hazır maddelerle başa baş olsa da o kullanılır.
  const onayli = adaylar.find((a) => a.anahtar.startsWith(SSS_ONEKI) && a.puan >= esik.olasi && a.puan >= adaylar[0].puan - esik.fark);
  const onayliParca = konu !== "disi" && onayli && parcalar.find((p) => p.anahtar === onayli.anahtar);
  if (onayliParca) [karar, secilen, metin] = ["YANIT", onayliParca, onayliParca.metin];
  // Hazır yanıtın yetmediği yerde yapay zekâ, yalnızca verilen belgelerden ve emin olduğunda yanıtlar.
  let yapayZeka = false;
  if (karar !== "YANIT" && konu !== "disi") {
    const m = await modelIle(soru, parcalar);
    if (m?.parca) [karar, secilen, metin, yapayZeka] = ["YANIT", m.parca, m.metin, true];
    else if (m) karar = m.karar;
  }
  return { karar, secilen, metin, yapayZeka, parcalar };
}

export async function yanitla(ham: string, k: Kisi): Promise<SohbetYaniti> {
  const kisisel = await kendiDurumu(ham, k);
  if (kisisel) return kisisel;
  // Soruya yazılmış TC, telefon ve ad ne saklanır ne modele gider.
  const soru = maskele(ham, k ? [k.ad, k.soyad] : []);
  const { karar, secilen, metin, yapayZeka, parcalar } = await yanitSec(soru);

  const durum: SoruDurumu = yapayZeka ? "KONTROL_BEKLIYOR" : karar === "YANIT" ? "YANITLANDI" : karar === "KAPSAM_DISI" ? "KAPSAM_DISI" : "YANITSIZ";
  const kayit = await db.$transaction(async (tx) => {
    // Kontrol bekleyen yanıt varken her soruda yeniden bildirim gitmez.
    const bekleyen = yapayZeka && (await tx.chatSorusu.count({ where: { durum: "KONTROL_BEKLIYOR", olusturuldu: { gte: new Date(Date.now() - 60 * 60_000) } } }));
    if (yapayZeka && !bekleyen) await roleBildir(tx, "KOMISYON", { baslik: "Yapay zekânın yanıtını kontrol et", metin: "Yapay zekâ bir staj sorusunu yanıtladı. Yanıtı onayla ya da değiştir.", baglanti: "/komisyon/sorular" });
    return tx.chatSorusu.create({ data: { soranId: k?.id, soru, durum, yanit: karar === "YANIT" ? metin : null, yapayZeka, kaynak: karar === "YANIT" ? secilen?.kaynak : null } });
  });
  const soruId = k?.rol === "OGRENCI" ? String(kayit.id) : null;
  const oneriler = parcalar.filter((p) => p !== secilen || karar !== "YANIT").slice(0, 3).map((p) => ({ anahtar: p.anahtar, baslik: p.baslik }));
  if (karar === "YANIT" && secilen)
    return { soruId, tur: "yanit", ...parcadan(secilen), ...(yapayZeka && { baslik: undefined, yapayZeka }), ...(!yapayZeka && secilen.anahtar.startsWith(SSS_ONEKI) && { oncedenSoruldu: true }), metin, oneriler: oneriler.slice(0, 2) };
  if (karar === "KAPSAM_DISI") return { soruId, tur: "kapsam_disi", metin: KAPSAM_METNI, oneriler: [] };
  return { soruId, tur: "oneri", metin: "Bundan emin olamadım. Aradığın bunlardan biri mi?", oneriler };
}

/** Öneriye dokununca hazır yanıt */
export async function maddeGetir(anahtar: string): Promise<SohbetYaniti | null> {
  const [p] = await parcaOku([anahtar]);
  return p ? { soruId: null, tur: "yanit", ...parcadan(p), oneriler: [] } : null;
}
