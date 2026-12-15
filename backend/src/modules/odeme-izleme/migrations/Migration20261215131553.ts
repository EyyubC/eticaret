import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215131553 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "izleme_kaydi" drop constraint if exists "izleme_kaydi_tur_anahtar_unique";`);
    this.addSql(`create table if not exists "izleme_kaydi" ("id" text not null, "tur" text not null, "anahtar" text not null, "durum" text check ("durum" in ('acik', 'tamamlandi')) not null default 'acik', "saglayici" text null, "sepet_id" text null, "siparis_id" text null, "tutar" real null, "aciklama" text null, "veri" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "izleme_kaydi_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_izleme_kaydi_deleted_at" ON "izleme_kaydi" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_izleme_kaydi_tur_anahtar_unique" ON "izleme_kaydi" ("tur", "anahtar") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "izleme_kaydi" cascade;`);
  }

}
