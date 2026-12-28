import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261228203204 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "solicitud_pro" drop constraint if exists "solicitud_pro_customer_id_sales_channel_id_unique";`);
    this.addSql(`create table if not exists "solicitud_pro" ("id" text not null, "customer_id" text not null, "sales_channel_id" text not null, "email" text not null, "nombre" text not null, "negocio" text not null, "nif" text not null, "telefono" text not null, "ciudad" text not null, "enlace" text null, "estado" text check ("estado" in ('pendiente', 'aprobada', 'rechazada')) not null default 'pendiente', "decidida_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "solicitud_pro_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_solicitud_pro_deleted_at" ON "solicitud_pro" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_solicitud_pro_customer_id_sales_channel_id_unique" ON "solicitud_pro" ("customer_id", "sales_channel_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "solicitud_pro" cascade;`);
  }

}
