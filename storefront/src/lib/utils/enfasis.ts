const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Convierte *texto* en cursiva (<em>) de forma segura, para títulos de la configuración. */
export const enfasis = (s: string) => escapar(s).replace(/\*(.+?)\*/g, "<em>$1</em>");
/** El mismo texto sin los asteriscos. */
export const sinEnfasis = (s: string) => s.replace(/\*/g, "");
