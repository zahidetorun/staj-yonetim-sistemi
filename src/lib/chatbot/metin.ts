/** Arama için metin hazırlığı ve indirme gerektirmeyen yerel vektörleme. */
export const BOYUT = 1024;
export const YEREL_MODEL = "yerel-v1";

const HARF: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
export const sade = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/[çğıöşüâîû]/g, (h) => HARF[h]).replace(/(\d+)\s*\.\s*(sinif|ayin)/g, "$1 $2").replace(/[^a-z0-9]+/g, " ").trim();

// Anlamı taşımayan sözcükler
const DURAK = new Set(
  ("acaba ama ancak artik bana bazi belki ben beni benim bir biraz biz bu buna bunu da daha de diye en eger gibi hem hep her hic icin ile ise iste ki kim mi miyim misin misiniz mu muyum mudur musun midir mi ne neden nasil niye o olarak olan " +
    "olur oluyor olsa olsun olmasi oldu olacak olmali olmaliyim onu orada pek peki sana sadece sey siz su tam tum var ve veya ya yani yine yok cok lazim gerek gerekiyor gerekli gerekir hakkinda acisindan merhaba selam hocam lutfen tesekkurler bilgi bilmiyorum ogrenebilir " +
    "yapmaliyim yapabilirim yapabilir yapmam yapsam yapilir yapiliyor yapilmasi yaparim yapacagim yapacam yapmak yapmasi yapsak yapilabilir yapilmaz istiyorum isterim istedi istiyor diyor dedi hem bekcam bakcam nerden gunluk tane adet kullan kullanabilir vermek veriyor bekliyorum gundur kaldim ayri olmayan yoksa yapacak cunku tamam okey olacagim edeyim versem atsam alsam olabilir kabul edili lan ya iyi sikinti sorun problem gerekecek mecbur zorunda benden bana seye sey senin sirasinda icinde yaparken bugun yarin ediyorum edebilir edebilirim ederim etmem etmeliyim ediliyor edilir soyler misin anlat nedir neler nerede nereden nereye hangi simdi").split(" "),
);

// Aynı anlama gelen köklerin ortak biçimi; kökler sözcüğün ilk harfleridir.
const ESANLAM: [RegExp, string][] = [
  [/^(sgk|ssk|sigort|prim|4a$|bildirg|bildirim)/, "sigorta"], [/^(maas|ucret|para|odeme|oden|odey|oduyo)/, "ucret"], [/^(firma|sirket|isyer|isletm|kurum|fabrik|ajans|startu|holdin)/, "firma"],
  [/^(kase|muhur|damga)/, "kase"], [/^(evrak|belge|form|dokuman)/, "belge"], [/^(video|vlog)/, "vlog"], [/^(uzaktan|online|remote|evden|hibrit|cevrimic)/, "uzaktan"],
  [/^(yurtdis|ulke|erasmus|alman|avrup|amerik|holland|ingilt|frans|italy|ispan|polon|kanad|abd$|bulgar|yunan|avust|belcik|isvec)/, "yurtdisi"], [/^(red|kabuledilmez|geri$)/, "ret"], [/^(basvur|muracaat)/, "basvuru"], [/^(defter|rapor$|raporu)/, "defter"],
  [/^(teslim)/, "teslim"], [/^(vize|final|sinav|butunle)/, "sinav"], [/^(tatil|bayram|arife)/, "tatil"], [/^(komisyon|hoca)/, "komisyon"], [/^(iptal|vazgec|birak)/, "vazgec"],
  [/^(muaf|saydir|sayil)/, "sayil"], [/^(basla)/, "basla"], [/^(bitir|bitis|biter|bitin|bitti|bitiy)/, "bitis"], [/^(gonullu|istege)/, "gonullu"], [/^(muhendis)/, "muhendis"], [/^(cumartes)/, "cumartesi"],
  [/^(karekod|qr)/, "karekod"], [/^(hasta|rapor|devamsiz|gidemed|gelemed)/, "devamsiz"], [/^(bol(un|me|ebi|sem)|parca)/, "bolme"], [/^(yerin|yeri$|yer$|yerim)/, "yer"],
  [/^(ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)/, "hangiay"], [/^(jpg|jpeg|png|pdf|word|docx|dosya|boyut)/, "dosya"], [/^(studyo|banka|belediy|hastan|okul$|otel|magaza)/, "firma"],
  [/^(ekstra|fazladan|ucuncu)/, "gonullu"], [/^(sehir|uzakta|baska sehir)/, "uzakta"], [/^(sure|suren|suruyo|surec)/, "sure"], [/^(musteri|patron|yetkili|sorumlu)/, "sorumlu"], [/^(mail|eposta|iletis|ulas|mesaj|telefonu)/, "iletisim"], [/^(sifre|parola)/, "sifre"], [/^(unut|hatirla)/, "unut"], [/^(kilit|bloke|giris|giremi|girem)/, "giris"], [/^(gitmede|sahte|naylon|gostermelik)/, "sahte"], [/^(fotogr|telefond|cekti|cekip)/, "foto"],
  [/^(imza)/, "imza"], [/^(onay)/, "onay"], [/^(pazartesi|sali|carsamb|persemb|cuma)$/, "haftagunu"], [/^(acil(i|a)|ac(ik|il)$)/, "acilis"], [/^(zorunl|mecbur)/, "zorunlu"], [/^(anlasm|bulur|bulam|bulmak|bulma|buluy|ayarl)/, "bulma"],
  [/^(kargo|kurye|posta|gonder|yolla)/, "gonder"], [/^(mezun)/, "mezun"], [/^(itiraz)/, "itiraz"], [/^(gec$|gecik|yetis)/, "gecikme"], [/^(kal(di|mis|an)$)/, "kaldi"],
];
// Her soruda geçtiği için ayırt etmeyen kökler
const HAFIF: Record<string, number> = { staj: 0.12, stajy: 0.3, gun: 0.45, zaman: 0.45, tarih: 0.5, yap: 0.2, kac: 0.5, belge: 0.8 };

