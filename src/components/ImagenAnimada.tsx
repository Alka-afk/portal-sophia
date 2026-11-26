/**
 * <img> que, si es un GIF y está el modo liviano (sin aceleración gráfica), avanza sus cuadros al mismo
 * ritmo que las demás animaciones (15 por segundo, respetando el tiempo de cada cuadro). Así el GIF se ve
 * igual pero no obliga a redibujar la pantalla a su propio ritmo. En cualquier otro caso es un <img> normal.
 */
import React from "react";
import { alTic } from "../lib/rendimiento";

type Cuadro = { url: string; fin: number }; // fin = milisegundo acumulado en que termina
const cache = new Map<string, Promise<{ cuadros: Cuadro[]; total: number } | null>>();

async function cuadrosDe(src: string): Promise<{ cuadros: Cuadro[]; total: number } | null> {
  const ID = (window as any).ImageDecoder;
  if (!ID) return null;
  const datos = await (await fetch(src)).arrayBuffer();
  const dec = new ID({ data: datos, type: "image/gif" });
  await dec.tracks.ready;
  const n: number = dec.tracks.selectedTrack?.frameCount || 0;
  if (n < 2) return null;
  const cuadros: Cuadro[] = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const { image } = await dec.decode({ frameIndex: i });
    const c = document.createElement("canvas");
    c.width = image.displayWidth;
    c.height = image.displayHeight;
    c.getContext("2d")!.drawImage(image, 0, 0);
    total += Math.max(20, (image.duration || 100_000) / 1000);
    image.close();
    const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), "image/png"));
    cuadros.push({ url: URL.createObjectURL(blob), fin: total });
  }
  dec.close();
  return { cuadros, total };
}

export function ImagenAnimada(props: React.ImgHTMLAttributes<HTMLImageElement>) {
  const ref = React.useRef<HTMLImageElement>(null);
  const src = String(props.src || "");
  React.useEffect(() => {
    if (!document.documentElement.classList.contains("liviano") || !/\.gif($|\?)/i.test(src)) return;
    let fuera = false;
    let quitar = () => {};
    if (!cache.has(src)) cache.set(src, cuadrosDe(src).catch(() => null));
    cache.get(src)!.then((r) => {
      if (fuera || !r || !ref.current) return;
      const t0 = performance.now();
      let actual = -1;
      quitar = alTic((ahora) => {
        const t = (ahora - t0) % r.total;
        const i = r.cuadros.findIndex((c) => t < c.fin);
        if (i !== actual && ref.current) {
          actual = i;
          ref.current.src = r.cuadros[i].url;
        }
      });
    });
    return () => {
      fuera = true;
      quitar();
    };
  }, [src]);
  return <img ref={ref} {...props} />;
}
