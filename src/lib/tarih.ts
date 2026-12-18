// Takvim günleri saat diliminden etkilenmesin diye "YYYY-AA-GG" metni olarak taşınır.
export type Gun = string;

const gunMs = 86_400_000;
const ms = (g: Gun) => Date.parse(`${g}T00:00:00Z`);

export const gunGecerli = (g: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(g)) return false;
  const t = ms(g);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === g;
};

export const gunEkle = (g: Gun, n: number): Gun => new Date(ms(g) + n * gunMs).toISOString().slice(0, 10);

/** 1 = pazartesi … 7 = pazar */
export const haftaninGunu = (g: Gun) => new Date(ms(g)).getUTCDay() || 7;

export const dbTarihi = (g: Gun) => new Date(ms(g));
export const gunden = (d: Date): Gun => d.toISOString().slice(0, 10);

/** Türkiye saatine göre bugün */
export const bugun = (): Gun =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());

export const uzunTarih = (g: Gun) =>
  new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(ms(g));

export const kisaTarih = (g: Gun) =>
  new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" }).format(ms(g));

export const gunAdi = (g: Gun) =>
  new Intl.DateTimeFormat("tr-TR", { weekday: "long", timeZone: "UTC" }).format(ms(g)).toLocaleLowerCase("tr");

export const zamanYaz = (d: Date) =>
  new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);
