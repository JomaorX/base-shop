# base-shop: notas para Claude

Base de tienda online para varias tiendas: **Medusa v2** (`backend/`) y **Astro estático** (`storefront/`). El `README.md` lo explica todo por apartados: léelo antes de tocar algo que no conozcas. Aquí solo va lo que no se ve en el código.

## Cómo trabajar con José

- Responde en español claro y sin tecnicismos: qué cambia, cómo probarlo y qué le toca a él.
- Usa Windows y PowerShell: los comandos van con `npm.cmd`, no con `npm`.
- Prefiere soluciones genéricas, que sirvan para cualquier tienda, y dejar todo probado antes de publicar.
- No propongas WhatsApp para la tienda: no le convence.
- Los textos de las tiendas son claros y cortos. No prometas en la web nada que la tienda no haga.

## Reglas

- **Claves:** no leas ni enseñes los `.env`, y no los subas. En local, Stripe solo con claves de prueba (`_test_`). Las claves las pega José.
- **Publicar:** no publiques nada en internet (`escaparate`, `cf deploy`) si no lo ha pedido en ese momento. En Cloudflare, solo su cuenta (subdominio `jomaor`), nunca la otra a la que tiene acceso.
- **Borrar:** pregunta antes de `npm run reiniciar` (borra la base de datos local) y de borrar archivos suyos.
- **Legal:** no cambies ni escondas «Desistir del contrato aquí» ni «Confirmar desistimiento», ni añadas pasos a esa página (art. 106 bis de la ley de consumidores).

## Git: también se trabaja desde un chat de Claude

El chat sube a `main` desde su propia copia. Para no pisarse:

1. **Antes de empezar:** `git pull --ff-only`. Si hay cambios sin guardar o las ramas se han separado, para y cuéntaselo a José.
2. **Al terminar:** pasa las pruebas, haz el commit en español y súbelo cuando José lo pida.
3. No reescribas el historial de `main` (`push --force`, `rebase` de lo ya subido).

## Arrancar y probar

- `npm.cmd run dev` (Yunque) o `npm.cmd run dev -- contrapelo` (otra tienda). Necesita Docker Desktop abierto. Aplica las migraciones al arrancar.
- Web en `localhost:8000/es` y panel en `localhost:9000/app`. Los puertos de las otras tiendas están en `playwright.config.ts`.
- Tipos: `npx tsc --noEmit -p .` en `backend/` y `npx astro check` en `storefront/`.
- Pruebas: `npm.cmd run probar` con la tienda arrancada. Las de Ondas, Contrapelo e Hilo necesitan su web servida en su puerto; en GitHub se pasan las de Contrapelo en cada subida.
- Si el catálogo no tiene stock después de muchas pruebas, se repone en el panel.

## Dónde está cada cosa

- **Tiendas:** cada una son dos archivos, `backend/src/tiendas/<tienda>.ts` (catálogo, envío, descuentos) y `storefront/src/tiendas/<tienda>.ts` (textos, colores, legal). Ejemplos: Yunque (relojes), Hilo (camisetas), Ondas (pelo) y Contrapelo (barbería).
- **Aspecto:** `aspecto: "sombra"` (Contrapelo) usa `styles/sombra.css` y `modules/sombra/`. El tono oscuro de Contrapelo es el que eligió José; quedan retoques cuando él los diga.
- **Datos de cada tienda en el servidor:** en el `metadata` de su canal de venta (recogida, días de devolución, marca).
- **Cambios en tiendas que ya existen:** con un archivo en `backend/src/migration-scripts/`, además de en `crear-tienda.ts` para las nuevas. Cada uno se ejecuta una sola vez.
- **Guía del panel:** `backend/src/admin/lib/guia.ts`. Actualízala si cambia algo que se use en el panel.

## Trampas conocidas

- Medusa pinta sus recuadros antes que los nuestros en el panel: para que uno salga arriba, usa `ARRIBA` de `backend/src/admin/lib/arriba.ts`.
- El plazo de devolución está en dos sitios que deben coincidir: `devolucionDias` (backend) y `devoluciones.dias` (web).
- La web es estática: lo que cambia en el panel (productos, textos, precios del catálogo) se ve al volver a compilarla. El stock, la cesta y el pago van al momento.
- El modo escaparate no tiene servidor: toda función nueva tiene que funcionar o esconderse ahí (`lib/escaparate.ts`).
- En las pruebas, importa `test` de `./ayuda`: espera a que la página esté activa antes de pulsar.

## Qué falta

- Datos reales de la tienda de barbería: nombre, productos, precios, fotos, titular, dirección de devoluciones, locales y horarios. Sin eso, no montes la tienda definitiva.
- Revisión de los textos legales por la gestoría o un abogado. El desistimiento es obligatorio desde el 25 de enero de 2027.
- Puesta en marcha: la lista completa está en el README, «Lista para la puesta en marcha».
- Ideas sin pedir todavía: etiquetas de Sendcloud automáticas, página del fundador, pedido mínimo y recargo de equivalencia para profesionales.
