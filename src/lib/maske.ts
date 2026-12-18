const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Dil modeline gidecek metinden kişisel bilgileri çıkarır: verilen adlar, TC, telefon, e-posta, bağlantı ve uzun numaralar.
 * Ad parçaları sözcük başında aranır; "Öykü'nün", "Ayşe'yle" gibi ekli biçimler de yakalanır.
 */
export function maskele(metin: string, adlar: (string | null | undefined)[]): string {
  let m = metin
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[e-posta]")
    .replace(/https?:\/\/\S+/g, "[bağlantı]")
    .replace(/(?<!\d)(?:\+?90[\s-]?)?0?\(?5\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)/g, "[telefon]")
    .replace(/(?<!\d)\d{7,}(?!\d)/g, "[numara]");
  const parcalar = [...new Set(adlar.flatMap((a) => [a, ...(a?.split(/\s+/) ?? [])]).filter((a): a is string => !!a && a.length >= 3))].sort((a, b) => b.length - a.length);
  for (const p of parcalar) {
    const bicimler = new Set([p, p.toLocaleUpperCase("tr"), p.toLocaleLowerCase("tr")]);
    m = m.replace(new RegExp(`(?<![\\p{L}\\d])(${[...bicimler].map(kacis).join("|")})(?=$|[^\\p{L}\\d])`, "gu"), "[ad]");
  }
  return m;
}
