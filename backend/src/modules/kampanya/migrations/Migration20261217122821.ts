import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217122821 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kampanya" drop constraint if exists "kampanya_adres_unique";`);
    this.addSql(`create table if not exists "kampanya" ("id" text not null, "ad" text not null, "adres" text not null, "aciklama" text null, "baslangic" timestamptz not null, "bitis" timestamptz not null, "indirim_turu" text check ("indirim_turu" in ('yuzde', 'tl')) not null default 'yuzde', "indirim_degeri" real not null, "urunler" jsonb not null, "serit" boolean not null default true, "geri_sayim" boolean not null default true, "rozet" boolean not null default true, "price_list_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kampanya_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_kampanya_adres_unique" ON "kampanya" ("adres") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kampanya_deleted_at" ON "kampanya" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "kampanya_normal_fiyat" ("id" text not null, "product_id" text not null, "fiyat" real not null, "tarih" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kampanya_normal_fiyat_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kampanya_normal_fiyat_deleted_at" ON "kampanya_normal_fiyat" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kampanya_normal_fiyat_product_id" ON "kampanya_normal_fiyat" ("product_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kampanya" cascade;`);

    this.addSql(`drop table if exists "kampanya_normal_fiyat" cascade;`);
  }

}
