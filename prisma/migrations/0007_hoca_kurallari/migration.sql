-- AlterEnum
ALTER TYPE "KuralGrubu" ADD VALUE 'YETKILI';
ALTER TYPE "KuralGrubu" ADD VALUE 'EK';

-- AlterTable
ALTER TABLE "ogrenci" ADD COLUMN     "uyruk" TEXT;

-- Denetim kuralları hocanın listesindeki madde numaralarına geçer; o listede olmayanlar 101'den başlar.
-- Eski denetim sonuçları kurallarıyla birlikte taşınır (yabancı anahtar ON UPDATE CASCADE).
-- Kuralların adını ve açıklamasını, göçten sonra çalışan prisma/seed.ts yeniler; yöneticinin kapattığı kural kapalı kalır.

-- "Yapıştırma şüphesi" ayrı bir kural olmaktan çıktı, madde 19'un parçası oldu: eski uyarısı oraya eklenir.
UPDATE "kural_sonucu" k SET "durum" = 'UYARI', "mesaj" = y."mesaj"
FROM "kural_sonucu" y JOIN "denetim_kurali" yk ON yk."no" = y."kuralNo" AND yk."kod" = 'yapistirma', "denetim_kurali" kk
WHERE kk."no" = k."kuralNo" AND kk."kod" = 'firma_kase' AND y."denetimId" = k."denetimId" AND y."durum" = 'UYARI' AND k."durum" = 'GECTI';
DELETE FROM "kural_sonucu" WHERE "kuralNo" IN (SELECT "no" FROM "denetim_kurali" WHERE "kod" = 'yapistirma');
DELETE FROM "denetim_kurali" WHERE "kod" = 'yapistirma';

UPDATE "denetim_kurali" SET "no" = "no" + 1000;
UPDATE "denetim_kurali" d SET "no" = y.no, "kod" = y.yeni
FROM (VALUES
  ('form_turu', 0, 'belge_turu'), ('ogrenci_no', 1, 'ogrenci_no'), ('ad_soyad', 2, 'ad_soyad'), ('tc', 3, 'tc'), ('iletisim', 4, 'iletisim'),
  ('bos_alan', 5, 'firma_adi'), ('firma_iletisim', 7, 'firma_telefon'), ('sorumlu_muhendis', 10, 'muhendis'), ('isgunu', 12, 'staj_tarihleri'),
  ('ucret_yurtdisi', 14, 'ucret'), ('yetkili', 15, 'yetkili_ad'), ('firma_kase', 19, 'firma_kase'), ('firma_imza', 20, 'firma_imza'),
  ('onceden_basvuru', 21, 'onay_tarihi'), ('ogrenci_imza', 22, 'ogrenci_imza'), ('sablon', 25, 'form_basligi'), ('takvim', 26, 'tarih_uygunlugu'),
  ('dogum_tarihi', 101, 'dogum_tarihi'), ('okunaklilik', 102, 'okunaklilik'), ('firma_bilgisi', 103, 'firma_alani'),
  ('basvuru_donemi', 104, 'basvuru_donemi'), ('baslangic_gunu', 105, 'baslangic_gunu'), ('onceki_staj', 106, 'onceki_staj')
) AS y(eski, no, yeni)
WHERE d."kod" = y.eski;

-- Örnek öğrencilerin uydurma numaraları madde 1'in düzenine çevrilir. Gerçek kayıtlara dokunmaz.
UPDATE "ogrenci" o SET "ogrenciNo" = '2023137099' || right(o."ogrenciNo", 2)
FROM "kullanici" k
WHERE k."id" = o."kullaniciId" AND k."eposta" LIKE '%@ornek.test' AND o."ogrenciNo" ~ '^2099130[0-9]{2}$';
