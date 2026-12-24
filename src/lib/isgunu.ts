import { gunAdi, gunEkle, haftaninGunu, uzunTarih, type Gun } from "./tarih";

export type Donem = "YAZ" | "DONEM_ICI";
export type TakvimTuru = "RESMI_TATIL" | "YARIM_GUN" | "SINAV" | "DERS_DONEMI" | "YAZ_OKULU";
export type TakvimGirdisi = { ad: string; tur: TakvimTuru; baslangic: Gun; bitis: Gun };

export type StajKurallari = {
  /** Bir stajın işgünü sayısı; öğrenci daha uzun ya da kısa bir süre de yazabilir */
  isgunu: number;
  oncedenGun: number;
  yazBaslangic: string; // "06-01"
  yazSon: string; // "07-15"
  /** Son günden sonra sistemin sessizce açık kaldığı gün sayısı */
  yazEkGun: number;
  donemIciSonGun: number;
  haftalikEnAz: number;
  pazartesiBaslar: boolean;
  yarimGunSayilir: boolean;
};

export type PlanGunu = { tarih: Gun; durum: "staj" | "tatil" | "bos"; sira?: number; ad?: string; sinav?: string };
/** `kural`: belge denetimindeki kuralın kodu */
export type Bulgu = { tur: "hata" | "uyari" | "bilgi"; metin: string; kural?: string };
export type Plan = { gunler: PlanGunu[]; bitis: Gun | null; sonBasvuru: Gun; bulgular: Bulgu[] };

export type PlanGirdisi = {
  baslangic: Gun;
  donem: Donem;
  cumartesi: boolean;
  /** Dönem içi stajda çalışılan günler: 1 = pazartesi … 6 = cumartesi */
  haftaGunleri: number[];
  takvim: TakvimGirdisi[];
  kurallar: StajKurallari;
  bugun: Gun;
  /** Öğrencinin yazdığı staj gün sayısı; yoksa kuraldaki */
  gunSayisi?: number | null;
  /** Öğrencinin dersi olan günler; staj günüyle çakışırsa uyarı çıkar */
  dersGunleri?: number[];
  /** Dersleri bitmiş öğrenci sınav günlerinde de staj yapabilir */
  dersleriBitti?: boolean;
  /** Komisyon bu başvuruda süreyi esnetti: yaz kapanışı aranmaz. Geç başvuru uyarısı kalır; öğrenci esnetildiğini bilmez. */
  sureEsnek?: boolean;
};

export const EN_COK_GUN = 60;
const GUN_ADLARI = ["pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"];

const EN_UZUN_ARAMA = 400;

const icinde = (g: Gun, o: TakvimGirdisi) => g >= o.baslangic && g <= o.bitis;

/** Son başvuru günü: hem staja kaç gün kala kuralına hem başvuru dönemine uyan en geç gün. */
export function sonBasvuruGunu(baslangic: Gun, donem: Donem, k: StajKurallari): Gun {
  const son = gunEkle(baslangic, -k.oncedenGun);
  if (donem === "YAZ") {
    const kapanis = `${baslangic.slice(0, 4)}-${k.yazSon}`;
    return son > kapanis ? kapanis : son;
  }
  return Number(son.slice(8)) > k.donemIciSonGun
    ? `${son.slice(0, 8)}${String(k.donemIciSonGun).padStart(2, "0")}`
    : son;
}

/** Yaz başvurularının sistemde kapandığı gün; bu gün de açıktır. */
export const yazKapanisi = (yil: string, k: Pick<StajKurallari, "yazSon" | "yazEkGun">): Gun => gunEkle(`${yil}-${k.yazSon}`, k.yazEkGun);

/** Staj bürosunun listeyi en geç istediği gün: stajın başladığı haftadan önceki çarşamba */
export const buroSonGunu = (baslangic: Gun): Gun => gunEkle(baslangic, 1 - haftaninGunu(baslangic) - 5);

/** Pazartesi dışında başlayan staj için sebep istenir. Dönem içinde pazartesi seçili değilse zaten başlanamaz. */
export const gerekceIster = (g: { baslangic: Gun | null; donem: Donem; haftaGunleri: number[] }, k: Pick<StajKurallari, "pazartesiBaslar">) =>
  k.pazartesiBaslar && !!g.baslangic && haftaninGunu(g.baslangic) !== 1 && (g.donem === "YAZ" || g.haftaGunleri.includes(1));

