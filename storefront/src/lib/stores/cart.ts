import { cargarSdk, medusaFetch } from "@lib/medusa";
import { ESCAPARATE } from "@lib/escaparate";
import { anadirDemo, cambiarCantidadDemo, datosDemo, envioDemo, leerCestaDemo, vaciarDemo, type InfoDemo } from "./cesta-demo";
import { esCodigoSet, nivelActual, type Nivel } from "@lib/sets";
import { $profesional, llamarPro } from "@lib/profesional";
import { esRegalo, unidadesDe, type Regalo } from "@lib/regalo";
import type { StoreCart } from "@medusajs/types";
import { atom, computed } from "nanostores";

const CART_FIELDS =
  "+customer_id,*items,+items.metadata,+metadata,*promotions,+original_item_total,+discount_total,*items.variant,*shipping_address,*billing_address,*shipping_methods,*payment_collection,*payment_collection.payment_sessions";

// Cart state atom
export const $cart = atom<StoreCart | null>(null);

// true cuando ya se ha intentado cargar la cesta guardada
export const $cartReady = atom<boolean>(false);

// Sidebar visibility atom
export const $isCartSidebarOpen = atom<boolean>(false);

// Current region ID atom (set server-side, used client-side)
export const $regionId = atom<string | null>(null);

// Computed cart item count
export const $cartItemCount = computed($cart, (cart) => {
  return unidadesDe(cart);
});

/** Niveles de descuento por set de la tienda (vacío si no tiene). Los carga la cesta lateral. */
export const $nivelesSet = atom<Nivel[]>([]);
/** Aviso corto en la cesta (por ejemplo, al cambiar un código por el descuento del set). */
export const $avisoCesta = atom<string>("");

/** Regalo por importe de la tienda (null si no hay). Se carga con la primera cesta. */
export const $regalo = atom<Regalo | null>(null);

const codigosManuales = (cart: any): string[] => (cart?.promotions ?? []).map((p: any) => p.code).filter((c: string) => c && !esCodigoSet(c));

/**
 * El descuento del set y los códigos no se suman, y con un código puesto manda el código. Si al
 * añadir productos el set ya descuenta más, se quita el código para que el cliente pague menos.
 */
async function quedarseConElMejor() {
  const cart: any = $cart.get();
  const codigos = codigosManuales(cart);
  const nivel = nivelActual($nivelesSet.get(), unidadesDe(cart));
  if (!codigos.length || !nivel || $profesional.get()) return;
  if (((cart.original_item_total ?? 0) * nivel.porcentaje) / 100 <= (cart.discount_total ?? 0) + 0.01) return;
  for (const c of codigos) await quitarCodigo(c);
  $avisoCesta.set(`Hemos quitado el código ${codigos.join(", ")}: con el set pagas menos. Los descuentos no se suman.`);
}

// Cart ID storage key
const CART_ID_KEY = "cart_id";

/**
 * Get cart ID from localStorage
 */
function getCartId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(CART_ID_KEY);
}

/**
 * Save cart ID to localStorage
 */
function saveCartId(cartId: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CART_ID_KEY, cartId);
}

/**
 * Clear cart ID from localStorage
 */
function clearCartId(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CART_ID_KEY);
}

/**
 * Initialize cart - check localStorage for existing cart or create new one
 */
// Cada cambio de la cesta sube la versión. Así una carga lenta de la cesta
// (iniciada antes de añadir un producto o aplicar un código) no pisa una
// versión más nueva cuando por fin responde.
let version = 0;
$cart.listen(() => {
  version++;
});
let iniciando: Promise<void> | null = null;

// ---------- Regalo por importe ----------
let regaloPedido = false;
let repasando = false;
let ultimoRepaso = "";

/**
 * Con cada cambio de la cesta: si le falta el regalo (o le sobra), se lo dice al servidor, que es
 * quien decide, y recarga la cesta. Si falla, no pasa nada: el servidor lo repasa al cerrar el pedido.
 */
