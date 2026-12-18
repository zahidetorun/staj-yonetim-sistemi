import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

const xml = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const SUTUNLAR = "ABCDEFGHIJKLMNOPQRSTU";
const ILK_SATIR = 3;

/**
 * EK-3 şablonunun 3. satırından başlayarak öğrencileri yazar.
 * Sayı yalnızca sayı verilirse sayı olur; TC ve telefon metin kalır ki Excel baştaki sıfırı ya da haneleri yutmasın.
 */
export function ek3Doldur(sablon: Uint8Array, satirlar: (string | number | null)[][]): Uint8Array<ArrayBuffer> {
  const dosyalar = unzipSync(sablon);
  const yol = "xl/worksheets/sheet1.xml";
  const sayfa = strFromU8(dosyalar[yol]);
  const ornek = /<row r="3"[^>]*>([\s\S]*?)<\/row>/.exec(sayfa);
  if (!ornek) throw new Error("EK-3 şablonunun 3. satırı bulunamadı; form değişmiş olabilir.");
  const stil = new Map([...ornek[1].matchAll(/<c r="([A-Z]+)3"[^>]*?\ss="(\d+)"/g)].map((m) => [m[1], m[2]]));

  const yeni = satirlar
    .map((s, i) => {
      const no = ILK_SATIR + i;
      const hucreler = s.map((d, j) => {
        const harf = SUTUNLAR[j];
        const bas = `<c r="${harf}${no}"${stil.has(harf) ? ` s="${stil.get(harf)}"` : ""}`;
        if (d === null || d === "") return `${bas}/>`;
        return typeof d === "number" ? `${bas}><v>${d}</v></c>` : `${bas} t="inlineStr"><is><t xml:space="preserve">${xml(d)}</t></is></c>`;
      });
      return `<row r="${no}">${hucreler.join("")}</row>`;
    })
    .join("");
  const son = ILK_SATIR + satirlar.length - 1;
  dosyalar[yol] = strToU8(
    sayfa
      .replace(/<row r="(\d+)"[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g, (m, r) => (Number(r) >= ILK_SATIR ? "" : m))
      .replace("</sheetData>", () => `${yeni}</sheetData>`)
      .replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="A1:U${son}"/>`),
  );
  return new Uint8Array(zipSync(dosyalar));
}
