import { strFromU8, unzipSync } from "fflate";
import { sade } from "./metin";

export type SoruYanit = { soru: string; yanit: string };
const SORU = /^(soru(lar)?|question|ogrenci sorusu)$/;
const YANIT = /^(yanit(lar)?|cevap(lar)?|answer|komisyon(un)? (yaniti|cevabi))$/;

/** Tırnaklı alanları ve hücre içi satırları bilen küçük CSV okuyucu */
function csv(metin: string, ayrac: string): string[][] {
  const satirlar: string[][] = [[]];
  let alan = "", tirnak = false;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i];
    if (tirnak) {
      if (c === '"' && metin[i + 1] === '"') { alan += '"'; i++; }
      else if (c === '"') tirnak = false;
      else alan += c;
    } else if (c === '"' && !alan.trim()) { tirnak = true; alan = ""; }
    else if (c === ayrac || c === "\n") {
      satirlar[satirlar.length - 1].push(alan.trim());
      alan = "";
      if (c === "\n") satirlar.push([]);
    } else if (c !== "\r") alan += c;
  }
  satirlar[satirlar.length - 1].push(alan.trim());
  return satirlar.filter((s) => s.some(Boolean));
}

/** Başlık satırı varsa soru ve yanıt sütunları ondan bulunur, yoksa ilk iki sütundur. */
function sutunlardan(satirlar: string[][]): SoruYanit[] {
  const bas = satirlar[0]?.map(sade) ?? [];
  const [s, y] = [bas.findIndex((b) => SORU.test(b)), bas.findIndex((b) => YANIT.test(b))];
  const baslikli = s >= 0 && y >= 0;
  return (baslikli ? satirlar.slice(1) : satirlar).map((r) => ({ soru: r[baslikli ? s : 0] ?? "", yanit: r[baslikli ? y : 1] ?? "" }));
}

const varlik = (s: string) => s.replace(/&(lt|gt|quot|apos|amp|#x?[0-9a-f]+);/gi, (_, a: string) => (({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[a.toLowerCase()] ?? String.fromCodePoint(/^#x/i.test(a) ? parseInt(a.slice(2), 16) : Number(a.slice(1)))));
const metinler = (xml: string) => varlik([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));

/** Excel dosyasının ilk sayfası */
function excel(veri: Uint8Array): string[][] {
  let toplam = 0;
  const d = unzipSync(veri, {
    filter: (f) => {
      if (!/^xl\/(sharedStrings\.xml|worksheets\/sheet1\.xml)$/.test(f.name)) return false;
      toplam += f.originalSize;
      if (toplam > 30_000_000) throw new Error("Dosya çok büyük.");
      return true;
    },
  });
  const sayfa = d["xl/worksheets/sheet1.xml"];
  if (!sayfa) throw new Error("Excel dosyasında sayfa bulunamadı.");
  const ortak = d["xl/sharedStrings.xml"] ? [...strFromU8(d["xl/sharedStrings.xml"]).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => metinler(m[1])) : [];
  return [...strFromU8(sayfa).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) => {
    const satir: string[] = [];
    for (const [, oz, ic = ""] of r[1].matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const harf = /r="([A-Z]+)\d+"/.exec(oz)?.[1] ?? "A";
      const sira = [...harf].reduce((t, h) => t * 26 + h.charCodeAt(0) - 64, 0) - 1;
      const v = /<v>([\s\S]*?)<\/v>/.exec(ic)?.[1] ?? "";
      if (sira < 50) satir[sira] = (/t="s"/.test(oz) ? ortak[Number(v)] ?? "" : /t="inlineStr"/.test(oz) ? metinler(ic) : varlik(v)).trim();
    }
    return Array.from(satir, (x) => x ?? "");
  }).filter((s) => s.some(Boolean));
}

/** Düz metin: "Soru: ... Cevap: ..." blokları ya da sekme, noktalı virgül veya virgülle ayrılmış iki sütun */
export function metinden(ham: string): SoruYanit[] {
  const metin = ham.replace(/^\uFEFF/, "").trim();
  const bloklar = [...metin.matchAll(/^\s*soru\s*[:\-]\s*([\s\S]*?)^\s*(?:cevap|yan[ıi]t)\s*[:\-]\s*([\s\S]*?)(?=^\s*soru\s*[:\-]|$(?![\s\S]))/gimu)];
  if (bloklar.length) return bloklar.map((b) => ({ soru: b[1].trim(), yanit: b[2].trim() }));
  const ilk = metin.split("\n")[0] ?? "";
  const ayrac = ["\t", ";", ","].find((a) => ilk.includes(a)) ?? "\t";
  return sutunlardan(csv(metin, ayrac));
}

export const dosyadan = (veri: Uint8Array): SoruYanit[] =>
  veri[0] === 0x50 && veri[1] === 0x4b ? sutunlardan(excel(veri)) : metinden(new TextDecoder().decode(veri));

/** Boş, çok uzun ve yinelenen satırları ayıklar */
export function ayikla(liste: SoruYanit[], kayitli: string[]) {
  const gorulen = new Set(kayitli.map(sade));
  const uygun: SoruYanit[] = [];
  let atlanan = 0;
  for (const { soru, yanit } of liste) {
    const a = sade(soru);
    if (soru.length < 5 || soru.length > 300 || yanit.length < 5 || yanit.length > 2000 || gorulen.has(a)) { atlanan++; continue; }
    gorulen.add(a);
    uygun.push({ soru, yanit });
  }
  return { uygun, atlanan };
}
