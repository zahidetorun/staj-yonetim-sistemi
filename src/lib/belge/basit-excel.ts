import { strToU8, zipSync } from "fflate";

type Hucre = string | number | null;
const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const harf = (i: number) => String.fromCharCode(65 + i);

/** Tek sayfalık, kalın başlıklı ve süzgeçli Excel dosyası (en çok 26 sütun). Metinler formül olarak yorumlanmaz. */
export function excelYaz(sayfaAdi: string, sutunlar: { ad: string; en: number }[], satirlar: Hucre[][]): Uint8Array<ArrayBuffer> {
  const hucre = (d: Hucre, s: number, k: number, stil = 0) =>
    d === null ? "" : typeof d === "number" ? `<c r="${harf(s)}${k}" s="${stil}"><v>${d}</v></c>` : `<c r="${harf(s)}${k}" s="${stil}" t="inlineStr"><is><t xml:space="preserve">${xml(d)}</t></is></c>`;
  const son = `${harf(sutunlar.length - 1)}${satirlar.length + 1}`;
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const bas = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const dosyalar = {
    "[Content_Types].xml": `${bas}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `${bas}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${bas}<workbook ${ns} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xml(sayfaAdi)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${bas}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${bas}<styleSheet ${ns}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    "xl/worksheets/sheet1.xml": `${bas}<worksheet ${ns}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${sutunlar.map((s, i) => `<col min="${i + 1}" max="${i + 1}" width="${s.en}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1">${sutunlar.map((s, i) => hucre(s.ad, i, 1, 1)).join("")}</row>${satirlar.map((s, i) => `<row r="${i + 2}">${s.map((d, j) => hucre(d, j, i + 2)).join("")}</row>`).join("")}</sheetData><autoFilter ref="A1:${son}"/></worksheet>`,
  };
  return new Uint8Array(zipSync(Object.fromEntries(Object.entries(dosyalar).map(([ad, d]) => [ad, strToU8(d)]))));
}
