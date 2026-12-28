import { sdk } from "../sdk";

/** Rutas estáticas /<país>/producto/<handle> para cada producto. */
export const getProductParams = async () => {
  try {
    const { regions } = await sdk.store.region.list();
    const { products } = await sdk.store.product.list({ fields: "handle,+metadata", limit: 500 });
    return regions.flatMap((region) =>
      (region.countries ?? [])
        .filter((c) => c.iso_2)
        .flatMap((c) =>
          products.filter((p) => !(p.metadata as any)?.solo_regalo).map((p) => ({
            params: { countryCode: c.iso_2!.toLowerCase(), handle: p.handle! },
          })),
        ),
    );
  } catch (error) {
    console.error(error);
    return [];
  }
};
