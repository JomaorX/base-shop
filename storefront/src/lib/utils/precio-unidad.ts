/**
 * Precio por unidad de medida (€/L, €/kg): obligatorio en la UE para productos que se venden
 * por volumen o peso (champús, cremas, aceites…). Sale solo si la variante lo indica en su
 * nombre: «250 ml», «1 L», «500 g», «1 kg».
 */
export function precioPorUnidad(texto: string | null | undefined, importe: number | null | undefined): string | null {
  if (!texto || importe == null) return null;
  const m = texto.match(/(\d+(?:[.,]\d+)?)\s*(ml|cl|l|g|kg)\b/i);
  if (!m) return null;
  const cantidad = Number(m[1].replace(",", "."));
  const u = m[2].toLowerCase();
  const enBase = u === "ml" ? cantidad / 1000 : u === "cl" ? cantidad / 100 : u === "g" ? cantidad / 1000 : cantidad;
  if (!enBase) return null;
  const por = importe / enBase;
  const unidad = u === "g" || u === "kg" ? "kg" : "L";
  return `${por.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €/${unidad}`;
}
