CREATE EXTENSION IF NOT EXISTS vector;

-- AlterEnum
ALTER TYPE "SoruDurumu" ADD VALUE 'YANITSIZ';

-- DropTable
DROP TABLE "yonerge_parcasi";

-- CreateTable
CREATE TABLE "bilgi_parcasi" (
    "anahtar" TEXT NOT NULL,
    "baslik" TEXT NOT NULL,
    "sorular" TEXT[],
    "metin" TEXT NOT NULL,
    "kaynak" TEXT NOT NULL,
    "baglantiAd" TEXT,
    "baglantiYol" TEXT,
    "ozet" TEXT NOT NULL,

    CONSTRAINT "bilgi_parcasi_pkey" PRIMARY KEY ("anahtar")
);

-- CreateTable
CREATE TABLE "bilgi_vektoru" (
    "id" SERIAL NOT NULL,
    "anahtar" TEXT NOT NULL,
    "gomme" vector NOT NULL,

    CONSTRAINT "bilgi_vektoru_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bilgi_vektoru_anahtar_idx" ON "bilgi_vektoru"("anahtar");

-- AddForeignKey
ALTER TABLE "bilgi_vektoru" ADD CONSTRAINT "bilgi_vektoru_anahtar_fkey" FOREIGN KEY ("anahtar") REFERENCES "bilgi_parcasi"("anahtar") ON DELETE CASCADE ON UPDATE CASCADE;
