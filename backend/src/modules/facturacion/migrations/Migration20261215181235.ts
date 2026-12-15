import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215181235 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "factura" drop constraint if exists "factura_serie_anio_secuencia_unique";`);
    this.addSql(`alter table if exists "factura" drop constraint if exists "factura_numero_unique";`);
    this.addSql(`create table if not exists "factura" ("id" text not null, "serie" text not null, "anio" integer not null, "secuencia" integer not null, "numero" text not null, "tipo" text check ("tipo" in ('simplificada', 'completa', 'rectificativa')) not null, "emitida_at" timestamptz not null, "order_id" text null, "pedido" integer null, "sales_channel_id" text null, "emisor" jsonb not null, "destinatario" jsonb null, "lineas" jsonb not null, "importes" jsonb not null, "moneda" text not null default 'EUR', "rectifica_id" text null, "rectifica_numero" text null, "motivo" text null, "huella" text not null, "huella_anterior" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "factura_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_factura_numero_unique" ON "factura" ("numero") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_factura_deleted_at" ON "factura" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_factura_serie_anio_secuencia_unique" ON "factura" ("serie", "anio", "secuencia") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_factura_order_id" ON "factura" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_factura_emitida_at" ON "factura" ("emitida_at") WHERE deleted_at IS NULL;`);
    // Las facturas no se pueden cambiar ni borrar una vez emitidas: se corrigen con rectificativas.
    this.addSql(`create or replace function factura_inalterable() returns trigger language plpgsql as $$ begin raise exception 'Las facturas emitidas no se pueden modificar ni borrar; emite una rectificativa'; end $$;`);
    this.addSql(`drop trigger if exists factura_inalterable on "factura";`);
    this.addSql(`create trigger factura_inalterable before update or delete on "factura" for each row execute function factura_inalterable();`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "factura" cascade;`);
    this.addSql(`drop function if exists factura_inalterable();`);
  }

}
