import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215184135 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "resena" drop constraint if exists "resena_order_id_product_id_unique";`);
    this.addSql(`create table if not exists "resena" ("id" text not null, "product_id" text not null, "order_id" text not null, "sales_channel_id" text null, "variante" text null, "nombre" text not null, "email" text not null, "puntuacion" integer not null, "titulo" text null, "texto" text not null, "estado" text check ("estado" in ('pendiente', 'publicada', 'oculta')) not null default 'publicada', "respuesta" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "resena_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_resena_deleted_at" ON "resena" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_resena_order_id_product_id_unique" ON "resena" ("order_id", "product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_resena_product_id_estado" ON "resena" ("product_id", "estado") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "resena" cascade;`);
  }

}
