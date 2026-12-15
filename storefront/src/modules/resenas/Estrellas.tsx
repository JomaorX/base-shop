/** Estrellas de 0 a 5 (admite medias, p. ej. 4,5). */
export const Estrellas = ({ valor, tam = 16, className = "" }: { valor: number; tam?: number; className?: string }) => (
  <span className={`relative inline-flex ${className}`} aria-hidden="true">
    <span className="text-tinta/15" style={{ fontSize: tam, letterSpacing: 2 }}>★★★★★</span>
    <span className="absolute inset-0 overflow-hidden text-tinta" style={{ width: `${(valor / 5) * 100}%`, fontSize: tam, letterSpacing: 2 }}>★★★★★</span>
  </span>
);
