import { $cartItemCount, $regionId, initCart, toggleCartSidebar } from "@lib/stores/cart";
import { useStore } from "@nanostores/react";
import { useEffect, useState } from "react";
import { useMontado } from "@lib/hooks/useMontado";

interface NavProps {
  countryCode: string;
  regionId: string | null;
  nombre: string;
}

export const Marca = ({ nombre }: { nombre: string }) => (
  <span className="flex items-center gap-2">
    <svg viewBox="0 0 40 24" className="h-5 w-auto" aria-hidden="true">
      <path
        d="M2 3h26c0 3.5 4 5 10 5v4c-5 0-9 1.5-11 4h-4v3h5v3H12v-3h5v-3h-5C9 13 6 11 2 10Z"
        fill="currentColor"
      />
    </svg>
    <span className="font-titulos text-[26px] font-extrabold uppercase leading-none tracking-wide">
      {nombre}
    </span>
  </span>
);

export const Nav = ({ countryCode, regionId, nombre }: NavProps) => {
  const montado = useMontado();
  const total = useStore($cartItemCount);
  const count = montado ? total : 0;
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (regionId) {
      $regionId.set(regionId);
      initCart();
    }
  }, [regionId]);

  const enlaces = [
    { href: `/${countryCode}/relojes`, texto: "Relojes" },
    { href: `/${countryCode}#taller`, texto: "El taller" },
    { href: `/${countryCode}#preguntas`, texto: "Preguntas" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-linea bg-fondo/90 backdrop-blur">
      <div className="envoltorio flex h-[72px] items-center gap-4">
        <button
          type="button"
          className="-ml-2 flex h-11 w-11 items-center justify-center md:hidden"
          aria-label={menu ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
            {menu ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>

        <a href={`/${countryCode}`} className="text-tinta" aria-label={`${nombre}, inicio`}>
          <Marca nombre={nombre} />
        </a>

        <nav className="ml-10 hidden items-center gap-8 md:flex" aria-label="Principal">
          {enlaces.map((e) => (
            <a key={e.href} href={e.href} className="text-[15px] font-medium hover:text-acento">
              {e.texto}
            </a>
          ))}
        </nav>

        <button
          type="button"
          onClick={toggleCartSidebar}
          className="ml-auto flex h-11 items-center gap-2 px-2 text-[15px] font-medium hover:text-acento"
          aria-label={`Cesta, ${count} ${count === 1 ? "artículo" : "artículos"}`}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M5 8h14l-1.2 12H6.2L5 8Z" />
            <path d="M9 8V6a3 3 0 0 1 6 0v2" />
          </svg>
          <span className="hidden sm:inline">Cesta</span>
          <span
            aria-live="polite"
            className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold ${
              count ? "bg-acento text-acento-tinta" : "bg-linea text-suave"
            }`}
          >
            {count}
          </span>
        </button>
      </div>

      {menu && (
        <nav className="border-t border-linea bg-fondo md:hidden" aria-label="Menú móvil">
          {enlaces.map((e) => (
            <a
              key={e.href}
              href={e.href}
              onClick={() => setMenu(false)}
              className="envoltorio block py-4 font-titulos text-2xl font-extrabold"
            >
              {e.texto}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
};