async function repasarRegalo(): Promise<void> {
  if (ESCAPARATE || !$cart.get()?.items?.length) return;
  if (!regaloPedido) {
    regaloPedido = true;
    await medusaFetch<{ regalo: Regalo | null }>("/store/regalo")
      .then((r) => $regalo.set(r.regalo))
      .catch(() => (regaloPedido = false));
  }
  const cart: any = $cart.get();
  if (repasando || !cart?.items?.length) return;
  const regalo = $regalo.get();
  const puestos = cart.items.filter(esRegalo);
  const toca = !$profesional.get() && Boolean(regalo && (cart.item_total ?? 0) >= regalo.desde);
  if (toca ? puestos.length === 1 && puestos[0].quantity === 1 : !puestos.length) return;
  // La misma cesta no se pregunta dos veces (por ejemplo, si el regalo se acaba de agotar).
  const huella = JSON.stringify([cart.id, cart.item_total, puestos.map((i: any) => i.id)]);
  if (huella === ultimoRepaso) return;
  ultimoRepaso = huella;
  repasando = true;
  try {
    const v = version;
    await medusaFetch("/store/regalo", { method: "POST", body: { cesta: cart.id } });
    // Se recarga siempre: al añadir varios productos seguidos, el servidor puede haber puesto ya el
    // regalo en un repaso anterior cuya cesta no llegamos a guardar.
    const { cart: nueva } = await medusaFetch<{ cart: StoreCart }>(`/store/carts/${cart.id}`, { query: { fields: CART_FIELDS } });
    // Si la cesta ha cambiado mientras tanto, esa versión es más nueva: se repasa otra vez.
    if (version === v) $cart.set(nueva);
    else ultimoRepaso = "";
  } catch {
  } finally {
    repasando = false;
  }
  void repasarRegalo();
}
$cart.listen(() => void repasarRegalo());

/**
 * Carga la cesta guardada. Con crear=true, si no hay ninguna, la crea: solo hace falta al
 * añadir algo (así no se crea una cesta vacía por cada visita).
 */
export async function initCart(crear = false): Promise<void> {
  if (crear && iniciando) await iniciando;
  if (crear && $cart.get()) return;
  // Si ya se está cargando la cesta, esperamos a esa misma carga.
  iniciando ??= initCartInner(crear).finally(() => {
    iniciando = null;
    $cartReady.set(true);
  });
  return iniciando;
}

async function initCartInner(crear: boolean): Promise<void> {
  if (ESCAPARATE) {
    $cart.set(leerCestaDemo());
    return;
  }
  try {
    const regionId = $regionId.get();
    if (!regionId) {
      console.warn("Region ID not set, cannot initialize cart");
      return;
    }

    const baseUrl = import.meta.env.PUBLIC_MEDUSA_BACKEND_URL;

    if (!baseUrl) {
      console.error(
        "Medusa SDK baseUrl is not configured. Please set PUBLIC_MEDUSA_BACKEND_URL environment variable.",
      );
      return;
    }

    const existingCartId = getCartId();
    const v = version;

    if (existingCartId) {
      // Try to retrieve existing cart
      try {
        const { cart } = await medusaFetch<{ cart: StoreCart }>(`/store/carts/${existingCartId}`, {
          query: { fields: CART_FIELDS },
        });
        if (version === v) $cart.set(cart);
        return;
      } catch (error) {
        // Cart doesn't exist or is invalid, create new one
        console.warn(
          "Failed to retrieve existing cart, creating new one:",
          error,
        );
        clearCartId();
      }
    }

    if (!crear) return;
    // Create new cart
    const { cart } = await (await cargarSdk()).store.cart.create(
      {
        region_id: regionId,
      },
      {
        fields: CART_FIELDS,
      },
    );

    if (version === v) {
      $cart.set(cart);
      saveCartId(cart.id);
    }
  } catch (error) {
    console.error("Failed to initialize cart:", error);
  }
}

/** Vuelve a pedir la cesta al servidor (al iniciar sesión, por ejemplo). */
export async function recargarCesta(): Promise<void> {
  const id = $cart.get()?.id;
  if (ESCAPARATE || !id) return;
  const { cart } = await medusaFetch<{ cart: StoreCart }>(`/store/carts/${id}`, { query: { fields: CART_FIELDS } });
  $cart.set(cart);
}

