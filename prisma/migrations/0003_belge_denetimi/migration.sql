-- AlterTable
ALTER TABLE "belge_denetimi" DROP COLUMN "model",
DROP COLUMN "okunanSifreli",
ADD COLUMN     "deneme" INTEGER NOT NULL DEFAULT 0;

-- Kural listesini çalışan denetimle eşle
UPDATE "denetim_kurali" SET "yontem" = 'OCR' WHERE "kod" IN ('bos_alan', 'tc', 'isgunu');
UPDATE "denetim_kurali" SET "yontem" = 'GORUNTU' WHERE "kod" = 'yapistirma';
UPDATE "denetim_kurali" SET "yontem" = 'KOD' WHERE "kod" IN ('sorumlu_muhendis', 'yetkili');
UPDATE "denetim_kurali" SET "aciklama" = 'Tatiller çıkarıldığında gün sayısı eksik değil; belgedeki tarihler başvuruyla aynı.' WHERE "kod" = 'isgunu';
UPDATE "denetim_kurali" SET "aciklama" = 'Öğrencinin imza yeri dolu ve yanında tarih var.' WHERE "kod" = 'ogrenci_imza';
