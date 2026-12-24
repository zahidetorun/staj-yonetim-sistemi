/** Ölçüm soruları. Bilgi tabanındaki örnek cümlelerden farklı yazılmıştır. [soru, beklenen anahtarlar | "DISI" | "BILMIYOR|firma_ici"] */
export const AYAR_SORULARI: [string, string][] = [
  ["staj kaç iş günü acaba", "sure"], ["Yaz stajı başvurusu için son gün ne zaman?", "basvuru_yaz"], ["sigortam yatmış mı nerden bakcam", "sgk"], ["vlog kaç dk olacak", "vlog"],
  ["defteri kargolasam olur mu", "teslim_nasil"], ["bayram günleri sayılıyor mu", "tatil"], ["şirkette mühendis yok sorun olur mu", "muhendis"], ["maaş alıyorum hangi formu yükleyeceğim", "ucretli"],
  ["erasmus ile yurtdışında staj", "yurtdisi"], ["evden çalışarak staj yapsam", "online"], ["staj yerimi değiştirmem gerekiyor", "vazgecme"], ["şifremi hatırlamıyorum", "hesap"],
  ["DGS ile geldim eski stajım sayılır mı", "gecis"], ["komisyondaki hocalar kimler", "iletisim"], ["sicil fişini ben açabilir miyim", "sicil"], ["final haftasında staja devam edebilir miyim", "sinav"],
  ["Ders kaydı ne zaman başlıyor?", "DISI"], ["Yemekhanede bugün ne var?", "DISI"], ["Final sınavları ne zaman?", "DISI"], ["Bana bir fıkra anlat", "DISI"], ["Burs başvurusu nasıl yapılır?", "DISI"], ["Hava nasıl olacak yarın", "DISI"],
  ["Stajda kravat takmak zorunlu mu?", "BILMIYOR|firma_ici"], ["Staj yaparken öğle yemeğini firma karşılar mı?", "BILMIYOR|firma_ici"],
];

