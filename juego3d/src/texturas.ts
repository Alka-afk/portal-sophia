/**
 * Texturas pintadas por código (canvas). Desde el PR #63 el mundo es liso y tierno (colores pastel con
 * degradados en los vértices, sin texturas «realistas»): aquí queda solo el agua de las cascadas.
 */
import * as THREE from "three";
import { azar } from "./geometrias";

const cache = new Map<string, THREE.CanvasTexture>();

function crear(clave: string, w: number, h: number, pintar: (g: CanvasRenderingContext2D, rnd: () => number) => void, color = true): THREE.CanvasTexture {
  const hecha = cache.get(clave);
  if (hecha) return hecha;
  // en las pruebas (Node) no hay canvas: textura vacía
  if (typeof document === "undefined") return new THREE.CanvasTexture(undefined as unknown as HTMLCanvasElement);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  pintar(c.getContext("2d")!, azar(clave.length * 17 + w));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  cache.set(clave, t);
  return t;
}

/** Dibuja `f` también desplazado ±w/±h para que la textura no tenga costuras al repetirse. */
function envolver(w: number, h: number, x: number, y: number, r: number, f: (x: number, y: number) => void) {
  for (const dx of [-w, 0, w])
    for (const dy of [-h, 0, h]) {
      const X = x + dx,
        Y = y + dy;
      if (X + r < 0 || X - r > w || Y + r < 0 || Y - r > h) continue;
      f(X, Y);
    }
}

/** Agua que cae: rayas claras y transparentes (alfa en el canal rojo; se usa como alphaMap). */
export function texAgua(): THREE.CanvasTexture {
  return crear(
    "agua",
    128,
    512,
    (g, rnd) => {
      g.fillStyle = "#555";
      g.fillRect(0, 0, 128, 512);
      for (let i = 0; i < 90; i++) {
        const x = rnd() * 128,
          y = rnd() * 512,
          largo = 40 + rnd() * 160;
        g.strokeStyle = `rgba(255,255,255,${0.35 + rnd() * 0.6})`;
        g.lineWidth = 2 + rnd() * 6;
        envolver(128, 512, x, y, largo, (X, Y) => {
          g.beginPath();
          g.moveTo(X, Y);
          g.lineTo(X + (rnd() - 0.5) * 3, Y + largo);
          g.stroke();
        });
      }
    },
    false,
  );
}

