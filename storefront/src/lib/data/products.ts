import type { HttpTypes } from "@medusajs/types";
import { sdk } from "@lib/sdk";
import { listAllProducts } from "@lib/utils/product-pagination";

/** Todos los productos publicados en el canal de venta de esta tienda. */
export const listProducts = async (regionId: string) => {
  try {
    const productos = await listAllProducts<HttpTypes.StoreProduct>(regionId, (query) =>
      sdk.store.product.list(query),
    );
    // Orden definido al crear la tienda (metadata.orden); si no hay, el de Medusa.
    const orden = (p: HttpTypes.StoreProduct) => Number((p.metadata as any)?.orden ?? 999);
    // Las muestras que solo se regalan no salen en la web.
    return productos.filter((p) => !(p.metadata as any)?.solo_regalo).sort((a, b) => orden(a) - orden(b));
  } catch (error) {
    console.error(error);
    throw new Error("No se pudieron cargar los productos");
  }
};

const DETAIL_FIELDS =
  "*variants.calculated_price,+variants.inventory_quantity,*variants.options,*variants.images,*options,*options.values,*images,*collection,+metadata,+subtitle";

/** Un producto por su handle (la parte final de la URL). */
export const retrieveProductByHandle = async (handle: string, regionId: string) => {
  const { products } = await sdk.store.product.list({
    handle,
    region_id: regionId,
    fields: DETAIL_FIELDS,
    limit: 1,
  });
  if (!products.length) throw new Error(`Producto no encontrado: ${handle}`);
  return products[0];
};
