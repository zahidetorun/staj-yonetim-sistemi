import type { StajKurallari } from "./isgunu";

export type Adim = { no: number; ad: string; metin: string; dikkat?: string };
export type Asama = { ad: string; adimlar: Adim[] };

const ayGun = (g: string) =>
  new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" }).format(Date.parse(`2000-${g}T00:00:00Z`));

/** Bölümün 17 adımlı staj süreci. Sayı ve tarihler yönetici ayarlarından gelir. */
export const surec = (k: StajKurallari, a: Map<string, string>): Asama[] => [
  {
    ad: "Hazırlan",
    adimlar: [
      { no: 1, ad: "Yönergeyi ve duyuruları oku", metin: "Bölümün ve fakültenin staj sayfalarındaki güncel bilgilere bak." },
      { no: 2, ad: "Stajın dönemini seç", metin: "Yaz tatilinde ya da ders döneminde yapabilirsin. Form ve başvuru tarihi buna göre değişir." },
      { no: 3, ad: "Başvuru tarihini kontrol et", metin: `Yaz stajına ${ayGun(k.yazBaslangic)}-${ayGun(k.yazSon)} arasında, dönem içi staja her ayın ilk ${k.donemIciSonGun} gününde başvurulur.` },
      { no: 4, ad: "Staj yerini bul", metin: "Firma yazılım ya da donanım alanında çalışmalı.", dikkat: "Sorumlu mühendisi olmayan firmada staj yapılamaz." },
      { no: 5, ad: "Staj günlerini hesapla", metin: `Tatilleri çıkar, sınavlardan kaçın, ${k.isgunu} işgününü tamamla. Staj planlayıcı bunu senin için yapar.` },
    ],
  },
  {
    ad: "Başvur",
    adimlar: [
      { no: 6, ad: "Formları hazırla", metin: "Yaz için EK-1, dönem içi için EK-1A. Ücret alacaksan EK-2 de gerekir. Giriş yapıp bilgileri yazınca sistem formları doldurur." },
      { no: 7, ad: "Firmaya imzalat", metin: "Yetkili formu imzalar ve kaşeler; sonra tarayıp tek dosya olarak yükle.", dikkat: "İmza da kaşe de ıslak olmalı; görüntü olarak yapıştırılan kabul edilmez." },
      { no: 8, ad: "Belgeleri gönder", metin: "Göndermeden önce tarihleri, imzayı, kaşeyi ve taramanın okunurluğunu bir kez daha kontrol et." },
      { no: 9, ad: "Komisyon onayını bekle", metin: "Belgelerin önce otomatik denetlenir; eksik varsa hemen söylenir. Komisyon incelemeye alana kadar başvurunu geri çekebilirsin." },
      { no: 10, ad: "Onaylı formu al", metin: "Karar çıkınca bildirim gelir; onaylı formu başvurunun sayfasından indirirsin.", dikkat: `Staja ${a.get("onay.hatirlatma_gun")} gün kaldıysa ve onay gelmediyse komisyona yaz.` },
    ],
  },
  {
    ad: "Stajını yap",
    adimlar: [
      { no: 11, ad: "SGK girişini kontrol et", metin: `Başlangıçtan yaklaşık ${a.get("sgk.kontrol_gun")} gün önce e-Devlet'te 4A işe giriş bildirimine bak.`, dikkat: "SGK girişin görünmüyorsa staja başlama." },
      { no: 12, ad: "Staja başla", metin: "Onayın ve SGK girişin tamamsa ilk gün firmada ol." },
      { no: 13, ad: "OBS'ye staj bilgilerini gir", metin: "Firma ve tarihleri OBS'deki staj alanına yaz. OBS onayını beklemen gerekmez." },
      { no: 14, ad: "Defterini her gün doldur", metin: "Her staj günü için en az bir sayfa yaz; sayfaları firmaya imzalatıp kaşelet." },
      { no: 15, ad: "Sicil fişini firmaya ver", metin: "Staj sonunda firma doldurur ve kapalı zarfla sana teslim eder." },
      { no: 16, ad: "Staj vlogunu çek", metin: `En az ${a.get("defter.vlog_dakika")} dakika; ilk, orta ve son günlerden bölümler olsun. Bağlantısını ve karekodunu defterin son sayfasına ekle.` },
    ],
  },
  {
    ad: "Teslim et",
    adimlar: [
      { no: 17, ad: "Defteri yükle, belgeleri teslim et", metin: "Defteri tek PDF olarak yükle. Islak imzalı başvuru belgesini ve kapalı zarfla sicil fişini bir komisyon üyesine elden ver. Defterin aslı, komisyon istemedikçe teslim edilmez.", dikkat: "Kargoyla gönderilen kabul edilmez." },
    ],
  },
];
