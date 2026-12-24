-- CreateTable
CREATE TABLE "giris_kodu" (
    "id" UUID NOT NULL,
    "kullaniciId" UUID,
    "eposta" TEXT NOT NULL,
    "uyelik" BOOLEAN NOT NULL,
    "ozet" TEXT NOT NULL,
    "deneme" INTEGER NOT NULL DEFAULT 0,
    "bitis" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "giris_kodu_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "giris_kodu_bitis_idx" ON "giris_kodu"("bitis");

-- AddForeignKey
ALTER TABLE "giris_kodu" ADD CONSTRAINT "giris_kodu_kullaniciId_fkey" FOREIGN KEY ("kullaniciId") REFERENCES "kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;
