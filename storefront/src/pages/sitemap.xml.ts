import type { APIRoute } from "astro";
import { sdk } from "@lib/sdk";
import { paginasLegales } from "../legal/textos";
import { tienda } from "@tiendas";

export const prerender = true;

/** Sitemap para Google: portada, catálogo, productos y páginas legales. */
export const GET: APIRoute = async ({ site }) => {
  const base = (site?.href ?? "http://localhost:8000/").replace(/\/$/, "");
  const { regions } = await sdk.store.region.list().catch(() => ({ regions: [] as any[] }));
  const paises: string[] = regions.flatMap((r: any) => (r.countries ?? []).map((c: any) => c.iso_2?.toLowerCase())).filter(Boolean);
  const { products } = await sdk.store.product.list({ fields: "handle,updated_at,+metadata", limit: 500 }).catch(() => ({ products: [] as any[] }));

  const urls: { loc: string; mod?: string; prio: string }[] = [];
  for (const c of paises) {
    urls.push({ loc: `${base}/${c}/`, prio: "1.0" }, { loc: `${base}/${c}/${tienda.catalogo.ruta}/`, prio: "0.9" });
    if (tienda.sets) urls.push({ loc: `${base}/${c}/crea-tu-set/`, prio: "0.7" });
    if (tienda.profesionales) urls.push({ loc: `${base}/${c}/profesionales/`, prio: "0.6" });
    for (const p of products.filter((p) => !(p.metadata as any)?.solo_regalo)) urls.push({ loc: `${base}/${c}/producto/${p.handle}/`, mod: p.updated_at?.slice(0, 10), prio: "0.8" });
    for (const slug of Object.keys(paginasLegales(tienda))) urls.push({ loc: `${base}/${c}/legal/${slug}/`, prio: "0.2" });
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ""}<priority>${u.prio}</priority></url>`).join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