/** Deja de usar la cesta actual (al cerrar la sesión de un profesional: lleva sus precios). */
export function olvidarCesta(): void {
  clearCartId();
  $cart.set(null);
}

/** Si la cesta de un profesional se hizo con precios normales, el servidor la recalcula con los suyos. */
export async function revisarPreciosCesta(): Promise<void> {
  const pro = $profesional.get();
  if (!pro) return;
  const cart: any = $cart.get();
  if (!cart?.items?.some((i: any) => !esRegalo(i) && pro.precios[i.variant_id] !== undefined && i.unit_price > pro.precios[i.variant_id])) return;
  try {
    if (!cart.customer_id) await (await cargarSdk()).store.cart.transferCart(cart.id);
    await llamarPro("/store/profesional/cesta", { cesta: cart.id });
    await recargarCesta();
  } catch {}
}

/**
 * Add item to cart
 */
export async function addToCart(
  variantId: string,
  quantity: number,
  metadata?: Record<string, unknown>,
  /** Solo en el escaparate: los datos del producto, porque no hay servidor al que pedirlos. */
  infoDemo?: InfoDemo,
): Promise<void> {
  if (ESCAPARATE) {
    if (!infoDemo) throw new Error("Falta la información del producto");
    $cart.set(anadirDemo(variantId, quantity, infoDemo, metadata));
    $isCartSidebarOpen.set(true);
    return;
  }
  try {
    // Ensure cart exists
    if (!$cart.get()) {
      await initCart(true);
    }

    const cart = $cart.get();
    if (!cart) {
      throw new Error("Cart not initialized");
    }

    // Add line item
    const { cart: updatedCart } = await (await cargarSdk()).store.cart.createLineItem(
      cart.id,
      {
        variant_id: variantId,
        quantity,
        ...(metadata ? { metadata } : {}),
      },
      {
        fields: CART_FIELDS,
      },
    );

    $cart.set(updatedCart);
    await aplicarCodigoPendiente();
    await quedarseConElMejor().catch(() => {});
    // Open sidebar after adding item
    $isCartSidebarOpen.set(true);
  } catch (error) {
    console.error("Failed to add item to cart:", error);
    throw error;
  }
}

/** Añade varios productos de una vez (un set) y abre la cesta al terminar. */
export async function anadirVarios(lineas: { variantId: string; cantidad: number; info: InfoDemo }[]): Promise<void> {
  if (ESCAPARATE) {
    for (const l of lineas) $cart.set(anadirDemo(l.variantId, l.cantidad, l.info));
    $isCartSidebarOpen.set(true);
    return;
  }
  if (!$cart.get()) await initCart(true);
  const cart = $cart.get();
  if (!cart) throw new Error("Cart not initialized");
  const sdk = await cargarSdk();
  // Uno detrás de otro: el servidor bloquea la cesta mientras recalcula cada cambio.
  for (const l of lineas) {
    const { cart: c } = await sdk.store.cart.createLineItem(cart.id, { variant_id: l.variantId, quantity: l.cantidad }, { fields: CART_FIELDS });
    $cart.set(c);
  }
  await aplicarCodigoPendiente();
  await quedarseConElMejor().catch(() => {});
  $isCartSidebarOpen.set(true);
}

/**
 * Remove item from cart
 */
export async function removeFromCart(lineItemId: string): Promise<void> {
  if (ESCAPARATE) {
    $cart.set(cambiarCantidadDemo(lineItemId, 0));
    return;
  }
  try {
    const cart = $cart.get();
    if (!cart) {
      throw new Error("Cart not initialized");
    }

    await (await cargarSdk()).store.cart.deleteLineItem(cart.id, lineItemId, {
      fields: CART_FIELDS,
    });

    // Retrieve updated cart (deleteLineItem returns parent but it might be undefined)
    const { cart: updatedCart } = await (await cargarSdk()).store.cart.retrieve(cart.id, {
      fields: CART_FIELDS,
    });

    $cart.set(updatedCart);
  } catch (error) {
    console.error("Failed to remove item from cart:", error);
    throw error;
  }
}

/**
 * Update line item quantity
 */
