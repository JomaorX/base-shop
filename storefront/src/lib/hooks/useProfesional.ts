import { $profesional } from "@lib/profesional";
import { useStore } from "@nanostores/react";
import { useMontado } from "./useMontado";

/** El profesional con sesión, o null. Espera a montar: el HTML estático sale siempre con los precios normales. */
export const useProfesional = () => {
  const pro = useStore($profesional);
  return useMontado() ? pro : null;
};
