import { DOMParser, XMLSerializer, type Document, type Element } from "@xmldom/xmldom";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const YAZI_BOYU = "18"; // yarım punto: 9 pt
const cocuklar = (e: Element, ad: string) =>
  Array.from(e.childNodes).filter((n): n is Element => n.nodeType === 1 && (n as Element).localName === ad && (n as Element).namespaceURI === W);

/** Resmî Word formunu bozmadan, hücre konumlarına göre doldurur. */
export class WordFormu {
  private dosyalar: Record<string, Uint8Array>;
  private belge: Document;
  private govde: Element;

  constructor(sablon: Uint8Array) {
    this.dosyalar = unzipSync(sablon);
    this.belge = new DOMParser().parseFromString(strFromU8(this.dosyalar["word/document.xml"]), "text/xml");
    this.govde = this.belge.getElementsByTagNameNS(W, "body")[0];
  }

  hucre(tablo: number, satir: number, sutun: number): Element {
    const t = cocuklar(this.govde, "tbl")[tablo];
    const h = t && cocuklar(t, "tr")[satir] && cocuklar(cocuklar(t, "tr")[satir], "tc")[sutun];
    if (!h) throw new Error(`Şablonda ${tablo}/${satir}/${sutun} hücresi yok; form değişmiş olabilir.`);
    return h;
  }

  /** Hücrenin ilk paragrafının sonuna yazar. `degistir`: önce hücredeki metni siler. */
  yaz(tablo: number, satir: number, sutun: number, metin: string, degistir = false) {
    const h = this.hucre(tablo, satir, sutun);
    if (degistir) for (const t of Array.from(h.getElementsByTagNameNS(W, "t"))) t.textContent = "";
    const p = cocuklar(h, "p")[0];
    const r = this.belge.createElementNS(W, "w:r");
    const bicim = this.belge.createElementNS(W, "w:rPr");
    for (const ad of ["w:sz", "w:szCs"]) {
      const b = this.belge.createElementNS(W, ad);
      b.setAttributeNS(W, "w:val", YAZI_BOYU);
      bicim.appendChild(b);
    }
    const t = this.belge.createElementNS(W, "w:t");
    t.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
    t.textContent = metin.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
    r.appendChild(bicim);
    r.appendChild(t);
    p.appendChild(r);
  }

  /** Gövde paragrafındaki metni, parçalara bölünmüş olsa da değiştirir. */
  paragraftaDegistir(no: number, aranan: RegExp, yeni: string) {
    const p = cocuklar(this.govde, "p")[no];
    const parcalar = p ? Array.from(p.getElementsByTagNameNS(W, "t")) : [];
    const butun = parcalar.map((t) => t.textContent ?? "").join("");
    const e = aranan.exec(butun);
    if (!e) throw new Error(`Şablonun ${no}. paragrafında beklenen metin yok; form değişmiş olabilir.`);
    let konum = 0;
    let yazildi = false;
    for (const t of parcalar) {
      const metin = t.textContent ?? "";
      const bas = Math.max(0, e.index - konum);
      const son = Math.min(metin.length, e.index + e[0].length - konum);
      if (bas < son) {
        t.textContent = metin.slice(0, bas) + (yazildi ? "" : yeni) + metin.slice(son);
        t.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
        yazildi = true;
      }
      konum += metin.length;
    }
  }

  kaydet(): Uint8Array<ArrayBuffer> {
    this.dosyalar["word/document.xml"] = strToU8(new XMLSerializer().serializeToString(this.belge));
    return new Uint8Array(zipSync(this.dosyalar));
  }
}