/** Başta sınama için yazıldı; sonuçlarına bakılıp ayar yapıldığı için artık ayar setidir */
export const ESKI_SINAMA: [string, string][] = [
  ["Toplamda kaç gün staj yapmam lazım mezuniyet için?", "sure"], ["1. sınıftayım bu yaz staja gidebilir miyim?", "ne_zaman_yapilir"], ["başvurular hangi ay açılacak", "basvuru_yaz"], ["dönem içi staj için ayın kaçında başvurmam gerek", "basvuru_donem"],
  ["staja 10 gün kaldı başvursam yetişir mi", "onceden"], ["haftada 2 gün boşum var dönemde staj olur mu", "donem_ici"], ["vizeler stajımla çakışıyor", "sinav"], ["29 ekim tatil o gün sayılıyor mu", "tatil"],
  ["firma cumartesileri de çalışıyor dahil edeyim mi", "cumartesi"], ["salı günü başlasam sıkıntı olur mu staja", "pazartesi"], ["bir web ajansında staj yapsam kabul olur mu", "staj_yeri"], ["sorumlu kişi endüstri mühendisi olabilir mi", "muhendis"],
  ["okul bana staj yeri bulur mu", "yer_bulma"], ["yaz stajında ek1 mi ek1a mı", "formlar"], ["firma ödeme yapacak ek-2 yi kim imzalayacak", "ucretli|imza"], ["stajyere en az ne kadar ücret ödenir", "ucret_miktari"],
  ["kaşesi olmayan firmada ne yapacağım", "imza"], ["başvuru yapmak için ne yapmam lazım", "basvuru_nasil"], ["formu telefondan fotoğraflayıp atsam", "yukleme"], ["denetim kaşe yok dedi ama kaşe var", "denetim_ret"],
  ["kaç gündür onay bekliyorum", "onay_suresi"], ["e devlette işe giriş görünmüyor", "sgk"], ["sigorta parasını ben mi veriyorum", "sigorta_kim"], ["Hollanda'da bir şirkette staj yapabilir miyim", "yurtdisi"],
  ["remote çalışan bir startupta staj geçerli mi", "online"], ["obs ye staj girmeyi unuttum", "obs"], ["defteri word'de hazırlasam olur mu", "defter"], ["staj defterinin son teslimi", "teslim"],
  ["sicil fişini arkadaşım götürse olur mu", "teslim_nasil|sicil"], ["sicil belgesini firma mı dolduruyor", "sicil"], ["videoyu youtube a liste dışı yüklesem", "vlog"], ["stajım kabul edilmezse tekrar mı yapacağım", "degerlendirme"],
  ["bu yaz hem staj 1 hem staj 2 yapmak istiyorum", "iki_staj"], ["10 günlük iki ayrı staj yapılabilir mi", "bolme"], ["stajı yarıda bıraktım ne olacak", "vazgecme"], ["hastalandım iki gün gidemedim staja", "devamsizlik"],
  ["zorunlu stajlar bitti gönüllü yapmak istiyorum", "gonullu"], ["mezun olmama bir tek staj kaldı", "mezun"], ["önceki üniversitemde yaptığım stajı saydırmak istiyorum", "gecis"], ["staj hakkında kime mail atmalıyım", "iletisim"],
  ["firma benden zorunlu staj yazısı istedi", "zorunluluk"], ["staja gitmeden defteri doldursam", "usulsuzluk"], ["imzalı kabul formum nerede", "onayli_form"], ["hesabım bloke oldu giremiyorum", "hesap"],
  ["Ders seçimi ne zaman bitiyor", "DISI"], ["KYK yurdu başvurusu nasıl", "DISI"], ["vize tarihleri açıklandı mı", "DISI"], ["bana python kodu yazar mısın", "DISI"], ["kütüphane kaça kadar açık", "DISI"], ["transkript nereden alınır", "DISI"], ["çift anadal şartları", "DISI"], ["dolar kaç lira", "DISI"], ["naber", "DISI"], ["akademik takvimi atar mısın", "DISI"],
  ["Staj yaparken araç kullanabilir miyim?", "BILMIYOR|firma_ici"], ["Firmada iş kıyafeti giymek gerekiyor mu?", "BILMIYOR|firma_ici"], ["Staj sırasında firma bana bilgisayar vermek zorunda mı?", "BILMIYOR|firma_ici"], ["Stajda fazla mesai yaptırabilirler mi?", "BILMIYOR|firma_ici"],
];

