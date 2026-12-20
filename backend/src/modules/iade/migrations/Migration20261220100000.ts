import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261220100000 extends Migration {
  override async up(): Promise<void> {
    this.addSql('alter table "iade_talebi" alter column "sebep" drop not null;')
  }

  override async down(): Promise<void> {
    this.addSql(`update "iade_talebi" set "sebep" = 'diger' where "sebep" is null;`)
    this.addSql('alter table "iade_talebi" alter column "sebep" set not null;')
  }
}