export async function updateLineItemQuantity(
  lineItemId: string,
  quantity: number,
): Promise<void> {
  if (ESCAPARATE) {
    $cart.set(cambiarCantidadDemo(lineItemId, quantity));
    return;
  }
  try {
    const cart = $cart.get();
    if (!cart) {
      throw new Error("Cart not initialized");
    }

    if (quantity <= 0) {
      // Remove item if quantity is 0 or less
      await removeFromCart(lineItemId);
      return;
    }

    const { cart: updatedCart } = await (await cargarSdk()).store.cart.updateLineItem(
      cart.id,
      lineItemId,
      {
        quantity,
      },
      {
        fields: CART_FIELDS,
      },
    );

    $cart.set(updatedCart);
    await quedarseConElMejor().catch(() => {});
  } catch (error) {
    console.error("Failed to update line item quantity:", error);
    throw error;
  }
}

/**
 * Toggle cart sidebar
 */
export function toggleCartSidebar(): void {
  $isCartSidebarOpen.set(!$isCartSidebarOpen.get());
}

/**
 * Close cart sidebar
 */
export function closeCartSidebar(): void {
  $isCartSidebarOpen.set(false);
}

/**
 * Open cart sidebar
 */
export function openCartSidebar(): void {
  $isCartSidebarOpen.set(true);
}

/**
 * Add shipping method to cart
 */
export async function addShippingMethod(
  shippingOptionId: string,
  data?: Record<string, unknown>,
): Promise<void> {
  if (ESCAPARATE) {
    $cart.set(envioDemo(shippingOptionId));
    return;
  }
  const cart = $cart.get();
  if (!cart) {
    throw new Error("Cart not initialized");
  }

  const { cart: updatedCart } = await (await cargarSdk()).store.cart.addShippingMethod(
    cart.id,
    { option_id: shippingOptionId, data },
    {
      fields: CART_FIELDS,
    },
  );

  $cart.set(updatedCart);
}

/**
 * Initiate a payment session for the cart
 */
export async function initPaymentSession(providerId: string): Promise<void> {
  if (ESCAPARATE) return;
  const cart = $cart.get();
  if (!cart) {
    throw new Error("Cart not initialized");
  }

  await (await cargarSdk()).store.payment.initiatePaymentSession(cart, {
    provider_id: providerId,
  });

  const { cart: updatedCart } = await (await cargarSdk()).store.cart.retrieve(cart.id, {
    fields: CART_FIELDS,
  });

  $cart.set(updatedCart);
}

/** Aplica un código de descuento. Lanza un error con un mensaje en español si no es válido. */
export async function aplicarCodigo(codigo: string): Promise<void> {
  if (ESCAPARATE) throw new Error("En la tienda de demostración no se aplican códigos de descuento.");
  const cart = $cart.get();
  if (!cart) throw new Error("Cesta no iniciada");
  const limpio = codigo.trim().toUpperCase();
  if (!limpio) return;
  const conSet = ((cart as any).promotions ?? []).some((p: any) => esCodigoSet(p.code));
  const antes = (cart as any).discount_total ?? 0;
  let actualizado: any;
  try {
    ({ cart: actualizado } = await (await cargarSdk()).store.cart.update(cart.id, { promo_codes: [...codigosManuales(cart), limpio] } as any, { fields: CART_FIELDS }));
  } catch (e: any) {
    throw new Error(/invalid/i.test(String(e?.message)) ? "Ese código no existe o ha caducado" : "No se pudo aplicar el código. Inténtalo de nuevo.");
  }
  $cart.set(actualizado);
  const aplicado = actualizado.promotions?.some((p: any) => p.code?.toUpperCase() === limpio);
  // Con un set en la cesta, el código lo sustituye: solo compensa si descuenta más.
  if (conSet && (!aplicado || (actualizado.discount_total ?? 0) <= antes)) {
    await quitarCodigo(limpio);
    throw new Error(aplicado ? "Tu set ya tiene un descuento igual o mejor. Los descuentos no se suman." : "Ese código no se puede usar con esta cesta");
  }
  if (!aplicado) throw new Error("Ese código no se puede usar con esta cesta");
}