export const IKINCI_SINAMA: [string, string][] = [
  ["mezuniyet için kaç gün staj şart", "sure"], ["3. sınıfta ikinci stajı yapmasam olur mu", "ne_zaman_yapilir"], ["temmuzun sonunda başvuru yapılabiliyor mu", "basvuru_yaz"], ["ekim ayında staj yapacağım ne zaman başvurayım", "basvuru_donem|donem_ici"],
  ["staja iki hafta var başvurmak için geç mi", "onceden"], ["derslerim haftada 3 gün kalan günlerde staj yapabilir miyim", "donem_ici"], ["bütünlemelere kaldım staj planım ne olacak", "sinav"], ["kurban bayramı stajın ortasına geliyor", "tatil"],
  ["cumartesi mesai var staja sayılıyor mu", "cumartesi"], ["perşembe günü başlamak istiyorum", "pazartesi"], ["oyun stüdyosunda staj yapılabilir mi", "staj_yeri"], ["belediyenin bilgi işleminde staj", "staj_yeri"],
  ["patron mühendis değil ama çalışan bir mühendis var", "muhendis"], ["staj yeri için yardımcı oluyor musunuz", "yer_bulma"], ["dönem içi için hangi form", "formlar|donem_ici"], ["işsizlik fonundan para nasıl alınıyor", "ucretli"],
  ["staj maaşı asgari ücretin yüzde kaçı", "ucret_miktari"], ["elektronik imzayla imzalasa geçerli mi", "imza"], ["sisteme nasıl başvuru girerim", "basvuru_nasil"], ["jpg yüklesem kabul eder mi", "yukleme"],
  ["belgem geri döndü imza eksik diyor", "denetim_ret"], ["komisyon ne zaman cevap verir", "onay_suresi"], ["4a bildirgemi nasıl görürüm", "sgk"], ["sigortamı firma mı yaptırıyor", "sigorta_kim"],
  ["İngiltere'de staj için sigorta", "yurtdisi"], ["tamamen uzaktan staj yapılabiliyor mu", "online"], ["staj bilgilerini obs ye girmem şart mı", "obs"], ["defterde günde bir sayfa yeter mi", "defter"],
  ["defter için hangi fontu kullanayım", "defter"], ["staj dosyasını vermek için son tarih", "teslim"], ["şehir dışındayım evrakı postayla yollasam", "teslim_nasil"], ["zarfı yanlışlıkla açtım sicil fişi", "sicil"],
  ["vlogda ne çekmem gerekiyor", "vlog"], ["staj sonucuma itiraz edeceğim", "degerlendirme"], ["iki stajı üst üste aynı şirkette yapsam", "iki_staj"], ["stajı iki farklı firmaya bölebilir miyim", "bolme"],
  ["firma beni almaktan vazgeçti", "vazgecme"], ["rapor aldım staj günüm eksik kalır mı", "devamsizlik"], ["zorunlu değil ama ekstra staj yapmak istesem", "gonullu"], ["bütün dersleri verdim bir tek staj duruyor", "mezun"],
  ["ön lisans stajım geçerli olur mu", "gecis"], ["staj komisyonunun maili ne", "iletisim"], ["şirket stajın zorunlu olduğunu gösteren belge istiyor", "zorunluluk"], ["arkadaşımın defterini kopyalasam", "usulsuzluk"],
  ["komisyon onaylı formu nereye yüklüyor", "onayli_form"], ["hesap açtırmak istiyorum", "hesap"],
  ["ders programı ne zaman açıklanır", "DISI"], ["yurt ücretleri ne kadar", "DISI"], ["final tarihleri belli mi", "DISI"], ["java ödevimi yapar mısın", "DISI"], ["yemek listesi", "DISI"], ["öğrenci belgesi nasıl alırım", "DISI"],
  ["yan dal yapmak istiyorum", "DISI"], ["en iyi film önerisi", "DISI"], ["nasılsın", "DISI"], ["kayıt dondurma nasıl yapılır", "DISI"],
  ["Staja sakallı gidebilir miyim?", "BILMIYOR|firma_ici"], ["Firma stajda gece vardiyası yazabilir mi?", "BILMIYOR|firma_ici"], ["Staj yerinde servis var mı?", "BILMIYOR|firma_ici"], ["Stajyerler sendikaya üye olabilir mi?", "BILMIYOR|firma_ici"],
];

