import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217143850 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "urun_yorum" drop constraint if exists "urun_yorum_musteri_id_urun_handle_unique";`);
    this.addSql(`create table if not exists "urun_yorum" ("id" text not null, "urun_handle" text not null, "urun_adi" text not null, "musteri_id" text not null, "siparis_id" text not null, "numara" text null, "ad" text not null, "puan" integer not null, "metin" text null, "kalip" text check ("kalip" in ('dar', 'tam', 'genis')) null, "durum" text check ("durum" in ('bekliyor', 'yayinda', 'gizli')) not null default 'bekliyor', "yayin_tarihi" timestamptz null, "satici_yaniti" text null, "yanit_tarihi" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "urun_yorum_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_urun_yorum_deleted_at" ON "urun_yorum" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_urun_yorum_urun_handle_durum" ON "urun_yorum" ("urun_handle", "durum") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_urun_yorum_musteri_id_urun_handle_unique" ON "urun_yorum" ("musteri_id", "urun_handle") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "urun_yorum" cascade;`);
  }

}
