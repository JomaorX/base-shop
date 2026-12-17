/**
 * Modo escaparate: la web publicada sin backend detrás, solo para enseñarla.
 * El catálogo, las fichas y los textos se generan al compilar. La cesta y el pago funcionan
 * en el navegador para ver el proceso entero, pero al final no se cobra ni se crea ningún pedido.
 * La cuenta de cliente y el seguimiento de pedidos no se publican.
 *
 * Se activa compilando con PUBLIC_ESCAPARATE=true.
 */
export const ESCAPARATE = import.meta.env.PUBLIC_ESCAPARATE === "true";

/**
 * En el escaparate, el formulario de pago de Stripe (tarjeta, Apple Pay, Google Pay) solo se
 * enseña con una clave pública de PRUEBA: así nunca se puede cobrar de verdad desde la demo.
 */
const clave = import.meta.env.PUBLIC_STRIPE_KEY ?? "";
export const STRIPE_DEMO = ESCAPARATE && clave.startsWith("pk_test_");
