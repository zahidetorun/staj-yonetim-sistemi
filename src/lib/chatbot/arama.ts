import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { ayarlar, stajKurallari } from "../ayarlar";
import { db } from "../db";
import { dilModeliVar } from "../denetim/dil-modeli";
import { bilgiTabani, type Bilgi } from "./bilgi";
import { birlesikPuan, ESIK, SozcukDizini, YEREL_MODEL, yerelVektor } from "./metin";

/** GOMME_MODELI verilirse (örneğin Ollama'da bge-m3) anlam tabanlı gömme, verilmezse yerel vektör kullanılır. */
const gommeModeli = () => (dilModeliVar() && process.env.GOMME_MODELI) || null;

async function gom(metinler: string[], sureMs: number): Promise<number[][]> {
  const model = gommeModeli();
  if (!model) return metinler.map(yerelVektor);
  const y = await fetch(`${process.env.LLM_ADRESI}/embeddings`, {
    method: "POST", body: JSON.stringify({ model, input: metinler }), signal: AbortSignal.timeout(sureMs),
    headers: { "Content-Type": "application/json", ...(process.env.LLM_ANAHTARI && { Authorization: `Bearer ${process.env.LLM_ANAHTARI}` }) },
  });
  if (!y.ok) throw new Error(`Gömme modeli ${y.status} döndü`);
  const { data } = z.object({ data: z.array(z.object({ index: z.number().int(), embedding: z.array(z.number()).min(8) })).length(metinler.length) }).parse(await y.json());
  return data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
}

const vektorYaz = (v: number[]) => `[${v.map((x) => (Math.abs(x) < 1e-6 ? 0 : Number(x.toFixed(5)))).join(",")}]`;
/** Bellekteki kopya, anlam modeli kapalıyken de arama yapılabilmesi içindir. */
const kuresel = globalThis as unknown as { sozcukDizini?: SozcukDizini; yerelDizin?: { anahtar: string; vektorler: number[][] }[]; eksikEsitleme?: boolean; sonDeneme?: number };

export const SSS_ONEKI = "sss:";

/** Bilgi maddelerini ayarlardan ve yayındaki SSS'den yeniden üretir; yalnızca değişenleri vektörler. */
export async function bilgiyiEsitle() {
  const [kurallar, ayar, sss] = await Promise.all([stajKurallari(), ayarlar(), db.sssKaydi.findMany({ where: { yayinda: true } })]);
  const maddeler: Bilgi[] = [
    ...bilgiTabani(kurallar, ayar),
    ...sss.map((s) => ({ anahtar: `${SSS_ONEKI}${s.id}`, baslik: s.soru, sorular: [], metin: s.yanit, kaynak: "Staj komisyonunun yanıtı" })),
  ];
  kuresel.sozcukDizini = new SozcukDizini(maddeler.map((m) => ({ ...m, sorular: [m.baslik, ...m.sorular] })));
  kuresel.yerelDizin = maddeler.map((m) => ({ anahtar: m.anahtar, vektorler: [m.baslik, ...m.sorular].map(yerelVektor) }));
  kuresel.eksikEsitleme = true;
  const model = gommeModeli() ?? YEREL_MODEL;
  const ozetle = (m: Bilgi) => createHash("sha256").update(JSON.stringify([model, m])).digest("hex");
  const ozetler = new Map((await db.bilgiParcasi.findMany({ select: { anahtar: true, ozet: true } })).map((p) => [p.anahtar, p.ozet]));
  for (const m of maddeler) {
    if (ozetler.get(m.anahtar) === ozetle(m)) continue;
    const veri = { baslik: m.baslik, sorular: m.sorular, metin: m.metin, kaynak: m.kaynak, baglantiAd: m.baglanti?.ad ?? null, baglantiYol: m.baglanti?.yol ?? null };
    // Metin her durumda güncellenir; özet ancak vektörler de yazılınca yenilenir.
    await db.bilgiParcasi.upsert({ where: { anahtar: m.anahtar }, create: { anahtar: m.anahtar, ...veri, ozet: "" }, update: { ...veri, ozet: "" } });
  }
  await db.bilgiParcasi.deleteMany({ where: { anahtar: { notIn: maddeler.map((m) => m.anahtar) } } });
  for (const m of maddeler) {
    const ozet = ozetle(m);
    if (ozetler.get(m.anahtar) === ozet) continue;
    const vektorler = await gom([m.baslik, ...m.sorular], 120_000);
    await db.$transaction(async (tx) => {
      await tx.bilgiParcasi.update({ where: { anahtar: m.anahtar }, data: { ozet } });
      await tx.bilgiVektoru.deleteMany({ where: { anahtar: m.anahtar } });
      for (const v of vektorler) await tx.$executeRaw`INSERT INTO bilgi_vektoru (anahtar, gomme) VALUES (${m.anahtar}, ${vektorYaz(v)}::vector)`;
    }, { timeout: 30_000 });
  }
  kuresel.eksikEsitleme = false;
}

export type Aday = { anahtar: string; puan: number };

/** Anlam modeli açılışta kapalıysa eşitleme yarım kalır; soru geldikçe en çok beş dakikada bir arkada yeniden denenir. */
function eksigiTamamla() {
  if (!kuresel.eksikEsitleme || Date.now() - (kuresel.sonDeneme ?? 0) < 5 * 60_000) return;
  kuresel.sonDeneme = Date.now();
  bilgiyiEsitle().catch((e) => console.error("Chatbot bilgi tabanı eşitlenemedi:", e instanceof Error ? e.message : e));
}

async function benzerlikler(soru: string): Promise<{ yerel: boolean; liste: { anahtar: string; benzerlik: number }[] }> {
  const yerel = !gommeModeli();
  try {
    if (!yerel && kuresel.eksikEsitleme) throw new Error("bilgi maddeleri henüz vektörlenmedi");
    const [v] = await gom([soru], 10_000);
    if (!v.some(Boolean)) return { yerel, liste: [] };
    const liste = await db.$queryRaw<{ anahtar: string; benzerlik: number }[]>`
      SELECT anahtar, max(1 - (gomme <=> ${vektorYaz(v)}::vector))::float8 AS benzerlik FROM bilgi_vektoru GROUP BY anahtar`;
    return { yerel, liste };
  } catch (e) {
    console.error("Chatbot vektör araması kullanılamadı, yerel aramaya dönüldü:", e instanceof Error ? e.message : e);
    const v = yerelVektor(soru);
    const carp = (w: number[]) => w.reduce((t, x, i) => t + x * v[i], 0);
    return { yerel: true, liste: (kuresel.yerelDizin ?? []).map((p) => ({ anahtar: p.anahtar, benzerlik: Math.max(...p.vektorler.map(carp)) })) };
  }
}

/** Soruya en yakın bilgi maddeleri: vektör benzerliği ile sözcük kapsaması birleşir. */
export async function ara(soru: string): Promise<{ adaylar: Aday[]; esik: (typeof ESIK)[keyof typeof ESIK] }> {
  if (!kuresel.sozcukDizini) await bilgiyiEsitle().catch((e) => { if (!kuresel.sozcukDizini) throw e; });
  else eksigiTamamla();
  const dizin = kuresel.sozcukDizini!;
  const { yerel, liste } = await benzerlikler(soru);
  return {
    adaylar: liste.map((s) => ({ anahtar: s.anahtar, puan: birlesikPuan(Number(s.benzerlik) || 0, dizin.kapsama(soru, s.anahtar), yerel) })).sort((a, b) => b.puan - a.puan).slice(0, 6),
    esik: yerel ? ESIK.yerel : ESIK.model,
  };
}
