import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt } from "node:crypto";

// Anahtar sürümü metnin başında durur; ileride anahtar değişirse eski kayıtlar ayırt edilebilir.
const SURUM = "v1";

function anahtar(ad: "VERI_ANAHTARI" | "OZET_ANAHTARI"): Buffer {
  const a = Buffer.from(process.env[ad] ?? "", "base64");
  if (a.length !== 32) throw new Error(`${ad} tanımlı değil ya da 32 bayt değil (base64).`);
  return a;
}

export function sifrele(metin: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", anahtar("VERI_ANAHTARI"), iv);
  const veri = Buffer.concat([c.update(metin, "utf8"), c.final()]);
  return [SURUM, iv.toString("base64"), c.getAuthTag().toString("base64"), veri.toString("base64")].join(".");
}

export function coz(sifreli: string): string {
  const [surum, iv, etiket, veri] = sifreli.split(".");
  if (surum !== SURUM || !iv || !etiket || veri === undefined) throw new Error("Şifreli veri biçimi tanınmadı.");
  const d = createDecipheriv("aes-256-gcm", anahtar("VERI_ANAHTARI"), Buffer.from(iv, "base64"), { authTagLength: 16 });
  d.setAuthTag(Buffer.from(etiket, "base64"));
  return Buffer.concat([d.update(Buffer.from(veri, "base64")), d.final()]).toString("utf8");
}

/** Aynı değer hep aynı özeti verir; anahtar olmadan TC denenerek bulunamaz. */
export const ozetle = (deger: string) => createHmac("sha256", anahtar("OZET_ANAHTARI")).update(deger).digest("hex");

/** Karıştırılan karakterler (0/O, 1/l/I) içermeyen geçici şifre */
export function geciciSifre(): string {
  const harfler = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 12 }, () => harfler[randomInt(harfler.length)]).join("");
}

const DOSYA_SURUMU = 1;

/** Dosya şifreleme. `baglam` (belge kimliği) doğrulamaya katılır: bir kaydın içeriği başka kayda taşınamaz. */
export function dosyaSifrele(veri: Uint8Array, baglam: string): Uint8Array<ArrayBuffer> {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", anahtar("VERI_ANAHTARI"), iv).setAAD(Buffer.from(baglam));
  const govde = Buffer.concat([c.update(veri), c.final()]);
  return new Uint8Array(Buffer.concat([Buffer.from([DOSYA_SURUMU]), iv, c.getAuthTag(), govde]));
}

export function dosyaCoz(sifreli: Uint8Array, baglam: string): Uint8Array<ArrayBuffer> {
  const b = Buffer.from(sifreli);
  if (b[0] !== DOSYA_SURUMU || b.length < 29) throw new Error("Şifreli dosya biçimi tanınmadı.");
  const d = createDecipheriv("aes-256-gcm", anahtar("VERI_ANAHTARI"), b.subarray(1, 13), { authTagLength: 16 });
  d.setAAD(Buffer.from(baglam)).setAuthTag(b.subarray(13, 29));
  return new Uint8Array(Buffer.concat([d.update(b.subarray(29)), d.final()]));
}
