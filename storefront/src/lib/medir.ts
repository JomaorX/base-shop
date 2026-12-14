/**
 * Eventos para medir los anuncios. Solo hacen algo si el visitante aceptó las
 * cookies y hay píxeles configurados (PUBLIC_META_PIXEL_ID / PUBLIC_TIKTOK_PIXEL_ID).
 */
type Evento = "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase" | "Lead";

const TIKTOK: Record<Evento, string> = {
  ViewContent: "ViewContent",
  AddToCart: "AddToCart",
  InitiateCheckout: "InitiateCheckout",
  Purchase: "CompletePayment",
  Lead: "SubmitForm",
};

export const medir = (
  evento: Evento,
  datos: { value?: number; currency?: string; content_ids?: string[]; content_name?: string } = {},
) => {
  if (typeof window === "undefined") return;
  const w = window as unknown as { fbq?: (...a: unknown[]) => void; ttq?: { track: (...a: unknown[]) => void } };
  const d = { currency: "EUR", ...datos };
  try {
    w.fbq?.("track", evento, { ...d, content_type: d.content_ids ? "product" : undefined });
    w.ttq?.track(TIKTOK[evento], {
      value: d.value,
      currency: d.currency,
      contents: d.content_ids?.map((id) => ({ content_id: id, content_name: d.content_name })),
    });
  } catch {
    /* nunca romper la compra por la analítica */
  }
};