/** Eski sınama seti. 24.12.2026'da bilgi tabanı bu sorulara da bakılarak genişletildi; artık ayar setidir. */
export const SINAMA_SORULARI: [string, string][] = [
  ["iki staj toplam kaç gün ediyor", "sure"], ["hazırlık okuyorum staj yapabilir miyim", "ne_zaman_yapilir"], ["yaz için formu hangi tarihler arasında göndereceğim", "basvuru_yaz"], ["bahar döneminde staj yapacaksam başvuru tarihi", "basvuru_donem"],
  ["15 gün önceden başvursam kabul edilir mi", "onceden"], ["sadece pazartesi salı boşum staj yapabilir miyim", "donem_ici"], ["vize haftası stajdan izin mi alacağım", "sinav"], ["yılbaşı tatili staj süresinden düşüyor mu", "tatil"],
  ["altı gün çalışıyoruz firmada cumartesi dahil", "cumartesi"], ["çarşambadan başlasam staja", "pazartesi"], ["e-ticaret şirketinde staj uygun mu", "staj_yeri"], ["makine mühendisi imzalasa sorumlu olarak sayılır mı", "muhendis|imza"],
  ["hiçbir yerden dönüş alamadım staj yeri yok", "yer_bulma"], ["ek1a formunu kim kullanıyor", "formlar"], ["banka dekontunu nereye atacağım", "ucretli"], ["firma bana en az ne vermeli", "ucret_miktari"],
  ["imzayı tarayıp yapıştırsam", "imza"], ["adım adım staj başvurusu anlatır mısın", "basvuru_nasil"], ["fotoğraf yükledim hata verdi", "yukleme"], ["sistem imzamı görmüyor", "denetim_ret"],
  ["hocalar başvurumu hâlâ onaylamadı", "onay_suresi"], ["sigorta girişim görünmüyor yarın staj başlıyor", "sgk"], ["sgk primi benden kesilir mi", "sigorta_kim"], ["Kanada'da staj yapsam sigortam ne olur", "yurtdisi"],
  ["home office staj", "online"], ["obs onaylanmadan staja başlasam", "obs"], ["deftere resim koyabilir miyim", "defter"], ["yaz stajı dosyası en son ne zaman verilir", "teslim"],
  ["evrakları annem teslim edebilir mi", "teslim_nasil"], ["amirim sicil fişini doldurdu şimdi ne yapacağım", "sicil"], ["qr kodu defterin neresine", "vlog"], ["staj reddi gelirse ne yapacağım", "degerlendirme|denetim_ret"],
  ["ilk staj biter bitmez ikinciye başlasam", "iki_staj"], ["staj bitmeden firmadan ayrılmak istiyorum", "vazgecme"], ["bir hafta hasta yattım staj ne olacak", "devamsizlik"], ["mezun oluyorum tek eksiğim staj", "mezun"],
  ["yatay geçişle geldim staj muafiyeti", "gecis"], ["Hüseyin hocaya nasıl yazabilirim staj için", "iletisim"], ["staj zorunlu diye yazı lazım firmaya", "zorunluluk"], ["hiç gitmeden kaşe alsam", "usulsuzluk"],
  ["onaylı form hazır mı nereden bakarım", "onayli_form"], ["şifre sıfırlama", "hesap"],
  ["ders kaydımı yapamıyorum", "DISI"], ["burs sonuçları", "DISI"], ["bütünleme ne zaman", "DISI"], ["maç kaç kaç", "DISI"], ["bana şiir yaz", "DISI"], ["harç ödemesi nasıl yapılır", "DISI"], ["merhaba", "DISI"], ["not ortalamam kaç", "DISI"],
  ["Stajda cep telefonu kullanmak yasak mı?", "BILMIYOR|firma_ici"], ["Staj yerinde namaz kılabilir miyim?", "BILMIYOR|firma_ici"], ["Firma stajda gizlilik sözleşmesi imzalatabilir mi?", "BILMIYOR|firma_ici"], ["Staja köpeğimi götürebilir miyim?", "BILMIYOR|firma_ici"],
];

