import React from "react";
import { createPortal } from "react-dom";
import { searchImages, type FoundImage } from "../lib/imageSearch";

/** Tarjeta con una imagen real que explica algo; flechas para ver otras opciones y crédito de la fuente. */
export function ImageSearchCard({ query, caption, compact = false }: { query: string; caption?: string; compact?: boolean }) {
  const [imgs, setImgs] = React.useState<FoundImage[] | null>(null);
  const [i, setI] = React.useState(0);
  const [zoom, setZoom] = React.useState(false);
  const [broken, setBroken] = React.useState<Set<number>>(new Set());

  React.useEffect(() => {
    let alive = true;
    setImgs(null);
    setI(0);
    searchImages(query).then((r) => alive && setImgs(r));
    return () => {
      alive = false;
    };
  }, [query]);

  if (imgs === null)
    return (
      <div className={`my-3 grid place-items-center rounded-2xl border-2 border-sky-200/70 bg-sky-50/60 text-xs font-bold text-sky-700 animate-pulse dark:border-sky-400/20 dark:bg-white/5 dark:text-sky-200 ${compact ? "h-40" : "h-56"}`}>
        🔎 Buscando una imagen de «{caption || query}»…
      </div>
    );
  const shown = imgs.filter((_, k) => !broken.has(k));
  if (!shown.length)
    return <p className="my-2 text-[11px] font-semibold opacity-50">🖼️ No encontré una imagen libre de «{caption || query}».</p>;
  const idx = Math.min(i, shown.length - 1);
  const img = shown[idx];
  const move = (d: number) => setI((idx + d + shown.length) % shown.length);

  return (
    <figure className={`not-prose my-3 overflow-hidden rounded-2xl border-2 border-sky-200/80 bg-white shadow-sm dark:border-sky-400/20 dark:bg-slate-900 ${compact ? "" : "max-w-xl"}`}>
      <div className="relative bg-white">
        <img
          src={img.thumb}
          alt={caption || img.title}
          loading="lazy"
          onClick={() => setZoom(true)}
          onError={() => setBroken((b) => new Set(b).add(imgs.indexOf(img)))}
          className={`mx-auto w-full cursor-zoom-in object-contain ${compact ? "max-h-56" : "max-h-80"}`}
        />
        {shown.length > 1 && (
          <>
            <button type="button" onClick={() => move(-1)} aria-label="Imagen anterior" className="absolute left-2 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65">
              <span className="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
            <button type="button" onClick={() => move(1)} aria-label="Otra imagen" className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65">
              <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </button>
            <span className="absolute bottom-2 right-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-bold text-white">
              {idx + 1}/{shown.length}
            </span>
          </>
        )}
      </div>
      <figcaption className="border-t border-sky-100 px-3 py-2 dark:border-white/10">
        {caption && <p className="text-[12px] font-extrabold text-sky-900 dark:text-sky-100">🖼️ {caption}</p>}
        <p className="mt-0.5 truncate text-[10px] font-semibold opacity-55">
          <a href={img.page} target="_blank" rel="noreferrer" className="underline decoration-dotted hover:opacity-100">
            Wikimedia Commons
          </a>
          {img.author ? ` · ${img.author}` : ""}
          {img.license ? ` · ${img.license}` : ""}
        </p>
      </figcaption>
      {zoom &&
        createPortal(
          <div className="fixed inset-0 z-[200] grid cursor-zoom-out place-items-center bg-black/80 p-4" onClick={() => setZoom(false)}>
            <img src={img.full} alt={caption || img.title} className="max-h-full max-w-full rounded-xl bg-white object-contain" />
          </div>,
          document.body,
        )}
    </figure>
  );
}
