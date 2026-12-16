import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216175936 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "urun_soru" add column if not exists "sss" boolean not null default false;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "urun_soru" drop column if exists "sss";`);
  }

}
