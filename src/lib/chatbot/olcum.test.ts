import { describe, expect, it } from "vitest";
import { ayarVerileri } from "../../../prisma/veriler";
import { bilgiTabani } from "./bilgi";
import { birlesikPuan, kapsam, kararVer, SozcukDizini, yerelVektor } from "./metin";
import { AYAR_SORULARI, ESKI_SINAMA, IKINCI_SINAMA, SINAMA_SORULARI } from "./olcum";

const a = new Map(ayarVerileri.map((x) => [x.anahtar, x.deger]));
const k = { isgunu: 20, oncedenGun: 20, yazBaslangic: "06-01", yazSon: "07-15", yazEkGun: 1, donemIciSonGun: 10, haftalikEnAz: 3, pazartesiBaslar: true, yarimGunSayilir: true };
const taban = bilgiTabani(k, a);
const vektorler = taban.flatMap((b) => [b.baslik, ...b.sorular].map((s) => ({ anahtar: b.anahtar, v: yerelVektor(s) })));

const dizin = new SozcukDizini(taban.map((b) => ({ ...b, sorular: [b.baslik, ...b.sorular] })));

function sor(soru: string) {
  const q = yerelVektor(soru);
  const enIyi = new Map<string, number>();
  for (const x of vektorler) {
    const puan = birlesikPuan(x.v.reduce((t, y, i) => t + y * q[i], 0), dizin.kapsama(soru, x.anahtar));
    if (puan > (enIyi.get(x.anahtar) ?? -1)) enIyi.set(x.anahtar, puan);
  }
  const sirali = [...enIyi].sort((x, y) => y[1] - x[1]);
  return { anahtar: sirali[0][0], puan: sirali[0][1], ilkUc: sirali.slice(0, 3).map(([x]) => x), karar: kararVer(sirali[0][1], sirali[1][1], kapsam(soru)) };
}

function olc(sorular: [string, string][]) {
  const s = { dogru: 0, oneride: 0, komisyona: 0, yanlis: 0 };
  const ayrinti: string[] = [];
  for (const [soru, b] of sorular) {
    const r = sor(soru);
    const beklenen = b.split("|");
    const cikti = r.karar === "YANIT" ? r.anahtar : r.karar === "KAPSAM_DISI" ? "DISI" : "BILMIYOR";
    // "Bilmiyorum" derken doğru konu ilk üç öneridense öğrenci yanıta bir dokunuşla ulaşır.
    const tur = beklenen.includes(cikti) ? "dogru" : cikti === "BILMIYOR" && r.ilkUc.some((x) => beklenen.includes(x)) ? "oneride" : cikti === "BILMIYOR" ? "komisyona" : "yanlis";
    s[tur]++;
    if (tur !== "dogru") ayrinti.push(`${tur}: ${soru} → ${cikti} (${r.ilkUc.join(", ")} ${r.puan.toFixed(2)}), beklenen ${b}`);
  }
  return { ...s, n: sorular.length, ayrinti };
}

describe("chatbot doğruluğu (dil modeli olmadan)", () => {
  it.each([["ayar", [...AYAR_SORULARI, ...ESKI_SINAMA, ...IKINCI_SINAMA]], ["sınama", SINAMA_SORULARI]] as const)("%s soruları", (ad, sorular) => {
    const r = olc([...sorular]);
    console.log(`${ad}: ${r.n} soru, ${r.dogru} doğru, ${r.oneride} öneride, ${r.komisyona} komisyona, ${r.yanlis} yanlış\n${r.ayrinti.join("\n")}`);
    expect((r.dogru + r.oneride) / r.n).toBeGreaterThanOrEqual(0.8);
    expect(r.yanlis / r.n).toBeLessThanOrEqual(0.12);
  });
  it("anahtarlar tekil, metinler dolu ve ayar yer tutucusu kalmamış", () => {
    expect(new Set(taban.map((b) => b.anahtar)).size).toBe(taban.length);
    for (const b of taban) expect(b.metin, b.anahtar).not.toMatch(/undefined|NaN|Invalid/);
  });
});
