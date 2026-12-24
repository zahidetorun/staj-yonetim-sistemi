# Belge denetimi ve yapay zekâ

[README'ye dön](../README.md)

## Denetim nasıl çalışır

1. Öğrenci imzalı taramayı yükler. Görsel dil modeli açıksa imza, kaşe, onay tarihi ve form başlığı için ön kontrol yapar.
2. Başvuru gönderilince `denetim/` servisi (FastAPI, Tesseract, OpenCV) formu okur. İnternete çıkmaz, dosya saklamaz.
3. Belge 25 maddeye göre denetlenir. Maddeler ve numaraları staj komisyonunun "EK-1 Denetim Kuralları" belgesindendir (17.10.2026, sürüm 1). 101 ve sonrası ek kontrollerdir. Dönem içi formda (EK-1A) da aynı maddelere bakılır.
4. Kesin eksikte başvuru nedeniyle birlikte öğrenciye döner. Emin olunamayan durum komisyona uyarı olarak gider. Yapay zekâ kendi başına başvuru reddetmez.

Öğrenci denetimin yanıldığını düşünürse "Belgem doğru, komisyon incelesin" diyebilir. Servis çalışmıyorsa başvuru üç denemeden sonra denetimsiz komisyona geçer.
Maddeler yönetici panelindeki "Belge denetimi" sayfasından açılıp kapatılır.

## Belge denetiminin sınırları

Eşikler yalnızca **bilgisayarda üretilmiş** imza, kaşe ve taramalarla ayarlandı. Gerçek taramalarla ölçülmeden başarım oranı verilmemeli.
Ölçümü tekrarlamak için (LibreOffice gerekir):

```
npx tsx denetim/ornekler/formlar.ts ornek-formlar
cd ornek-formlar && soffice --headless --convert-to pdf *.docx && cd ..
python denetim/ornekler/tara.py ornek-formlar ornek-taramalar 120
python denetim/ornekler/olc.py ornek-taramalar
```

Defter teslimini denemek için uydurma bir defter üretmek (Docker gerekmez, Python paketleri gerekir):

```
soffice --headless --convert-to pdf public/belgeler/staj-defteri-sayfasi.docx
python denetim/ornekler/defter.py staj-defteri-sayfasi.pdf ornek-defter.pdf --imzasiz 5,12 --kopya 16 --vlog https://ornek.test/vlog
```

Servis imzanın **kime ait olduğunu** ya da ıslak olup olmadığını kanıtlayamaz; yalnızca yerinde imza ve kaşe olup olmadığına bakar.

## Dil modelinin kullanıldığı yerler

- **Form ön kontrolü:** öğrenci imzası, yetkili imzası ve kaşe için var, yok ya da emin değilim der. Tek başına başvuru reddetmez.
- **Soru cevap:** önce komisyonun onayladığı benzer soruya, sonra hazır yanıtlara bakılır. Yetmezse model yalnızca bölümün belgelerinden yanıtlar; yanıt "yapay zekâ" diye işaretlenir ve komisyona kontrole düşer.
- **Defter özeti ve firma alanı:** komisyona yardımcı bilgi; kişisel bilgiler metinden önce gizlenir.

Farklı cümlelerle sorulan soruları daha iyi bulmak için isteğe bağlı bir anlam modeli eklenebilir: `ollama pull bge-m3`, `.env` içine `GOMME_MODELI=bge-m3`.
Komut metinleri yönetici panelindeki "Belge denetimi" sayfasından değişir.

### Staj asistanında Gemini

`.env` içinde `GEMINI_ANAHTARI` varsa asistan Gemini'ye sorar; yoksa `LLM_ADRESI` modelini kullanır. Model `GEMINI_MODELI` ile değişir (varsayılan `gemini-3.5-flash-lite`).

- Google'a giden: öğrencinin sorusu, bölüm belgelerinden hazırlanmış bilgi maddelerinin tümü ve soruya en yakın komisyon yanıtları. Yalnızca hazır yanıt yetmediğinde gönderilir.
- Önce gizlenen: TC, telefon, e-posta, bağlantı ve giriş yapmış kişinin adı. Başka kişilerin adları ve giriş yapmamış birinin yazdığı ad gizlenemez.
- Gitmeyen: "Başvurum ne durumda?" yanıtı, defter özeti, firma alanı ve belge görüntüleri.
- Ücretsiz katmanda Google gönderilenleri ürünlerini geliştirmek için kullanır ve insanlar okuyabilir; koşullar kişisel bilgi gönderilmemesini ister. Ücretli katmanda ürün geliştirmede kullanılmaz ([koşullar](https://ai.google.dev/gemini-api/terms)).
- Gemini yanıt vermezse (kota, bağlantı, yanlış anahtar) asistan hazır yanıtlarla sürer; neden site günlüğüne yazılır.

## Defter okuma

Sistem teslim edilen defterde günlük sayfaları sayar; imzasız, tarihsiz ve birbirinin kopyası sayfaları bulur, vlog karekoduna bakar.

Dil modeli bağlı değilse özet defterin kendi cümlelerinden seçilir ve puan yalnızca defterin **biçimini** ölçer.
Model bağlıysa özeti ve içerik puanını o verir; metindeki adlar, numaralar ve adresler gönderilmeden önce gizlenir.
Gizleme bilinen adlara dayanır: mentör gibi başka kişilerin adları metinde kalabilir. Bu yüzden bulut yerine yerel model önerilir.
El yazısı defterler okunamaz; sistem bunu söyler, özet ve puan vermez.

## Staj asistanının başarısı

Ölçüm dil modeli olmadan, geliştirirken yazılmış sorularla yapıldı; gerçek öğrenci sorularıyla henüz yapılmadı.

| Soru seti (60 soru) | Önceki sürümde doğrudan doğru | Bu sürümde doğrudan doğru |
|---|---|---|
| Birinci yeni set, ilk bakışta | 29 (%48) | 44 (%73) |
| İkinci yeni set, ilk bakışta | 27 (%45) | 34 (%57), 5 yanlış, 21 bilemedi |

Birinci set ölçümden sonra geliştirmede kullanıldı. İkinci sete göre ayar yapılmadı; geçerli sonuç odur. Doğrudan yanıt oranı modelsiz durumda şartnamedeki %95 hedefinin altında.
Asistan bilemediği soruda yakın konuları önerir ya da soruyu komisyona iletir.

Kendi modelinle (Gemini ya da yerel model) ölçmek için:

```powershell
docker compose exec site npm run -s asistan:olc
```

Komut 60 soruyu bağlı modele sorar, yanlışları ve oranı yazar. Gemini ile yaklaşık 5 dakika sürer ve ücretsiz kotandan 60 isteğe kadar harcar. Bir yanıt, dayandığı bilgi maddesi beklenen maddeyse doğru sayılır.
Ölçüm soruları `src/lib/chatbot/olcum.ts` dosyasında.