export function kokler(metin: string): string[] {
  const birlesik = sade(metin).replace(/\byurt disi/g, "yurtdisi").replace(/\be devlet/g, "edevlet").replace(/\bis yeri/g, "isyeri").replace(/\bis gunu/g, "gun").replace(/\bisgunu/g, "gun")
    .replace(/\bistege bagli/g, "istegebagli").replace(/\bek ?1 ?a\b/g, "ek1a").replace(/\bek (\d)\b/g, "ek$1").replace(/\bstaj (1|i)\b(.*)\bstaj (2|ii)\b/g, "iki staj$2").replace(/\b(staj) (\d|i{1,2})\b/g, "staj").replace(/\b(\d) (sinif)/g, "kacinci sinif").replace(/\b(birinci|ikinci|ucuncu|dorduncu) sinif/g, "kacinci sinif").replace(/\bdonem ici\w*/g, "donemici");
  return birlesik.split(" ").filter((w) => w && !DURAK.has(w)).map((w) => ESANLAM.find(([d]) => d.test(w))?.[1] ?? (/^\d+$/.test(w) ? w : w.slice(0, 5)));
}

function karma(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Sözcük kökleri, kök çiftleri ve üçlü harf dizilerinden sabit uzunlukta vektör (özellik karması).
 * Harf dizileri yazım hatalarına ve Türkçe eklere dayanıklılık sağlar. Anlam bilmez; anlam için gömme modeli bağlanabilir.
 */
export function yerelVektor(metin: string): number[] {
  const v = new Array<number>(BOYUT).fill(0);
  const ekle = (oz: string, agirlik: number) => {
    const h = karma(oz);
    v[h % BOYUT] += h & 0x80000000 ? agirlik : -agirlik;
  };
  const k = kokler(metin);
  for (const [i, w] of k.entries()) {
    const a = HAFIF[w] ?? 1;
    ekle(`k:${w}`, a);
    if (i) ekle(`c:${k[i - 1]}_${w}`, 0.35 * Math.min(a, HAFIF[k[i - 1]] ?? 1));
    const d = `_${w}_`;
    if (a >= 0.5) for (let j = 0; j + 3 <= d.length; j++) ekle(`h:${d.slice(j, j + 3)}`, 0.16 * a);
  }
  const boy = Math.hypot(...v);
  return boy ? v.map((x) => x / boy) : v;
}

const STAJ_IZI = /\b(staj|dosya|tara(dig|ma)|yukle|zarf|dogrulama|uyelik|parola|sifre|hesab|onay|form|vlog|video|tatil|bayram|teslim|bildirge|4a\b|jpg|png|pdf|belge|evrak|denetim|imza|stajy|intern|firma|sirket|isyer|sgk|sigort|sicil|vlog|kase|komisyon|defter|ek ?-?[123]a?\b|kabul form|obs|muhendis|isgun|basvur)/;
// Öğrenci işlerinin staj dışı konuları
const DIS_IZI =
  /\b(ders (kaydi|kayit|secim|program|notu|icerig)|kayit yenile|kayit dondur|harc|burs|kyk|yurt(ta|lar|un)?\b(?! ?dis)|yemekhane|yemek|kutuphane|transkript|not ortalama|gano|agno|cap\b|cift anadal|yan dal|erasmus (basvuru|hibe|puan)|diploma|mezuniyet toren|kimlik kart|ogrenci belge|(burs|harc)(u|um|imi?|ini|lar)\b|secmeli|kampus|mazeret sinav|tek ders|(yaz okulu|okul|yurt) ucret|hava|mac\b|hikaye|roman|sarki|muzik|saat kac|gunlerden|(hastane|eczane|market|durak)\w* nerede|fikra|siir|sarki|film|doviz|dolar|borsa|bitcoin|odev|proje odev|python|javascript|kod yaz|cevir|tarif|siyaset|secim\b|cumhurbaskan|servis saat|otobus|(final|vize)(ler)? (ne|tarih|sonuc|not)|sinav(lar\w*|i)? (ne zaman|tarih|program|sonuc|yer)|butunleme(ler)? ne zaman|akademik takvim|okul ne zaman|ders(ler)? ne zaman|kulup|oryantasyon|pasaport|askerlik|tecil|spor salonu|wifi|internet sifre)/;

export type Kapsam = "staj" | "disi" | "belirsiz";
export function kapsam(soru: string): Kapsam {
  const s = sade(soru);
  const staj = STAJ_IZI.test(s);
  if (DIS_IZI.test(s) && !/\b(staj|firma|sirket|isyer|is yer)/.test(s)) return "disi";
  return staj ? "staj" : "belirsiz";
}

/**
 * Sözcük dizini: sorudaki ayırt edici köklerin ne kadarı bir bilgi maddesinde geçiyor?
 * Bilgi tabanında hiç olmayan bir sözcük (örneğin "kravat") oranı düşürür; chatbot o zaman uydurmak yerine bilmediğini söyler.
 */
export class SozcukDizini {
  private sorularda = new Map<string, Set<string>>();
  private metinde = new Map<string, Set<string>>();
  private seyreklik = new Map<string, number>();
  private enSeyrek: number;

  constructor(maddeler: { anahtar: string; sorular: string[]; metin: string }[]) {
    const sayac = new Map<string, number>();
    for (const m of maddeler) {
      const s = new Set(m.sorular.flatMap(kokler));
      this.sorularda.set(m.anahtar, s);
      this.metinde.set(m.anahtar, new Set(kokler(m.metin)));
      for (const t of s) sayac.set(t, (sayac.get(t) ?? 0) + 1);
    }
    const n = maddeler.length;
    for (const [t, c] of sayac) this.seyreklik.set(t, Math.log(1 + n / c));
    this.enSeyrek = Math.log(1 + n / 2);
  }

  kapsama(soru: string, anahtar: string): number {
    const s = this.sorularda.get(anahtar);
    const m = this.metinde.get(anahtar);
    if (!s || !m) return 0;
    let var_ = 0;
    let toplam = 0;
    for (const t of new Set(kokler(soru))) {
      const a = t === "staj" ? 0.15 : /^\d+$/.test(t) ? 0.5 : Math.min(this.enSeyrek, this.seyreklik.get(t) ?? this.enSeyrek);
      toplam += a;
      if (s.has(t)) var_ += a;
      else if (m.has(t)) var_ += 0.65 * a;
    }
    // Yalnızca "gün", "zaman" gibi her soruda geçen sözcüklerden oluşan soru hiçbir konuyu belirtmez.
    const anlam = [...new Set(kokler(soru))].reduce((t, w) => t + (HAFIF[w] ?? 1), 0);
    return toplam ? (var_ / toplam) * Math.min(1, anlam / 0.6) : 0;
  }
}

/** Yerel vektörde benzerlik ile kapsama birleşir; gömme modeli anlamı kendisi taşıdığı için orada ağırlık benzerliktedir. */
export const birlesikPuan = (benzerlik: number, kapsama: number, yerel = true) => (yerel ? 0.5 * benzerlik + 0.5 * kapsama : 0.8 * benzerlik + 0.2 * kapsama);

export const ESIK = { yerel: { kesin: 0.62, olasi: 0.5, oneri: 0.4, fark: 0.06 }, model: { kesin: 0.66, olasi: 0.54, oneri: 0.45, fark: 0.03 } } as const;

export type Karar = "YANIT" | "KAPSAM_DISI" | "BILMIYOR";
type Esik = { kesin: number; olasi: number; oneri: number; fark: number };
/** `ikinci`: ikinci sıradaki konunun puanı. İki konu başa başsa ve puan yüksek değilse yanıt yerine seçenek sunulur. */
export function kararVer(puan: number, ikinci: number, k: Kapsam, esik: Esik = ESIK.yerel): Karar {
  if (k === "disi") return "KAPSAM_DISI";
  const onde = puan - ikinci;
  // Puan orta düzeyde olsa da öteki konuların açıkça önündeki konu yanıtlanır.
  if (puan >= esik.kesin || (k === "staj" && ((puan >= esik.olasi && onde >= esik.fark) || (puan >= esik.oneri + 0.03 && onde >= 2 * esik.fark)))) return "YANIT";
  // Konusu belirsiz ama bilgi tabanına yakın soru reddedilmez; benzer konular önerilir.
  return k === "staj" || puan >= esik.oneri ? "BILMIYOR" : "KAPSAM_DISI";
}
