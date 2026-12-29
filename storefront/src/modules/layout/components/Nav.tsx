import { ESCAPARATE } from "@lib/escaparate";
import { $cartItemCount, $regionId, aplicarCodigoPendiente, initCart, recordarCodigo, toggleCartSidebar } from "@lib/stores/cart";
import { useStore } from "@nanostores/react";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { useMontado } from "@lib/hooks/useMontado";

type GamaMenu = {
  id: string;
  nombre: string;
  slug: string;
  descripcion: string;
  fondo: string;
  variantes: number;
  desde?: string;
  imagen?: string;
};

interface NavProps {
  countryCode: string;
  regionId: string | null;
  nombre: string;
  gamas?: GamaMenu[];
  /** Palabras del catálogo de la tienda (relojes/esferas, camisetas/colores…). */
  catalogo: { ruta: string; titulo: string; plural: string; todos: string; variante: { singular: string; plural: string } };
  /** Frase del desplegable de gamas. */
  lemaGamas?: string;
  /** Título de la página «Crea tu set», si la tienda la tiene. */
  sets?: string;
  /** Título de la zona profesional, si la tienda la tiene. */
  profesionales?: string;
  /** Aspecto «sombra»: cabecera en forma de píldora que flota sobre la página. */
  flotante?: boolean;
  /** La portada tiene las preguntas que montan una rutina: enlace en el menú. */
  rutina?: boolean;
}

/** Logotipo de texto: el nombre en mayúsculas espaciadas, como en la esfera. */
export const Marca = ({ nombre, className }: { nombre: string; className?: string }) => (
  <span className={clsx("font-titulos uppercase leading-none tracking-[0.24em]", className ?? "text-[25px]")}>{nombre}</span>
);

