export const EN_BUYUK_DOSYA = 10 * 1024 * 1024;
export const EN_BUYUK_DEFTER = 40 * 1024 * 1024;
export const buyukDosya = (sinir: number) => `Dosya ${sinir / 1024 / 1024} MB'tan büyük. Taramayı daha düşük çözünürlükle kaydet.`;
export const KABUL_EDILEN = ".pdf,.png,.jpg,.jpeg";

const basliyor = (b: Uint8Array, imza: number[]) => imza.every((x, i) => b[i] === x);

export type DosyaSonucu = { mime: string; uzanti: string } | { hata: string };

/** Dosyanın türünü adına değil içeriğine bakarak belirler. */
export function dosyayiTani(b: Uint8Array, sinir = EN_BUYUK_DOSYA): DosyaSonucu {
  if (b.length === 0) return { hata: "Dosya boş." };
  if (b.length > sinir) return { hata: buyukDosya(sinir) };
  if (basliyor(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", uzanti: "png" };
  if (basliyor(b, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", uzanti: "jpg" };
  if (basliyor(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    const metin = Buffer.from(b.buffer, b.byteOffset, b.byteLength);
    if (metin.lastIndexOf("%%EOF") < 0) return { hata: "PDF yarım kalmış görünüyor. Dosyayı yeniden kaydet." };
    if (/\/Encrypt\s+\d+\s+\d+\s+R/.test(metin.toString("latin1"))) return { hata: "PDF parolalı. Parolasız kaydedip yeniden yükle." };
    return { mime: "application/pdf", uzanti: "pdf" };
  }
  return { hata: "Yalnızca PDF, PNG ya da JPG yükleyebilirsin. Word belgesini yazdırıp imzalat, sonra tara." };
}

/** Ekranda ve indirmede kullanılacak ad: yol ve denetim karakterleri temizlenir. */
export function dosyaAdiTemizle(ad: string, uzanti: string): string {
  const govde = ad.normalize("NFC").replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 100);
  return `${govde || "belge"}.${uzanti}`;
}
