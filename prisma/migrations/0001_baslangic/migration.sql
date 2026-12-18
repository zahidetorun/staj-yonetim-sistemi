-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('OGRENCI', 'KOMISYON', 'DANISMAN', 'BURO', 'YONETICI');

-- CreateEnum
CREATE TYPE "StajDonemi" AS ENUM ('YAZ', 'DONEM_ICI');

-- CreateEnum
CREATE TYPE "StajTuru" AS ENUM ('STAJ_I', 'STAJ_II');

-- CreateEnum
CREATE TYPE "BasvuruDurumu" AS ENUM ('TASLAK', 'DENETIMDE', 'DUZELTME_GEREKLI', 'KOMISYONDA', 'ONAYLANDI', 'BUROYA_ILETILDI', 'SGK_TAMAM', 'STAJDA', 'TESLIM_BEKLENIYOR', 'DEGERLENDIRMEDE', 'KABUL', 'RED', 'IPTAL');

-- CreateEnum
CREATE TYPE "BelgeTuru" AS ENUM ('EK1', 'EK1A', 'EK2', 'EK3', 'ONAYLI_KABUL', 'STAJ_DEFTERI', 'SICIL_FISI', 'DEKONT', 'DIGER');

-- CreateEnum
CREATE TYPE "KuralGrubu" AS ENUM ('OGRENCI', 'BELGE', 'FIRMA', 'TARIH', 'ONAY');

-- CreateEnum
CREATE TYPE "KuralYontemi" AS ENUM ('KOD', 'OCR', 'GORUNTU', 'YAPAY_ZEKA');

-- CreateEnum
CREATE TYPE "DenetimDurumu" AS ENUM ('BEKLIYOR', 'CALISIYOR', 'TAMAMLANDI', 'HATA');

-- CreateEnum
CREATE TYPE "KuralDurumu" AS ENUM ('GECTI', 'KALDI', 'UYARI', 'ATLANDI');

-- CreateEnum
CREATE TYPE "AyarTuru" AS ENUM ('SAYI', 'TARIH', 'AY_GUN', 'EVET_HAYIR', 'EPOSTA');

-- CreateEnum
CREATE TYPE "TakvimTuru" AS ENUM ('RESMI_TATIL', 'YARIM_GUN', 'SINAV', 'DERS_DONEMI', 'YAZ_OKULU');

-- CreateEnum
CREATE TYPE "BildirimKanali" AS ENUM ('UYGULAMA', 'EPOSTA', 'TELEGRAM');

-- CreateEnum
CREATE TYPE "SoruDurumu" AS ENUM ('YANITLANDI', 'KAPSAM_DISI', 'HOCA_BEKLIYOR', 'HOCA_YANITLADI');

-- CreateTable
CREATE TABLE "kullanici" (
    "id" UUID NOT NULL,
    "eposta" TEXT NOT NULL,
    "sifreHash" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "soyad" TEXT NOT NULL,
    "telefon" TEXT,
    "rol" "Rol" NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "sifreDegistirmeli" BOOLEAN NOT NULL DEFAULT true,
    "oturumSurumu" INTEGER NOT NULL DEFAULT 0,
    "telegramSohbetId" TEXT,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "guncellendi" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kullanici_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ogrenci" (
    "kullaniciId" UUID NOT NULL,
    "ogrenciNo" TEXT NOT NULL,
    "tcSifreli" TEXT NOT NULL,
    "tcOzet" TEXT NOT NULL,
    "dogumTarihi" DATE,
    "danismanId" UUID,

    CONSTRAINT "ogrenci_pkey" PRIMARY KEY ("kullaniciId")
);