const Flecha = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const Nav = ({ countryCode, regionId, nombre, gamas = [], catalogo, lemaGamas, sets, profesionales, flotante, rutina }: NavProps) => {
  const montado = useMontado();
  const total = useStore($cartItemCount);
  const count = montado ? total : 0;
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState(false);
  const [scroll, setScroll] = useState(false);
  const cierre = useRef<number | undefined>(undefined);
  const c = `/${countryCode}`;

  useEffect(() => {
    // Enlaces con código de descuento (por ejemplo, desde Instagram): ?codigo=BIENVENIDA10
    const codigo = new URLSearchParams(location.search).get("codigo");
    if (codigo) recordarCodigo(codigo);
    if (ESCAPARATE) initCart();
    else if (regionId) {
      $regionId.set(regionId);
      initCart().then(() => aplicarCodigoPendiente());
    }
  }, [regionId]);

  // Con la navegación sin recarga, un enlace interno con ?codigo= (por ejemplo, el botón de la
  // página de la newsletter) no vuelve a montar la barra: se lee también al cambiar de página.
  useEffect(() => {
    const alCambiar = () => {
      const codigo = new URLSearchParams(location.search).get("codigo");
      if (!codigo) return;
      recordarCodigo(codigo);
      if (!ESCAPARATE) aplicarCodigoPendiente();
    };
    document.addEventListener("astro:page-load", alCambiar);
    return () => document.removeEventListener("astro:page-load", alCambiar);
  }, []);

  useEffect(() => {
    const f = () => setScroll(window.scrollY > 8);
    f();
    window.addEventListener("scroll", f, { passive: true });
    const cerrar = () => {
      setMenu(false);
      setPanel(false);
    };
    document.addEventListener("astro:before-swap", cerrar);
    return () => {
      window.removeEventListener("scroll", f);
      document.removeEventListener("astro:before-swap", cerrar);
    };
  }, []);

  // Con el menú móvil abierto, la página de detrás no se mueve.
  useEffect(() => {
    document.documentElement.style.overflow = menu ? "hidden" : "";
  }, [menu]);

  useEffect(() => {
    if (!panel && !menu) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPanel(false);
        setMenu(false);
      }
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [panel, menu]);

  const abrirPanel = () => {
    window.clearTimeout(cierre.current);
    setPanel(true);
  };
  const cerrarPanel = () => {
    cierre.current = window.setTimeout(() => setPanel(false), 140);
  };

  const marca = (tam: string) =>
    flotante ? <span className="font-titulos text-[29px] leading-none lg:text-[32px]">{nombre}</span> : <Marca nombre={nombre} className={tam} />;

  const enlace = "relative py-2 text-[14.5px] font-medium after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform hover:after:scale-x-100";

  return (
    <header
      className={clsx(
        "cabecera z-30 bg-fondo transition-shadow",
        flotante ? "sticky top-3 mx-2.5 mt-2.5 rounded-full lg:mx-7 lg:mt-4" : "sticky top-0",
        !flotante && (scroll || panel) ? "shadow-[0_1px_0_var(--color-linea)]" : "",
      )}
      onMouseLeave={cerrarPanel}
    >
      <div className={clsx("grid grid-cols-[1fr_auto_1fr] items-center", flotante ? "h-14 px-5 lg:h-16 lg:px-7" : "envoltorio h-[72px] lg:h-20")}>
        {/* Izquierda */}
        <div className="flex items-center gap-8">
          <button
            type="button"
            className="-ml-2.5 flex h-11 w-11 items-center justify-center lg:hidden"
            aria-label="Abrir menú"
            aria-expanded={menu}
            onClick={() => setMenu(true)}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M4 8h16M4 16h16" />
            </svg>
          </button>
          <nav className="hidden items-center gap-8 lg:flex" aria-label="Principal">
            <a href={`${c}/${catalogo.ruta}`} className={enlace} onMouseEnter={cerrarPanel}>
              {catalogo.titulo}
            </a>
            {gamas.length > 0 && (
              <button
                type="button"
                className={clsx(enlace, "flex items-center gap-1.5")}
                aria-expanded={panel}
                aria-controls="panel-gamas"
                onMouseEnter={abrirPanel}
                onClick={() => setPanel(!panel)}
              >
                Gamas
                <svg viewBox="0 0 24 24" className={clsx("h-3.5 w-3.5 transition-transform", panel && "rotate-180")} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            )}
            {sets && (
              <a href={`${c}/crea-tu-set`} className={enlace} onMouseEnter={cerrarPanel}>
                {sets}
              </a>
            )}
            {rutina && (
              <a href={`${c}#rutina`} className={enlace} onMouseEnter={cerrarPanel}>
                Tu rutina
              </a>
            )}
            <a href={`${c}#nosotros`} className={clsx(enlace, rutina && sets && "hidden xl:block")} onMouseEnter={cerrarPanel}>
              Nosotros
            </a>
          </nav>
        </div>

        {/* Centro */}
        <a href={c} className="text-tinta" aria-label={`${nombre}, inicio`}>
          {marca("text-[21px] sm:text-[25px]")}
        </a>

        {/* Derecha */}
        <div className="flex items-center justify-end gap-1 lg:gap-7">
          {profesionales && (
            <a href={`${c}/profesionales`} className={clsx(enlace, "hidden xl:block")}>
              {profesionales}
            </a>
          )}
          <a href={`${c}#preguntas`} className={clsx(enlace, "hidden lg:block")}>
            Ayuda
          </a>
          <>
          {!ESCAPARATE && (
          <a href={`${c}/cuenta`} className="-mr-1 flex h-11 w-11 items-center justify-center lg:mr-0 lg:w-auto lg:gap-2 lg:text-[14.5px] lg:font-medium" aria-label="Mi cuenta">
            <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <circle cx="12" cy="8.5" r="3.6" />
              <path d="M4.8 20c.9-3.6 3.7-5.6 7.2-5.6s6.3 2 7.2 5.6" />
            </svg>
            <span className="hidden xl:inline">Cuenta</span>
          </a>
          )}
          <button
            type="button"
            onClick={toggleCartSidebar}
            className="-mr-2 flex h-11 items-center gap-2 px-2 text-[14.5px] font-medium"
            aria-label={`Cesta, ${count} ${count === 1 ? "artículo" : "artículos"}`}
          >
            <span className="relative">
              <svg viewBox="0 0 24 24" className="h-[23px] w-[23px]" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <path d="M5.5 8.5h13l-1 11.5h-11l-1-11.5Z" />
                <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
              </svg>
              {count > 0 && (
                // El número va por CSS: el botón ya lo dice en su etiqueta, y así no se lee dos veces.
                <span aria-hidden="true" data-n={count} className="after:content-[attr(data-n)] absolute -right-2 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-tinta px-1 text-[10.5px] font-semibold text-fondo" />
              )}
            </span>
            <span className="hidden lg:inline">Cesta</span>
          </button>
          </>
        </div>
      </div>

      {/* Panel de gamas (escritorio) */}
      {gamas.length > 0 && (
        <div
          id="panel-gamas"
          className={clsx(
            "absolute inset-x-0 hidden bg-fondo shadow-[0_24px_40px_-24px_rgba(0,0,0,0.18)] transition-[opacity,transform] duration-200 lg:block",
            flotante ? "top-[calc(100%+8px)] overflow-hidden rounded-[34px] before:absolute before:inset-x-0 before:-top-2 before:h-2" : "top-full border-t border-linea",
            panel ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
          )}
          onMouseEnter={abrirPanel}
        >
          <div className="envoltorio grid grid-cols-[1fr_4fr] gap-10 py-9">
            <div className="flex flex-col justify-between border-r border-linea pr-10">
              <div>
                <p className="etiqueta text-suave">Colección</p>
                <p className="mt-3 font-titulos text-[34px] leading-[1.05]">{lemaGamas ?? "Nuestras gamas"}</p>
              </div>
              <a href={`${c}/${catalogo.ruta}`} className="enlace-flecha mt-6" tabIndex={panel ? 0 : -1}>
                Ver {catalogo.todos.toLowerCase()} <Flecha />
              </a>
            </div>
            <ul className="grid grid-cols-4 gap-5">
              {gamas.map((g) => (
                <li key={g.id}>
                  <a href={`${c}/${catalogo.ruta}?gama=${g.slug}`} className="group block" tabIndex={panel ? 0 : -1}>
                    <div className="aspect-[4/3] overflow-hidden rounded-foto" style={{ background: g.fondo }}>
                      {g.imagen && (
                        <img src={g.imagen} alt="" className="h-full w-full scale-[1.32] object-contain transition-transform duration-500 group-hover:scale-[1.4]" loading="lazy" />
                      )}
                    </div>
                    <p className="mt-3 font-titulos text-[24px] leading-none">{g.nombre}</p>
                    <p className="mt-1.5 text-[13.5px] text-suave">
                      {g.variantes} {g.variantes === 1 ? catalogo.variante.singular : catalogo.variante.plural}
                      {g.desde && ` · desde ${g.desde}`}
                    </p>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Menú móvil */}
      <div
        className={clsx("fixed inset-0 z-40 bg-black/30 transition-opacity lg:hidden", menu ? "opacity-100" : "pointer-events-none opacity-0")}
        onClick={() => setMenu(false)}
        aria-hidden="true"
      />
      <nav
        className={clsx(
          "fixed inset-y-0 left-0 z-50 flex w-[min(420px,88vw)] flex-col overflow-y-auto bg-fondo transition-[transform,visibility] duration-300 lg:hidden",
          menu ? "visible translate-x-0" : "invisible -translate-x-full",
        )}
        aria-label="Menú móvil"
        aria-hidden={!menu}
      >
        <div className="flex h-[72px] items-center justify-between px-5">
          {marca("text-[21px]")}
          <button type="button" onClick={() => setMenu(false)} className="-mr-2.5 flex h-11 w-11 items-center justify-center" aria-label="Cerrar menú" tabIndex={menu ? 0 : -1}>
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="px-5 pb-8">
          <p className="etiqueta mt-2 text-suave">Gamas</p>
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {gamas.map((g) => (
              <li key={g.id}>
                <a href={`${c}/${catalogo.ruta}?gama=${g.slug}`} onClick={() => setMenu(false)} className="block" tabIndex={menu ? 0 : -1}>
                  <div className="aspect-square overflow-hidden rounded-foto" style={{ background: g.fondo }}>
                    {g.imagen && <img src={g.imagen} alt="" className="h-full w-full scale-[1.25] object-contain" loading="lazy" />}
                  </div>
                  <p className="mt-2 font-titulos text-[22px] leading-none">{g.nombre}</p>
                  <p className="mt-1 text-[13px] text-suave">{g.desde && `Desde ${g.desde}`}</p>
                </a>
              </li>
            ))}
          </ul>
          <ul className="mt-8 divide-y divide-linea border-y border-linea">
            {[
              { href: `${c}/${catalogo.ruta}`, texto: catalogo.todos },
              ...(rutina ? [{ href: `${c}#rutina`, texto: "Tu rutina" }] : []),
              ...(sets ? [{ href: `${c}/crea-tu-set`, texto: sets }] : []),
              ...(profesionales ? [{ href: `${c}/profesionales`, texto: profesionales }] : []),
              ...(ESCAPARATE ? [] : [{ href: `${c}/cuenta`, texto: "Mi cuenta" }, { href: `${c}/mi-pedido`, texto: "Seguir mi pedido" }]),
              { href: `${c}#nosotros`, texto: "Nosotros" },
              { href: `${c}#preguntas`, texto: "Preguntas frecuentes" },
              { href: `${c}/legal/envios-y-devoluciones`, texto: "Envíos y devoluciones" },
            ].map((e) => (
              <li key={e.href}>
                <a href={e.href} onClick={() => setMenu(false)} className="flex items-center justify-between py-4 font-titulos text-[26px]" tabIndex={menu ? 0 : -1}>
                  {e.texto} <Flecha className="h-5 w-5 text-suave" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </header>
  );
};