export function stajPlanla(g: PlanGirdisi): Plan {
  const { baslangic, donem, takvim, kurallar: k } = g;
  const hedef = g.gunSayisi || k.isgunu;
  const bulgular: Bulgu[] = [];
  const hata = (kural: string, metin: string) => bulgular.push({ tur: "hata", metin, kural });
  const uyari = (kural: string, metin: string) => bulgular.push({ tur: "uyari", metin, kural });
  const bilgi = (metin: string) => bulgular.push({ tur: "bilgi", metin });

  const sonBasvuru = sonBasvuruGunu(baslangic, donem, k);

  const calisilan = new Set(
    donem === "YAZ" ? [1, 2, 3, 4, 5, ...(g.cumartesi ? [6] : [])] : g.haftaGunleri.filter((n) => n >= 1 && n <= 6),
  );
  if (donem === "DONEM_ICI" && calisilan.size < k.haftalikEnAz)
    hata("tarih_uygunlugu", `Dönem içi stajda haftada en az ${k.haftalikEnAz} gün seçmelisin.`);

  const gunler: PlanGunu[] = [];
  let sira = 0;
  let bitis: Gun | null = null;
  for (let i = 0; calisilan.size > 0 && i < EN_UZUN_ARAMA && sira < hedef; i++) {
    const tarih = gunEkle(baslangic, i);
    const tatil = takvim.find(
      (o) => (o.tur === "RESMI_TATIL" || (o.tur === "YARIM_GUN" && !k.yarimGunSayilir)) && icinde(tarih, o),
    );
    const sinav = takvim.find((o) => o.tur === "SINAV" && icinde(tarih, o))?.ad;
    if (tatil) gunler.push({ tarih, durum: "tatil", ad: tatil.ad });
    else if (calisilan.has(haftaninGunu(tarih))) {
      gunler.push({ tarih, durum: "staj", sira: ++sira, sinav });
      bitis = tarih;
    } else gunler.push({ tarih, durum: "bos" });
  }
  if (sira < hedef) bitis = null;
  if (hedef < k.isgunu) uyari("staj_tarihleri", `Bir zorunlu staj ${k.isgunu} işgünüdür; sen ${hedef} gün yazdın. Eksik kalan günler ayrıca tamamlanır.`);
  if (hedef > k.isgunu) uyari("tarih_uygunlugu", `Bir zorunlu staj tam ${k.isgunu} işgünüdür; sen ${hedef} gün yazdın. Komisyon fazla günü kabul etmeyebilir.`);
  if (donem === "DONEM_ICI" && !g.dersleriBitti) {
    const cakisan = (g.dersGunleri ?? []).filter((n) => calisilan.has(n)).map((n) => GUN_ADLARI[n - 1]);
    if (cakisan.length) uyari("tarih_uygunlugu", `Hem dersin hem stajın olan gün var: ${cakisan.join(", ")}. Devam zorunluluğu olan dersin olduğu gün staj yapamazsın.`);
  }

  // Başlangıç günü
  if (gunler.length && gunler[0].durum !== "staj")
    hata("baslangic_gunu", `${uzunTarih(baslangic)} çalışılan bir gün değil. Başka bir başlangıç günü seç.`);
  else if (gerekceIster({ baslangic, donem, haftaGunleri: [...calisilan] }, k))
    uyari("baslangic_gunu", `Stajın pazartesi başlaması beklenir; seçtiğin gün ${gunAdi(baslangic)}. Geçerli bir sebep yazman gerekir.`);

  // Başvuru tarihi
  if (donem === "YAZ") {
    const acilis = `${baslangic.slice(0, 4)}-${k.yazBaslangic}`;
    if (sonBasvuru < acilis)
      hata(
        "basvuru_donemi",
        `Yaz başvuruları ${uzunTarih(acilis)} günü açılır ve ${k.oncedenGun} gün önceden yapılır. ` +
          `En erken ${uzunTarih(gunEkle(acilis, k.oncedenGun))} günü başlayabilirsin.`,
      );
  }
  if (!g.sureEsnek && donem === "YAZ" && g.bugun > yazKapanisi(baslangic.slice(0, 4), k))
    hata("basvuru_donemi", `${baslangic.slice(0, 4)} yaz stajı başvuruları ${uzunTarih(`${baslangic.slice(0, 4)}-${k.yazSon}`)} günü kapandı.`);
  else if (sonBasvuru < g.bugun)
    uyari("onay_tarihi", `Bu başlangıç için son başvuru günü ${uzunTarih(sonBasvuru)} idi. Yine de başvurabilirsin, ama stajın geçersiz sayılabilir.`);

  // Yaz stajı, bahar bütünleme sınavları bittikten sonra başlar (madde 26)
  const butunleme = donem === "YAZ" && takvim.find((o) => o.tur === "SINAV" && /b[üu]t[üu]nleme/i.test(o.ad) && o.bitis.slice(0, 4) === baslangic.slice(0, 4) && o.bitis.slice(5) >= "05-01" && o.bitis.slice(5) < "08-15");
  const erken = butunleme && baslangic <= butunleme.bitis ? butunleme : null;
  if (erken) hata("tarih_uygunlugu", `Yaz stajı ${erken.ad} bittikten sonra başlar. En erken ${uzunTarih(gunEkle(erken.bitis, 1))} günü başlayabilirsin.`);

  // Dönem ve sınav çakışmaları
  if (bitis) {
    const son = bitis;
    const cakisan = (o: TakvimGirdisi) => o.baslangic <= son && o.bitis >= baslangic;
    for (const o of takvim.filter(cakisan)) {
      const stajGunuVar = gunler.some((x) => x.durum === "staj" && icinde(x.tarih, o));
      if (!stajGunuVar) continue;
      if (o.tur === "SINAV" && o !== erken && !g.dersleriBitti) uyari("tarih_uygunlugu", `Planın ${o.ad} ile çakışıyor. Aktif öğrenciler bu günlerde staj yapamaz.`);
      if (o.tur === "DERS_DONEMI" && donem === "YAZ")
        hata("tarih_uygunlugu", `Planın ${o.ad} ile çakışıyor. Bu tarihler için dönem içi stajı seç.`);
      if (o.tur === "YAZ_OKULU" && donem === "YAZ")
        bilgi("Planın yaz okuluna denk geliyor. Yaz okuluna kayıtlıysan dönem içi staj kuralları geçerli olabilir.");
    }
    const takvimSonu = takvim.reduce((a, o) => (o.bitis > a ? o.bitis : a), "");
    if (bitis > takvimSonu) uyari("tarih_uygunlugu", "Bu tarihler için akademik takvim henüz girilmemiş. Tatiller hesaba katılmadı.");
  }
  return { gunler, bitis, sonBasvuru, bulgular };
}

