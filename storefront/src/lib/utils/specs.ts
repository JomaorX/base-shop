/** Las especificaciones pueden venir como lista ordenada [[clave, valor]] o como objeto. */
export const leerSpecs = (raw: unknown): [string, string][] => {
  if (Array.isArray(raw)) return raw.filter((x) => Array.isArray(x) && x.length === 2).map(([k, v]) => [String(k), String(v)]);
  if (raw && typeof raw === "object") return Object.entries(raw as Record<string, unknown>).map(([k, v]) => [k, String(v)]);
  return [];
};
