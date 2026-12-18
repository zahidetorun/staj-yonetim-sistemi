/** TC kimlik numarasının resmi sağlama basamaklarını denetler. */
export function tcGecerli(tc: string): boolean {
  if (!/^[1-9]\d{10}$/.test(tc)) return false;
  const r = [...tc].map(Number);
  const tek = r[0] + r[2] + r[4] + r[6] + r[8];
  const cift = r[1] + r[3] + r[5] + r[7];
  const onuncu = (((tek * 7 - cift) % 10) + 10) % 10;
  const onbirinci = r.slice(0, 10).reduce((a, b) => a + b, 0) % 10;
  return r[9] === onuncu && r[10] === onbirinci;
}

/** Ekranda gösterim: 123******01 */
export const tcMaskele = (tc: string) => `${tc.slice(0, 3)}******${tc.slice(-2)}`;

export const ibanSade = (iban: string) => iban.replace(/\s/g, "").toUpperCase();

/** Türkiye IBAN'ı: TR + 24 rakam, mod 97 sağlaması */
export function ibanGecerli(iban: string): boolean {
  const i = ibanSade(iban);
  if (!/^TR\d{24}$/.test(i)) return false;
  // T = 29, R = 27
  return BigInt(`${i.slice(4)}2927${i.slice(2, 4)}`) % 97n === 1n;
}

export const ibanYaz = (iban: string) => ibanSade(iban).replace(/(.{4})(?=.)/g, "$1 ");
