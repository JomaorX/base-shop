import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215193419 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "solicitud_devolucion" ("id" text not null, "order_id" text not null, "pedido" integer not null, "email" text not null, "sales_channel_id" text null, "tipo" text check ("tipo" in ('devolucion', 'cancelacion')) not null, "estado" text check ("estado" in ('solicitada', 'aprobada', 'rechazada', 'recibida', 'cancelada')) not null default 'solicitada', "items" jsonb not null, "importe" real not null, "motivo" text not null, "comentario" text null, "respuesta" text null, "return_id" text null, "rectificativa" text null, "reembolso" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "solicitud_devolucion_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_solicitud_devolucion_deleted_at" ON "solicitud_devolucion" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_solicitud_devolucion_order_id" ON "solicitud_devolucion" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_solicitud_devolucion_estado" ON "solicitud_devolucion" ("estado") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "solicitud_devolucion" cascade;`);
  }

}
