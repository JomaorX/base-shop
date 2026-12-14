import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214210249 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "inscripcion" drop constraint if exists "inscripcion_email_sales_channel_id_product_id_variant_id_unique";`);
    this.addSql(`create table if not exists "inscripcion" ("id" text not null, "email" text not null, "sales_channel_id" text not null, "product_id" text null, "variant_id" text null, "interes" text not null, "avisado_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "inscripcion_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_inscripcion_deleted_at" ON "inscripcion" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_inscripcion_email_sales_channel_id_product_id_variant_id_unique" ON "inscripcion" ("email", "sales_channel_id", "product_id", "variant_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "inscripcion" cascade;`);
  }

}
