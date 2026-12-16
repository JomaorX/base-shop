import type { APIRoute } from "astro";
import { ESCAPARATE } from "@lib/escaparate";

export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const base = (site?.href ?? "http://localhost:8000/").replace(/\/$/, "");
  // El escaparate no debe salir en Google: es una demostración.
  if (ESCAPARATE) return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(
    `User-agent: *
Allow: /
Disallow: /*/checkout
Disallow: /*/pedido/

Sitemap: ${base}/sitemap.xml
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
};
