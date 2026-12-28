import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261228184943 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "suscriptor" drop constraint if exists "suscriptor_token_unique";`);
    this.addSql(`alter table if exists "suscriptor" drop constraint if exists "suscriptor_email_sales_channel_id_unique";`);
    this.addSql(`create table if not exists "suscriptor" ("id" text not null, "email" text not null, "sales_channel_id" text not null, "estado" text check ("estado" in ('pendiente', 'activo', 'baja')) not null default 'pendiente', "token" text not null, "codigo" text null, "origen" text null, "confirmado_at" timestamptz null, "baja_at" timestamptz null, "aviso_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "suscriptor_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_suscriptor_deleted_at" ON "suscriptor" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_suscriptor_email_sales_channel_id_unique" ON "suscriptor" ("email", "sales_channel_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_suscriptor_token_unique" ON "suscriptor" ("token") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "suscriptor" cascade;`);
  }

}