const CLAVE_CODIGO = "codigo_descuento";

/** Guarda un código que llega en un enlace (?codigo=XXX) para aplicarlo cuando haya cesta. */
export function recordarCodigo(codigo: string) {
  try {
    localStorage.setItem(CLAVE_CODIGO, codigo.trim().toUpperCase());
  } catch {}
}

/** Aplica, sin molestar si falla, el código que llegó en un enlace. */
export async function aplicarCodigoPendiente() {
  if (ESCAPARATE) return;
  let codigo: string | null = null;
  try {
    codigo = localStorage.getItem(CLAVE_CODIGO);
  } catch {}
  const cart = $cart.get();
  if (!codigo || !cart?.items?.length) return;
  try {
    localStorage.removeItem(CLAVE_CODIGO);
  } catch {}
  if ((cart as any).promotions?.some((p: any) => p.code === codigo)) return;
  await aplicarCodigo(codigo).catch(() => {});
}

/** Quita un código de descuento de la cesta. */
export async function quitarCodigo(codigo: string): Promise<void> {
  const cart = $cart.get();
  if (!cart) return;
  const { cart: actualizado } = await (await cargarSdk()).client.fetch<{ cart: StoreCart }>(`/store/carts/${cart.id}/promotions`, {
    method: "DELETE",
    body: { promo_codes: [codigo] },
    query: { fields: CART_FIELDS },
  });
  $cart.set(actualizado);
}

/**
 * Complete cart and place the order.
 */
export async function completeCart() {
  if (ESCAPARATE) {
    // Demostración: no hay pedido ni cobro. Se vacía la cesta y ya.
    vaciarDemo();
    $cart.set(null);
    return { type: "demo" as const };
  }
  const cart = $cart.get();
  if (!cart) {
    throw new Error("Cart not initialized");
  }

  try {
    const result = await (await cargarSdk()).store.cart.complete(cart.id);

    if (result.type === "order") {
      // Para enlazar la factura en la página de "pedido confirmado".
      try {
        sessionStorage.setItem("pedido_id", result.order.id);
        sessionStorage.setItem("pedido_numero", String(result.order.display_id ?? ""));
        sessionStorage.setItem("pedido_email", result.order.email ?? "");
      } catch {}
      clearCartId();
      $cart.set(null);
    }

    return result;
  } catch (error) {
    // Si el pago lo completó antes el aviso de la pasarela (pasa con Bizum y
    // otros que redirigen al banco), la cesta ya está cerrada: es un éxito.
    // Cualquier otro error se muestra al cliente: nunca damos por hecho un pedido que no existe.
    const cerrada = await (await cargarSdk()).store.cart
      .retrieve(cart.id, { fields: "id,completed_at" })
      .then(({ cart: c }) => Boolean((c as any).completed_at))
      .catch(() => false);
    if (cerrada) {
      clearCartId();
      $cart.set(null);
      return { type: "already_completed" as const };
    }
    throw error;
  }
}

/**
 * Update cart shipping address and email
 */
type CartAddress = {
  first_name: string;
  last_name: string;
  address_1?: string;
  company?: string;
  postal_code?: string;
  city?: string;
  country_code: string;
  province?: string;
  phone?: string;
};

export async function updateCartAddress(data: {
  email: string;
  shipping_address: CartAddress;
  billing_address?: CartAddress;
  /** Datos para factura completa (NIF), o null si no la quiere. */
  facturacion?: { nif: string; nombre: string } | null;
}): Promise<void> {
  if (ESCAPARATE) {
    $cart.set(datosDemo({ ...data, billing_address: data.billing_address ?? data.shipping_address }));
    return;
  }
  const cart = $cart.get();
  if (!cart) {
    throw new Error("Cart not initialized");
  }

  const { facturacion, ...resto } = data;
  const body: Record<string, unknown> = { ...resto };
  if (facturacion !== undefined) body.metadata = { ...(cart.metadata ?? {}), facturacion: facturacion ?? "" };

  const { cart: updatedCart } = await (await cargarSdk()).store.cart.update(cart.id, body as any, {
    fields: CART_FIELDS,
  });

  $cart.set(updatedCart);
}
