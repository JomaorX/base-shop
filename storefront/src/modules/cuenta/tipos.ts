export type Pedido = {
  id: string;
  numero: number;
  token: string;
  fecha: string;
  email: string;
  estado: "preparando" | "enviado" | "entregado" | "cancelado";
  enviado_at: string | null;
  entregado_at: string | null;
  totales: { subtotal: number; descuento: number; envio: number; total: number; iva: number };
  direccion: { nombre: string; linea: string; cp: string; ciudad: string };
  /** Se recoge en este local («enviado» = listo para recoger). */
  recogida: { nombre: string; direccion: string; cp: string; ciudad: string; horario: string; mapa: string } | null;
  metodo_envio: string | null;
  envios: { transportista: string | null; seguimiento: { numero: string; url: string | null }[] }[];
  items: { id: string; titulo: string; variante: string | null; handle: string | null; miniatura: string | null; cantidad: number; precio: number; importe: number; personalizacion: Record<string, string>; personalizado: boolean; regalo?: boolean; devolvible: number }[];
  facturas: { numero: string; tipo: string; total: number; url: string }[];
  factura: { numero: string; url: string } | null;
  solicitudes: { id: string; tipo: string; estado: string; motivo: string; items: { titulo: string; cantidad: number }[]; importe: number; respuesta: string | null; fecha: string; reembolso: string | null }[];
  devolucion: { dias: number; limite: string | null; puede: boolean; motivo_no: string | null };
  desistir: { puede: boolean; entero: boolean; motivo_no: string | null };
  cancelar: { puede: boolean };
  motivos: { id: string; texto: string; personalizado: boolean }[];
};
