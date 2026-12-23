// Hocanın EK-1 denetim kurallarındaki biçim tanımları. Hem form kaydedilirken hem denetimde kullanılır.

/** İşaretler ve baştaki +90, 90 ya da 0 atılmış numara */
export function telefonSade(t: string): string {
  const r = t.replace(/\D/g, "");
  if (r.length === 12 && r.startsWith("90")) return r.slice(2);
  return r.length === 11 && r.startsWith("0") ? r.slice(1) : r;
}

/** Alana birden fazla numara yazılmış olabilir: "0266 111 11 11 / 0532 111 11 11" */
const numaralar = (t: string) => t.split(/[/,;]/).map(telefonSade).filter(Boolean);

const telefonMu = (r: string) => /^([2345]\d{9}|850\d{7}|444\d{4})$/.test(r);
/** Sabit hat, cep, 850'li ya da 444'lü numara; birden fazla numarada biri yeterlidir. */
export const telefonGecerli = (t: string) => telefonMu(telefonSade(t)) || numaralar(t).some(telefonMu);
export const cepGecerli = (t: string) => /^5\d{9}$/.test(telefonSade(t));
/** Firmanın numarası da yazıldığı için yetkilide dahili numara yeterlidir. */
export const dahiliGecerli = (t: string) => /^\d{2,6}$/.test(t.replace(/\D/g, ""));

export const epostaGecerli = (e: string) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(e);

const HARFLER = /^\p{L}{2,}$/u;
const sozcukler = (ad: string) => ad.trim().split(/\s+/).filter(Boolean);

/** En az ad ve soyad; yalnızca harf, her sözcük en az iki harf */
export const adSoyadGecerli = (ad: string) => sozcukler(ad).length >= 2 && sozcukler(ad).every((s) => HARFLER.test(s));

/** Yetkilide unvan ("Doç. Dr.") ve noktalı kısaltma ("H. Alper") da olabilir; bunlar ad ve soyad yerine geçmez. */
export function yetkiliAdiGecerli(ad: string): boolean {
  const s = sozcukler(ad.replace(/\.(?=\p{L})/gu, ". "));
  const kisaltma = (x: string) => /^\p{L}+\.$/u.test(x);
  const adlar = s.filter((x) => !kisaltma(x));
  const basHarf = s.some((x) => /^\p{L}\.$/u.test(x));
  return adlar.every((x) => HARFLER.test(x)) && (adlar.length >= 2 || (adlar.length === 1 && basHarf));
}

/** YYYY 1 37 09 NNN: giriş yılı, birinci öğretim, Mühendislik Fakültesi, Bilgisayar Mühendisliği, sıra. Bölüm 2015'te öğrenci almaya başladı. */
export const ogrenciNoGecerli = (no: string, buYil: number) => /^\d{4}13709\d{3}$/.test(no) && Number(no.slice(0, 4)) >= 2015 && Number(no.slice(0, 4)) <= buYil;

/** Yabancı kimlik numaraları 99 ile başlar; formda uyruk da yazılmalıdır. */
export const yabanciKimlik = (tc: string) => tc.startsWith("99");
