import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215210314 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "urun_soru" ("id" text not null, "urun_handle" text not null, "urun_adi" text not null, "ad" text null, "soru" text not null, "cevap" text null, "durum" text check ("durum" in ('bekliyor', 'cevaplandi', 'gizli')) not null default 'bekliyor', "cevap_tarihi" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "urun_soru_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_urun_soru_deleted_at" ON "urun_soru" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_urun_soru_urun_handle" ON "urun_soru" ("urun_handle") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "urun_soru" cascade;`);
  }

}