/** Genişletmeden önce yazıldı; ilk ölçümde 60 sorunun 44'ü doğruydu (eski sürümde 29). Sonra hatalarına bakılıp ayar yapıldığı için artık ayar setidir. */
export const UCUNCU_SINAMA: [string, string][] = [
  ["okuldan mezun olabilmek için kaç staj gerekiyor", "sure"], ["ikinci sınıfı bitirdim bu yaz staja çıkabilir miyim", "ne_zaman_yapilir"], ["yaz stajı için başvuru dönemi kapandı mı", "basvuru_yaz"], ["dönem içinde yapacağım stajın başvurusunu ayın kaçına kadar veriyoruz", "basvuru_donem"],
  ["haftaya staja başlıyorum daha başvurmadım", "onceden"], ["dersim salı ve çarşamba var diğer günler çalışsam", "donem_ici"], ["staj tarihlerim finallerle aynı zamana geliyor", "sinav"], ["23 nisan staj günü olarak yazılır mı", "tatil"],
  ["cumartesileri de gidiyorum onu nasıl belirteceğim", "cumartesi"], ["stajın pazartesi başlaması zorunlu mu", "pazartesi"], ["savunma sanayi firmasında staj yapmak istiyorum uygun mu", "staj_yeri"], ["başımızda mühendis yok sadece tekniker var", "muhendis"],
  ["kimse beni staja almıyor okul yardımcı olur mu", "yer_bulma"], ["başvururken hangi kağıtları hazırlamam lazım", "formlar"], ["ücretimin bir bölümünü devlet ödeyecekmiş ne yapılacak", "ucretli"], ["stajyer maaşının alt sınırı nedir", "ucret_miktari"],
  ["patron formu kaşelemeyi unutmuş", "imza"], ["başvuruya nereden başlıyorum", "basvuru_nasil"], ["taradığım dosya 15 mb sistem almıyor", "yukleme"], ["başvurum düzeltmeye düştü neden", "denetim_ret"],
  ["başvurum ne zamana sonuçlanır", "onay_suresi"], ["sigortamın başladığını nereden göreceğim", "sgk"], ["staj sigortasının parası kimden çıkıyor", "sigorta_kim"], ["Fransa'da bir firmadan kabul aldım", "yurtdisi"],
  ["firma haftanın iki günü evden çalıştırıyor", "online"], ["obs de staj kısmına ne yazacağım", "obs"], ["defterin her gününe imza attırmam gerekiyor mu", "defter"], ["güz döneminde defteri hangi tarihe kadar getirmeliyiz", "teslim"],
  ["sicil zarfını kuryeyle yollayabilir miyim", "teslim_nasil|sicil"], ["firmanın bana verdiği notu öğrenebilir miyim", "sicil"], ["çektiğim video 6 dakika oldu yeter mi", "vlog"], ["stajımın 5 günü sayılmadı ne olacak", "degerlendirme"],
  ["yazın 40 iş günü çalışıp ikisini de bitirsem", "iki_staj"], ["yarısını bir şirkette yarısını başka şirkette tamamlasam", "bolme"], ["başka bir yerden kabul geldi staj yerimi değiştireceğim", "vazgecme"], ["cenazem var iki gün gidemeyeceğim staja", "devamsizlik"],
  ["zorunlu stajlarım bitti yine de yapabilir miyim", "gonullu"], ["tüm derslerimi geçtim yalnız stajım eksik kaldı", "mezun"], ["başka üniversiteden geldim orada yaptığım staj geçer mi", "gecis"], ["komisyon hocalarının mail adresleri", "iletisim"],
  ["insan kaynakları stajın zorunlu olduğuna dair kağıt istedi", "zorunluluk"], ["tanıdığın şirketinden kaşe alıp gitmesem", "usulsuzluk"], ["komisyonun imzaladığı belge gelmedi nereden göreceğim", "onayli_form"], ["üye olurken doğrulama maili gelmiyor", "hesap"],
  ["yemek kartı veriyorlar mı stajyerlere", "firma_ici|BILMIYOR"], ["işe gidiş geliş yol ücretini kim ödüyor", "firma_ici|BILMIYOR"], ["stajda takım elbise mi giymeliyim", "firma_ici|BILMIYOR"], ["mesai saatleri kaçta başlıyor stajda", "firma_ici|BILMIYOR"],
  ["ders notlarını nereden bulurum", "DISI"], ["kyk bursu ne zaman yatar", "DISI"], ["bugün günlerden ne", "DISI"], ["bana bir hikaye yaz", "DISI"], ["yemekhane kaçta açılıyor", "DISI"], ["mazeret sınavı ne zaman", "DISI"],
  ["yaz okulu ücretleri ne kadar", "DISI"], ["en yakın hastane nerede", "DISI"],
  ["stajda sigara molası var mı", "firma_ici|BILMIYOR"], ["stajyerken kredi çekebilir miyim", "BILMIYOR|firma_ici"], ["staj yaparken ehliyet almam gerekir mi", "BILMIYOR|firma_ici"], ["firma beni işe almak zorunda mı stajdan sonra", "BILMIYOR|firma_ici"],
];

