import type { APIRoute } from "astro";

export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const base = (site?.href ?? "http://localhost:8000/").replace(/\/$/, "");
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