/** Takvimde sayılmayan günler ve nedenleri: önce tatiller tek tek, sonra hafta sonu ve gidilmeyen günler toplu */
export function sayilmayanGunler(p: Pick<Plan, "gunler">, donem: Donem): { ad: string; gunler: string }[] {
  const liste: { ad: string; gunler: string }[] = [];
  const tatiller = new Map<string, Gun[]>();
  for (const g of p.gunler) if (g.durum === "tatil") tatiller.set(g.ad!, [...(tatiller.get(g.ad!) ?? []), g.tarih]);
  for (const [ad, t] of tatiller) liste.push({ ad, gunler: t.length === 1 ? `${uzunTarih(t[0])} ${gunAdi(t[0])}` : `${uzunTarih(t[0])} - ${uzunTarih(t[t.length - 1])}, ${t.length} gün` });
  const say = (f: (n: number) => boolean) => p.gunler.filter((g) => g.durum === "bos" && f(haftaninGunu(g.tarih))).length;
  for (const [ad, n] of [["Pazar", say((x) => x === 7)], [donem === "YAZ" ? "Cumartesi (çalışacağını belirtmedin)" : "Seçmediğin günler", say((x) => (donem === "YAZ" ? x === 6 : x < 7))]] as const)
    if (n) liste.push({ ad, gunler: `${n} gün` });
  return liste;
}

/** Uyarısız ilk yaz başlangıcı; hesaplayıcının açılış değeri. */
export function onerilenYazBaslangici(g: Omit<PlanGirdisi, "baslangic" | "donem">): Gun {
  let yil = Number(g.bugun.slice(0, 4));
  if (g.bugun.slice(5) > g.kurallar.yazSon) yil++;
  let gun = gunEkle(`${yil}-${g.kurallar.yazBaslangic}`, g.kurallar.oncedenGun);
  while (haftaninGunu(gun) !== 1) gun = gunEkle(gun, 1);
  const ilk = gun;
  for (let i = 0; i < 12; i++, gun = gunEkle(gun, 7))
    if (stajPlanla({ ...g, donem: "YAZ", baslangic: gun }).bulgular.every((b) => b.tur === "bilgi")) return gun;
  return ilk;
}