/** Bütün ayarlar bittikten sonra bir kez ölçüldü; sonucuna bakılarak hiçbir şey değiştirilmedi. */
export const KOR_SINAMA: [string, string][] = [
  ["bir staj kaç günden oluşuyor", "sure"], ["dördüncü sınıfa geçtim hâlâ ilk stajımı yapmadım", "ne_zaman_yapilir"], ["yazlık staj formunun son günü ne", "basvuru_yaz"], ["nisanda staja başlayacağım başvuruyu hangi gün yapmalıyım", "basvuru_donem|onceden"],
  ["staja 4 gün kaldı evrakım daha hazır değil", "onceden"], ["perşembe cuma boşum bu günlerde gitsem yeterli mi", "donem_ici"], ["vizelerin olduğu hafta firmaya gitmesem", "sinav|devamsizlik"], ["19 mayısı staj günü diye deftere yazayım mı", "tatil"],
  ["cumartesi yarım gün çalışıyorlar bunu sayabilir miyim", "cumartesi"], ["ayın 3'ü çarşamba o gün başlayabiliyor muyum", "pazartesi"], ["cep telefonu tamircisinde staj olur mu", "staj_yeri"], ["firmadaki tek mühendis inşaat mühendisi", "muhendis"],
  ["on yere yazdım hiçbiri almadı", "yer_bulma"], ["ek 3 ü ben mi dolduracağım", "formlar"], ["maaşımın ödendiğine dair belge isteniyor mu", "ucretli"], ["asgari ücret kadar mı ödüyorlar stajyere", "ucret_miktari"],
  ["müdür yerine sekreter imzalasa geçerli mi", "imza"], ["staj için sisteme girdim şimdi ne yapıyorum", "basvuru_nasil"], ["heic uzantılı fotoğraf atabiliyor muyum", "yukleme"], ["formda eksik yok ama geri gönderdiniz", "denetim_ret"],
  ["üç gündür bekliyorum onaylayan yok", "onay_suresi"], ["işe giriş bildirgem çıkmış mı nasıl bakarım", "sgk"], ["sigorta için cebimden para çıkacak mı", "sigorta_kim"], ["Polonya'daki stajım burada geçerli olur mu", "yurtdisi"],
  ["şirketin ofisi yok herkes evinden çalışıyor", "online"], ["obs de stajım neden gözükmüyor", "obs"], ["günlük kısmına kod parçaları yazabilir miyim", "defter"], ["yazın yaptığım stajın defterini kasımda versem", "teslim"],
  ["Balıkesir dışında yaşıyorum dosyayı nasıl ulaştırayım", "teslim_nasil"], ["şirket fişi zarfsız verdi", "sicil"], ["videoda patronla konuşsam olur mu", "vlog"], ["komisyon stajımı saymadı ne yapabilirim", "degerlendirme"],
  ["temmuzda birini ağustosta diğerini yapsam", "iki_staj"], ["on gün şimdi on gün sonra yapabilir miyim", "bolme"], ["başlangıç tarihimi iki hafta sonraya almak istiyorum", "vazgecme"], ["ateşim çıktı bugün işe gidemedim", "devamsizlik"],
  ["üçüncü kez staja gitmek istesem okul onaylar mı", "gonullu"], ["tüm krediler tamam bir staj kaldı", "mezun"], ["iki yıllıkta 30 gün staj yapmıştım", "gecis"], ["staj hocasının odası nerede", "iletisim"],
  ["şirket okuldan resmî yazı bekliyor", "zorunluluk"], ["dayımın dükkanında yapmış gibi göstersem", "usulsuzluk"], ["okulun kaşelediği form lazım nereden indireceğim", "onayli_form"], ["parolam çalışmıyor", "hesap"],
  ["şirketin servisi bizim oradan geçiyor mu", "firma_ici|BILMIYOR"], ["öğle yemeği şirketten mi", "firma_ici|BILMIYOR"], ["spor ayakkabıyla gidilir mi staja", "firma_ici|BILMIYOR"], ["akşam altıda çıkabilir miyim stajdan", "firma_ici|BILMIYOR"],
  ["seçmeli dersler hangileri", "DISI"], ["burs için nereye başvurulur", "DISI"], ["saat kaç", "DISI"], ["bana bir şarkı öner", "DISI"], ["yemekte ne var bugün", "DISI"], ["tek ders sınavı ne zaman", "DISI"],
  ["harcımı nereden yatırırım", "DISI"], ["kampüse nasıl gidilir", "DISI"],
  ["stajda evlenirsem izin var mı", "devamsizlik|BILMIYOR"], ["staj bitince referans mektubu verirler mi", "BILMIYOR|firma_ici"], ["stajyere kartvizit basılır mı", "BILMIYOR|firma_ici"], ["stajda çektiğim fotoğrafları paylaşabilir miyim", "BILMIYOR|firma_ici"],
];
