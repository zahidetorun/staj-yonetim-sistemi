/** Deneme hesaplarının adresleri (.test alanı gerçek hayatta var olamaz) */
export const ornekAdres = (eposta: string) => /\.test$/i.test(eposta.trim());

export function yerelSunucu(smtpAdresi: string) {
  const ad = URL.canParse(smtpAdresi) ? new URL(smtpAdresi).hostname : "";
  return ["posta", "localhost", "127.0.0.1", "[::1]"].includes(ad);
}

/** Tarayıcıların bildirim sunucuları. Sunucumuz yalnızca bunlara istek atar; kullanıcı başka adres veremez. */
const PUSH_SUNUCULARI = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/];
export function pushAdresiGecerli(adres: string) {
  if (!URL.canParse(adres)) return false;
  const u = new URL(adres);
  return u.protocol === "https:" && !u.port && !u.username && !u.password && PUSH_SUNUCULARI.some((r) => r.test(u.hostname));
}

/** Teams akışlarının (Power Automate) ve eski web kancalarının sunucuları */
const TEAMS_SUNUCULARI = [/\.logic\.azure\.com$/, /\.api\.powerplatform\.com$/, /\.webhook\.office\.com$/];
export function teamsAdresiGecerli(adres: string) {
  if (!URL.canParse(adres)) return false;
  const u = new URL(adres);
  return u.protocol === "https:" && (!u.port || u.port === "443") && !u.username && !u.password && TEAMS_SUNUCULARI.some((r) => r.test(u.hostname));
}

const BEKLEME_DK = [1, 5, 30, 120];
/** n. denemeden sonra ne zaman yeniden deneneceği; null ise vazgeçilir */
export const sonrakiZaman = (deneme: number, simdi: number) => (deneme > BEKLEME_DK.length ? null : new Date(simdi + BEKLEME_DK[deneme - 1] * 60_000));

/** Form alanlarından SMTP adresi. 465 baştan şifrelidir; diğer portlarda şifreli bağlantıya geçiş zorunlu tutulur. */
export function smtpAdresi(g: { sunucu: string; port: number; kullanici: string; sifre: string }) {
  const kimlik = g.kullanici ? `${encodeURIComponent(g.kullanici)}:${encodeURIComponent(g.sifre)}@` : "";
  const yerel = yerelSunucu(`smtp://${g.sunucu}`);
  return `${g.port === 465 ? "smtps" : "smtp"}://${kimlik}${g.sunucu}:${g.port}${g.port === 465 || yerel ? "" : "?requireTLS=true"}`;
}

export function smtpOku(adres: string | null) {
  if (!adres || !URL.canParse(adres)) return null;
  const u = new URL(adres);
  return { sunucu: u.hostname, port: Number(u.port) || (u.protocol === "smtps:" ? 465 : 587), kullanici: decodeURIComponent(u.username), sifre: decodeURIComponent(u.password) };
}

/** Öğrenci kendi bildirimini tam görür. Görevlilerin bildiriminde öğrenci adı geçebildiği için bu ayrıntı dış servislere gitmez. */
export const disMetin = (rol: string, metin: string) => (rol === "OGRENCI" ? metin : "Ayrıntıyı görmek için siteyi aç.");
