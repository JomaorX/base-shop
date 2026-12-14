import clsx from "clsx";
import { useEffect, useRef, useState } from "react";

interface OptimizedImageData {
  src: string;
  srcSet?: string;
  width: number;
  height: number;
  sizes?: string;
}

export interface OptimizedCarouselImage {
  originalUrl: string;
  main: OptimizedImageData;
  thumb: OptimizedImageData;
}

interface Props {
  images: OptimizedCarouselImage[];
  alt: string;
  /** Color de fondo de las fotos (las de producto son transparentes). */
  fondo?: string;
}

export const ImageCarousel = ({ images, alt, fondo }: Props) => {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const toque = useRef<number | null>(null);
  const n = images.length;

  useEffect(() => {
    const ir = (e: Event) => {
      const k = (e as CustomEvent<number>).detail;
      if (typeof k === "number" && k >= 0 && k < n) setI(k);
    };
    window.addEventListener("galeria:mostrar", ir);
    return () => window.removeEventListener("galeria:mostrar", ir);
  }, [n]);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoom(false);
      if (e.key === "ArrowRight") setI((x) => (x + 1) % n);
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + n) % n);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [zoom, n]);

  if (!n) return null;
  const actual = images[i];

  const flecha = (dir: 1 | -1) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setI((x) => (x + dir + n) % n);
      }}
      aria-label={dir === 1 ? "Imagen siguiente" : "Imagen anterior"}
      className={clsx(
        "absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-superficie/80 text-tinta opacity-100 backdrop-blur transition-opacity hover:bg-superficie lg:opacity-0 lg:group-hover:opacity-100",
        dir === 1 ? "right-4" : "left-4",
      )}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d={dir === 1 ? "m9 6 6 6-6 6" : "m15 6-6 6 6 6"} />
      </svg>
    </button>
  );

  return (
    <>
      <div
        className="group relative overflow-hidden rounded-[3px]"
        style={{ background: fondo }}
        onTouchStart={(e) => (toque.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (toque.current === null || n < 2) return;
          const dx = e.changedTouches[0].clientX - toque.current;
          if (Math.abs(dx) > 40) setI((x) => (x + (dx < 0 ? 1 : -1) + n) % n);
          toque.current = null;
        }}
      >
        <button type="button" onClick={() => setZoom(true)} className="block w-full cursor-zoom-in" aria-label="Ampliar imagen">
          <img
            key={actual.originalUrl}
            src={actual.main.src}
            srcSet={actual.main.srcSet}
            sizes={actual.main.sizes}
            width={actual.main.width}
            height={actual.main.height}
            alt={`${alt}, imagen ${i + 1} de ${n}`}
            className="aspect-square w-full scale-[1.04] animate-[aparecer_.45s_ease-out] object-contain"
            loading="eager"
            decoding="async"
            draggable={false}
          />
        </button>
        {n > 1 && flecha(-1)}
        {n > 1 && flecha(1)}
        {n > 1 && (
          <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-superficie/75 px-3 py-1 text-[12px] tabular-nums backdrop-blur lg:hidden">
            {i + 1} / {n}
          </p>
        )}
      </div>

      {n > 1 && (
        <div className="mt-3 grid grid-cols-5 gap-3 max-sm:hidden">
          {images.map((img, k) => (
            <button
              key={img.originalUrl}
              type="button"
              onClick={() => setI(k)}
              aria-label={`Ver imagen ${k + 1}`}
              aria-current={k === i}
              className={clsx("overflow-hidden rounded-[3px] border transition-colors", k === i ? "border-tinta" : "border-transparent hover:border-tinta/30")}
              style={{ background: fondo }}
            >
              <img src={img.thumb.src} width={img.thumb.width} height={img.thumb.height} alt="" className="aspect-square w-full object-contain" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: fondo ?? "#fff" }} onClick={() => setZoom(false)} role="dialog" aria-modal="true" aria-label="Imagen ampliada">
          <img src={actual.main.src} srcSet={actual.main.srcSet} alt={alt} className="max-h-full max-w-full object-contain" />
          <button type="button" onClick={() => setZoom(false)} className="absolute right-4 top-4 h-11 w-11 rounded-full bg-white text-2xl" aria-label="Cerrar">
            ×
          </button>
        </div>
      )}
    </>
  );
};