-- CreateTable
CREATE TABLE "giris_denemesi" (
    "id" BIGSERIAL NOT NULL,
    "eposta" TEXT NOT NULL,
    "ip" TEXT NOT NULL,
    "basarili" BOOLEAN NOT NULL,
    "zaman" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "giris_denemesi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "erisim_kaydi" (
    "id" BIGSERIAL NOT NULL,
    "kullaniciId" UUID,
    "islem" TEXT NOT NULL,
    "hedef" TEXT,
    "ayrinti" TEXT,
    "ip" TEXT,
    "zaman" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "erisim_kaydi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "firma" (
    "id" UUID NOT NULL,
    "ad" TEXT NOT NULL,
    "faaliyetAlani" TEXT,
    "telefon" TEXT,
    "faks" TEXT,
    "eposta" TEXT,
    "adres" TEXT,
    "calisanSayisi" INTEGER,
    "muhendisSayisi" INTEGER,
    "muhendisAlani" TEXT,
    "kamuKurumu" BOOLEAN NOT NULL DEFAULT false,
    "vergiNo" TEXT,
    "vergiDairesi" TEXT,
    "sgkNo" TEXT,
    "bankaAdi" TEXT,
    "ibanSifreli" TEXT,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "firma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staj_basvurusu" (
    "id" UUID NOT NULL,
    "ogrenciId" UUID NOT NULL,
    "firmaId" UUID,
    "donem" "StajDonemi" NOT NULL,
    "tur" "StajTuru" NOT NULL,
    "durum" "BasvuruDurumu" NOT NULL DEFAULT 'TASLAK',
    "baslangic" DATE,
    "bitis" DATE,
    "gunSayisi" INTEGER,
    "cumartesiDahil" BOOLEAN NOT NULL DEFAULT false,
    "haftaGunleri" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "yurtdisi" BOOLEAN NOT NULL DEFAULT false,
    "ucretli" BOOLEAN NOT NULL DEFAULT false,
    "ucretTutari" DECIMAL(10,2),
    "yetkiliAdSoyad" TEXT,
    "yetkiliUnvan" TEXT,
    "yetkiliEposta" TEXT,
    "yetkiliTelefon" TEXT,
    "vlogAdresi" TEXT,
    "komisyonNotu" TEXT,
    "kabulEdilenGun" INTEGER,
    "gonderildi" TIMESTAMP(3),
    "topluGonderimId" UUID,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "guncellendi" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staj_basvurusu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "durum_gecmisi" (
    "id" BIGSERIAL NOT NULL,
    "basvuruId" UUID NOT NULL,
    "onceki" "BasvuruDurumu",
    "yeni" "BasvuruDurumu" NOT NULL,
    "aciklama" TEXT,
    "yapanId" UUID,
    "zaman" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "durum_gecmisi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "toplu_gonderim" (
    "id" UUID NOT NULL,
    "gonderenId" UUID NOT NULL,
    "aliciEposta" TEXT NOT NULL,
    "ogrenciSayisi" INTEGER NOT NULL,
    "gonderildi" TIMESTAMP(3),
    "hata" TEXT,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "toplu_gonderim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "belge" (
    "id" UUID NOT NULL,
    "basvuruId" UUID NOT NULL,
    "tur" "BelgeTuru" NOT NULL,
    "surum" INTEGER NOT NULL DEFAULT 1,
    "dosyaAdi" TEXT NOT NULL,
    "mimeTuru" TEXT NOT NULL,
    "boyut" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "depoAnahtari" TEXT NOT NULL,
    "yukleyenId" UUID NOT NULL,
    "yuklendi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "belge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "denetim_kurali" (
    "no" INTEGER NOT NULL,
    "kod" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "aciklama" TEXT NOT NULL,
    "grup" "KuralGrubu" NOT NULL,
    "yontem" "KuralYontemi" NOT NULL,
    "engelleyici" BOOLEAN NOT NULL DEFAULT true,
    "aktif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "denetim_kurali_pkey" PRIMARY KEY ("no")
);

-- CreateTable
CREATE TABLE "belge_denetimi" (
    "id" UUID NOT NULL,
    "basvuruId" UUID NOT NULL,
    "belgeId" UUID,
    "durum" "DenetimDurumu" NOT NULL DEFAULT 'BEKLIYOR',
    "okunanSifreli" TEXT,
    "model" TEXT,
    "hata" TEXT,
    "basladi" TIMESTAMP(3),
    "bitti" TIMESTAMP(3),
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "belge_denetimi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kural_sonucu" (
    "denetimId" UUID NOT NULL,
    "kuralNo" INTEGER NOT NULL,
    "durum" "KuralDurumu" NOT NULL,
    "mesaj" TEXT,
    "guven" DOUBLE PRECISION,

    CONSTRAINT "kural_sonucu_pkey" PRIMARY KEY ("denetimId","kuralNo")
);

-- CreateTable
CREATE TABLE "defter_ozeti" (
    "basvuruId" UUID NOT NULL,
    "ozetSifreli" TEXT NOT NULL,
    "kalitePuani" INTEGER,
    "puanGerekcesi" TEXT,
    "sayfaSayisi" INTEGER,
    "imzaliSayfa" INTEGER,
    "model" TEXT,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "defter_ozeti_pkey" PRIMARY KEY ("basvuruId")
);

-- CreateTable
CREATE TABLE "sicil_fisi" (
    "basvuruId" UUID NOT NULL,
    "teslimAlindi" DATE NOT NULL,
    "depoAnahtari" TEXT,
    "devam" INTEGER,
    "sorumluluk" INTEGER,
    "isiVaktindeYapma" INTEGER,
    "grupCalismasi" INTEGER,
    "kendiniGelistirme" INTEGER,
    "arsivleyenId" UUID NOT NULL,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sicil_fisi_pkey" PRIMARY KEY ("basvuruId")
);

-- CreateTable
CREATE TABLE "ayar" (
    "anahtar" TEXT NOT NULL,
    "deger" TEXT NOT NULL,
    "tur" "AyarTuru" NOT NULL,
    "grup" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "aciklama" TEXT,
    "kaynak" TEXT,
    "sira" INTEGER NOT NULL DEFAULT 0,
    "guncellendi" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ayar_pkey" PRIMARY KEY ("anahtar")
);

-- CreateTable
CREATE TABLE "takvim_olayi" (
    "id" SERIAL NOT NULL,
    "ad" TEXT NOT NULL,
    "tur" "TakvimTuru" NOT NULL,
    "baslangic" DATE NOT NULL,
    "bitis" DATE NOT NULL,

    CONSTRAINT "takvim_olayi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "belge_sablonu" (
    "kod" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "aciklama" TEXT NOT NULL,
    "dokumanNo" TEXT,
    "revizyonNo" TEXT,
    "dosyaYolu" TEXT NOT NULL,
    "bicim" TEXT NOT NULL,
    "sira" INTEGER NOT NULL DEFAULT 0,
    "aktif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "belge_sablonu_pkey" PRIMARY KEY ("kod")
);

-- CreateTable
CREATE TABLE "istem_sablonu" (
    "kod" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "metin" TEXT NOT NULL,
    "surum" INTEGER NOT NULL DEFAULT 1,
    "guncellendi" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "istem_sablonu_pkey" PRIMARY KEY ("kod")
);

-- CreateTable
CREATE TABLE "bildirim" (
    "id" BIGSERIAL NOT NULL,
    "kullaniciId" UUID NOT NULL,
    "kanal" "BildirimKanali" NOT NULL,
    "baslik" TEXT NOT NULL,
    "metin" TEXT NOT NULL,
    "baglanti" TEXT,
    "okundu" TIMESTAMP(3),
    "gonderildi" TIMESTAMP(3),
    "hata" TEXT,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bildirim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sss_kaydi" (
    "id" SERIAL NOT NULL,
    "soru" TEXT NOT NULL,
    "yanit" TEXT NOT NULL,
    "yayinda" BOOLEAN NOT NULL DEFAULT true,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "guncellendi" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sss_kaydi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_sorusu" (
    "id" BIGSERIAL NOT NULL,
    "soranId" UUID,
    "soru" TEXT NOT NULL,
    "yanit" TEXT,
    "durum" "SoruDurumu" NOT NULL,
    "yanitlayanId" UUID,
    "sssId" INTEGER,
    "olusturuldu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_sorusu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "yonerge_parcasi" (
    "id" SERIAL NOT NULL,
    "kaynak" TEXT NOT NULL,
    "baslik" TEXT,
    "metin" TEXT NOT NULL,
    "sira" INTEGER NOT NULL,

    CONSTRAINT "yonerge_parcasi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kullanici_eposta_key" ON "kullanici"("eposta");

-- CreateIndex
CREATE INDEX "kullanici_rol_aktif_idx" ON "kullanici"("rol", "aktif");

-- CreateIndex
CREATE UNIQUE INDEX "ogrenci_ogrenciNo_key" ON "ogrenci"("ogrenciNo");

-- CreateIndex
CREATE UNIQUE INDEX "ogrenci_tcOzet_key" ON "ogrenci"("tcOzet");

-- CreateIndex
CREATE INDEX "ogrenci_danismanId_idx" ON "ogrenci"("danismanId");

-- CreateIndex
CREATE INDEX "giris_denemesi_eposta_zaman_idx" ON "giris_denemesi"("eposta", "zaman");

-- CreateIndex
CREATE INDEX "giris_denemesi_ip_zaman_idx" ON "giris_denemesi"("ip", "zaman");

-- CreateIndex
CREATE INDEX "erisim_kaydi_zaman_idx" ON "erisim_kaydi"("zaman");

-- CreateIndex
CREATE INDEX "erisim_kaydi_kullaniciId_zaman_idx" ON "erisim_kaydi"("kullaniciId", "zaman");

-- CreateIndex
CREATE INDEX "firma_ad_idx" ON "firma"("ad");

-- CreateIndex
CREATE INDEX "staj_basvurusu_durum_gonderildi_idx" ON "staj_basvurusu"("durum", "gonderildi");

-- CreateIndex
CREATE INDEX "staj_basvurusu_ogrenciId_idx" ON "staj_basvurusu"("ogrenciId");

-- CreateIndex
CREATE INDEX "durum_gecmisi_basvuruId_zaman_idx" ON "durum_gecmisi"("basvuruId", "zaman");

-- CreateIndex
CREATE UNIQUE INDEX "belge_depoAnahtari_key" ON "belge"("depoAnahtari");

-- CreateIndex
CREATE UNIQUE INDEX "belge_basvuruId_tur_surum_key" ON "belge"("basvuruId", "tur", "surum");

-- CreateIndex
CREATE UNIQUE INDEX "denetim_kurali_kod_key" ON "denetim_kurali"("kod");

-- CreateIndex
CREATE INDEX "belge_denetimi_durum_olusturuldu_idx" ON "belge_denetimi"("durum", "olusturuldu");

-- CreateIndex
CREATE INDEX "belge_denetimi_basvuruId_idx" ON "belge_denetimi"("basvuruId");

-- CreateIndex
CREATE UNIQUE INDEX "sicil_fisi_depoAnahtari_key" ON "sicil_fisi"("depoAnahtari");

-- CreateIndex
CREATE INDEX "takvim_olayi_baslangic_bitis_idx" ON "takvim_olayi"("baslangic", "bitis");

-- CreateIndex
CREATE UNIQUE INDEX "takvim_olayi_ad_baslangic_key" ON "takvim_olayi"("ad", "baslangic");

-- CreateIndex
CREATE INDEX "bildirim_kullaniciId_okundu_idx" ON "bildirim"("kullaniciId", "okundu");

-- CreateIndex
CREATE INDEX "chat_sorusu_durum_olusturuldu_idx" ON "chat_sorusu"("durum", "olusturuldu");

-- CreateIndex
CREATE UNIQUE INDEX "yonerge_parcasi_kaynak_sira_key" ON "yonerge_parcasi"("kaynak", "sira");

-- AddForeignKey
ALTER TABLE "ogrenci" ADD CONSTRAINT "ogrenci_kullaniciId_fkey" FOREIGN KEY ("kullaniciId") REFERENCES "kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ogrenci" ADD CONSTRAINT "ogrenci_danismanId_fkey" FOREIGN KEY ("danismanId") REFERENCES "kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "erisim_kaydi" ADD CONSTRAINT "erisim_kaydi_kullaniciId_fkey" FOREIGN KEY ("kullaniciId") REFERENCES "kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staj_basvurusu" ADD CONSTRAINT "staj_basvurusu_ogrenciId_fkey" FOREIGN KEY ("ogrenciId") REFERENCES "ogrenci"("kullaniciId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staj_basvurusu" ADD CONSTRAINT "staj_basvurusu_firmaId_fkey" FOREIGN KEY ("firmaId") REFERENCES "firma"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staj_basvurusu" ADD CONSTRAINT "staj_basvurusu_topluGonderimId_fkey" FOREIGN KEY ("topluGonderimId") REFERENCES "toplu_gonderim"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "durum_gecmisi" ADD CONSTRAINT "durum_gecmisi_basvuruId_fkey" FOREIGN KEY ("basvuruId") REFERENCES "staj_basvurusu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "durum_gecmisi" ADD CONSTRAINT "durum_gecmisi_yapanId_fkey" FOREIGN KEY ("yapanId") REFERENCES "kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "toplu_gonderim" ADD CONSTRAINT "toplu_gonderim_gonderenId_fkey" FOREIGN KEY ("gonderenId") REFERENCES "kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "belge" ADD CONSTRAINT "belge_basvuruId_fkey" FOREIGN KEY ("basvuruId") REFERENCES "staj_basvurusu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "belge" ADD CONSTRAINT "belge_yukleyenId_fkey" FOREIGN KEY ("yukleyenId") REFERENCES "kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "belge_denetimi" ADD CONSTRAINT "belge_denetimi_basvuruId_fkey" FOREIGN KEY ("basvuruId") REFERENCES "staj_basvurusu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "belge_denetimi" ADD CONSTRAINT "belge_denetimi_belgeId_fkey" FOREIGN KEY ("belgeId") REFERENCES "belge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kural_sonucu" ADD CONSTRAINT "kural_sonucu_denetimId_fkey" FOREIGN KEY ("denetimId") REFERENCES "belge_denetimi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kural_sonucu" ADD CONSTRAINT "kural_sonucu_kuralNo_fkey" FOREIGN KEY ("kuralNo") REFERENCES "denetim_kurali"("no") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "defter_ozeti" ADD CONSTRAINT "defter_ozeti_basvuruId_fkey" FOREIGN KEY ("basvuruId") REFERENCES "staj_basvurusu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sicil_fisi" ADD CONSTRAINT "sicil_fisi_basvuruId_fkey" FOREIGN KEY ("basvuruId") REFERENCES "staj_basvurusu"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sicil_fisi" ADD CONSTRAINT "sicil_fisi_arsivleyenId_fkey" FOREIGN KEY ("arsivleyenId") REFERENCES "kullanici"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bildirim" ADD CONSTRAINT "bildirim_kullaniciId_fkey" FOREIGN KEY ("kullaniciId") REFERENCES "kullanici"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_sorusu" ADD CONSTRAINT "chat_sorusu_soranId_fkey" FOREIGN KEY ("soranId") REFERENCES "kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_sorusu" ADD CONSTRAINT "chat_sorusu_yanitlayanId_fkey" FOREIGN KEY ("yanitlayanId") REFERENCES "kullanici"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_sorusu" ADD CONSTRAINT "chat_sorusu_sssId_fkey" FOREIGN KEY ("sssId") REFERENCES "sss_kaydi"("id") ON DELETE SET NULL ON UPDATE CASCADE;
