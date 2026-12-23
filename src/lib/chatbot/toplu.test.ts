import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { ayikla, dosyadan, metinden } from "./toplu";

describe("geçmiş soru ve yanıtların toplu yüklenmesi", () => {
  const beklenen = [{ soru: "Staj kaç gün?", yanit: "20 işgünü; eksik olamaz." }, { soru: "Kargo olur mu?", yanit: "Hayır.\nElden ver." }];
  it("başlıklı CSV'de sütun sırası önemli değildir", () =>
    expect(metinden('Ad;Cevap;Soru\nAli;"20 işgünü; eksik olamaz.";Staj kaç gün?\nAyşe;"Hayır.\nElden ver.";Kargo olur mu?')).toEqual(beklenen));
  it("Excel'den kopyalanan iki sütunu okur", () => expect(metinden("Staj kaç gün?\t20 işgünü; eksik olamaz.")).toEqual([beklenen[0]]));
  it("Soru / Cevap bloklarını okur", () =>
    expect(metinden("Soru: Staj kaç gün?\nCevap: 20 işgünü; eksik olamaz.\n\nSORU: Kargo olur mu?\nYanıt: Hayır.\nElden ver.")).toEqual(beklenen));
  it("Excel dosyasını okur", () => {
    const x = zipSync({
      "xl/sharedStrings.xml": strToU8("<sst><si><t>Soru</t></si><si><t>Cevap</t></si><si><r><t>Staj &amp; </t></r><r><t>defter</t></r></si></sst>"),
      "xl/worksheets/sheet1.xml": strToU8('<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"/><c r="C2" t="inlineStr"><is><t>Yanıtı burada</t></is></c></row></sheetData></worksheet>'),
    });
    expect(dosyadan(x)).toEqual([{ soru: "Staj & defter", yanit: "Yanıtı burada" }]);
  });
  it("yinelenen ve boş satırları atlar", () =>
    expect(ayikla([...beklenen, beklenen[0], { soru: "Boş mu?", yanit: "" }], ["KARGO olur mu"])).toEqual({ uygun: [beklenen[0]], atlanan: 3 }));
});
