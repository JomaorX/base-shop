import http from "node:http";

/**
 * Sendcloud falso para las pruebas: responde como la API v3 (transportistas con precio, crear
 * etiqueta, PDF y anular) y guarda lo que le llega. El backend lo usa si SENDCLOUD_URL apunta aquí.
 */
export const PUERTO_SENDCLOUD = 9911;

export type Llamada = { metodo: string; ruta: string; cuerpo: any; auth: string };

export function arrancarSendcloudFalso() {
  const llamadas: Llamada[] = [];
  let siguiente = 1000;
  const servidor = http.createServer((req, res) => {
    let datos = "";
    req.on("data", (c) => (datos += c));
    req.on("end", () => {
      const ruta = (req.url ?? "").replace(/^\/api\/v3/, "");
      const cuerpo = datos ? JSON.parse(datos) : null;
      llamadas.push({ metodo: req.method ?? "", ruta, cuerpo, auth: req.headers.authorization ?? "" });
      const json = (estado: number, o: unknown) => (res.writeHead(estado, { "Content-Type": "application/json" }), res.end(JSON.stringify(o)));
      if (!req.headers.authorization?.startsWith("Basic ")) return json(401, { errors: [{ detail: "Sin claves" }] });

      if (req.method === "POST" && ruta === "/shipping-options") {
        const opciones = [
          { code: "correos:paq-estandar", name: "Correos Paq Estándar", carrier: { code: "correos", name: "Correos" }, contract: { id: 11 }, quotes: [{ lead_time: 48, price: { total: { value: "4.20", currency: "EUR" } } }] },
          { code: "seur:24", name: "SEUR 24", carrier: { code: "seur", name: "SEUR" }, contract: { id: 12 }, quotes: [{ lead_time: 24, price: { total: { value: "5.95", currency: "EUR" } } }] },
          { code: "nuevo:express", name: "Nuevo Express", carrier: { code: "nuevo_express", name: "Nuevo Express" }, contract: { id: 13 }, quotes: [{ lead_time: 24, price: { total: { value: "7.10", currency: "EUR" } } }] },
          { code: "sendcloud:letter", name: "Unstamped letter", carrier: { code: "sendcloud", name: "Sendcloud" }, contract: { id: 1 }, quotes: [{ lead_time: 0, price: { total: { value: "0.00", currency: "EUR" } } }] },
        ];
        const filtro = cuerpo?.shipping_option_code;
        return json(200, { data: filtro ? opciones.filter((o) => o.code === filtro) : opciones.filter((o) => o.code !== "sendcloud:letter").reverse() });
      }
      if (req.method === "POST" && ruta === "/shipments/announce") {
        const n = ++siguiente;
        const codigo = cuerpo.ship_with.properties.shipping_option_code as string;
        const transportista = codigo.startsWith("seur") ? { code: "seur", name: "SEUR" } : codigo.startsWith("nuevo") ? { code: "nuevo_express", name: "Nuevo Express" } : { code: "correos", name: "Correos" };
        return json(201, {
          data: {
            id: `envio-${n}`,
            carrier: transportista,
            parcels: [{ id: n, tracking_number: `PQ${n}ES`, tracking_url: `https://seguimiento.falso/${n}`, documents: [{ document_type: "label", link: `/parcels/${n}/documents/label` }] }],
            errors: [],
          },
        });
      }
      const pdf = ruta.match(/^\/parcels\/(\d+)\/documents\/label$/);
      if (req.method === "GET" && pdf) {
        res.writeHead(200, { "Content-Type": "application/pdf" });
        return res.end(`%PDF-1.4\n% etiqueta falsa ${pdf[1]}\n%%EOF\n`);
      }
      if (req.method === "POST" && /^\/shipments\/[^/]+\/cancel$/.test(ruta)) return json(200, { data: { status: "cancelled" } });
      json(404, { errors: [{ code: "not_found", detail: `No existe ${ruta}` }] });
    });
  });
  return new Promise<{ llamadas: Llamada[]; cerrar: () => Promise<void> }>((ok, mal) => {
    servidor.once("error", mal);
    servidor.listen(PUERTO_SENDCLOUD, () => ok({ llamadas, cerrar: () => new Promise((c) => servidor.close(() => c())) }));
  });
}
