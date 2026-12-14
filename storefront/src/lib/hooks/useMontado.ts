import { useEffect, useState } from "react";

/**
 * true solo tras el primer render en el navegador. Con las transiciones de Astro
 * la cesta ya está en memoria al llegar a otra página; esperar al montaje evita
 * que el HTML del servidor y el del navegador no coincidan al hidratar.
 */
export const useMontado = () => {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
};
