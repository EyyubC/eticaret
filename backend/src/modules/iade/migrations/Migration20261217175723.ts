import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217175723 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "iade_talebi" ("id" text not null, "no" serial, "siparis_id" text not null, "siparis_no" integer not null, "musteri_id" text null, "eposta" text not null, "ad" text null, "tur" text check ("tur" in ('iade', 'degisim')) not null, "durum" text check ("durum" in ('bekliyor', 'onaylandi', 'ulasti', 'tamamlandi', 'reddedildi')) not null default 'bekliyor', "kalemler" jsonb not null, "sebep" text check ("sebep" in ('kucuk', 'buyuk', 'begenmedim', 'kusurlu', 'yanlis', 'diger')) not null, "aciklama" text null, "musteri_fotograflari" jsonb null, "magaza_fotograflari" jsonb null, "urun_durumu" text check ("urun_durumu" in ('sorunsuz', 'kullanilmis')) null, "iade_tutari" numeric null, "kismi_sebep" text null, "odeme_iadesi" jsonb null, "red_asamasi" text check ("red_asamasi" in ('talep', 'urun')) null, "red_sebebi" text null, "takip_no" text null, "onay_tarihi" timestamptz null, "ulasti_tarihi" timestamptz null, "sonuc_tarihi" timestamptz null, "raw_iade_tutari" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "iade_talebi_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_iade_talebi_deleted_at" ON "iade_talebi" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_iade_talebi_durum" ON "iade_talebi" ("durum") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_iade_talebi_musteri_id" ON "iade_talebi" ("musteri_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "iade_talebi" cascade;`);
  }

}
