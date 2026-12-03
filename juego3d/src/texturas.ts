/**
 * Texturas pintadas por código (canvas), para que el mundo no se vea de plástico liso:
 *  - pasto: alfombra de hojitas de muchos verdes, sin costuras (se repite);
 *  - roca: piedras redondeadas apiladas en capas, con grietas, y musgo arriba (para la panza de las islas);
 *  - follaje: bolitas de hojas para las copas de los árboles y los arbustos;
 *  - corteza: vetas verticales para los troncos;
 *  - agua: rayas que caen (cascadas).
 * Cada una se crea una sola vez y se comparte.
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

/** Alfombra de pasto (512×512, se repite cada ~3 unidades). */
export function texPasto(): THREE.CanvasTexture {
  return crear("pasto", 512, 512, (g, rnd) => {
    const W = 512;
    g.fillStyle = "#5fb043";
    g.fillRect(0, 0, W, W);
    // manchas grandes de luz y sombra
    for (let i = 0; i < 26; i++) {
      const x = rnd() * W,
        y = rnd() * W,
        r = 40 + rnd() * 90;
      const claro = rnd() < 0.5;
      envolver(W, W, x, y, r, (X, Y) => {
        const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
        gr.addColorStop(0, claro ? "rgba(170,230,90,0.35)" : "rgba(40,120,40,0.3)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(X - r, Y - r, r * 2, r * 2);
      });
    }
    // miles de hojitas
    const colores = ["#3a8c2a", "#4a9f32", "#62b83f", "#7cc94c", "#94d65a", "#52a838", "#a8de6a"];
    g.lineCap = "round";
    for (let i = 0; i < 9000; i++) {
      const x = rnd() * W,
        y = rnd() * W;
      const largo = 5 + rnd() * 9;
      const ang = -Math.PI / 2 + (rnd() - 0.5) * 1.1;
      g.strokeStyle = colores[Math.floor(rnd() * colores.length)];
      g.lineWidth = 1.2 + rnd() * 1.6;
      envolver(W, W, x, y, largo, (X, Y) => {
        g.beginPath();
        g.moveTo(X, Y);
        g.quadraticCurveTo(X + Math.cos(ang) * largo * 0.5 + (rnd() - 0.5) * 3, Y + Math.sin(ang) * largo * 0.5, X + Math.cos(ang) * largo, Y + Math.sin(ang) * largo);
        g.stroke();
      });
    }
    // puntitos de flores muy chiquitas
    for (let i = 0; i < 160; i++) {
      const x = rnd() * W,
        y = rnd() * W;
      g.fillStyle = ["#ffffff", "#fff3a0", "#ffc2dc", "#d8c8ff"][Math.floor(rnd() * 4)];
      envolver(W, W, x, y, 3, (X, Y) => {
        g.beginPath();
        g.arc(X, Y, 1.4 + rnd() * 1.2, 0, Math.PI * 2);
        g.fill();
      });
    }
  });
}

/**
 * Roca de la panza de las islas (512×512): piedras redondeadas apiladas en capas, más oscuras hacia abajo,
 * (el musgo verde de arriba lo ponen los colores de vértice de la isla).
 */
export function texRoca(): THREE.CanvasTexture {
  return crear("roca", 512, 512, (g, rnd) => pintarRoca(g, rnd, true));
}
/** La misma roca en gris (para el relieve). */
export function texRocaRelieve(): THREE.CanvasTexture {
  return crear("roca-relieve", 512, 512, (g, rnd) => pintarRoca(g, rnd, false), false);
}
function pintarRoca(g: CanvasRenderingContext2D, rnd: () => number, color: boolean) {
  const W = 512;
  g.fillStyle = color ? "#6f6070" : "#303030";
  g.fillRect(0, 0, W, W);
  // capas de piedras: filas de óvalos de alto variable
  let y = 0;
  const tonos = color ? ["#b8a49a", "#a8948f", "#c4b3a8", "#9c8a88", "#b09c9c", "#c9b8ad"] : ["#c8c8c8", "#b8b8b8", "#d4d4d4", "#aaaaaa"];
  while (y < W) {
    const alto = 34 + rnd() * 40;
    let x = rnd() * 40;
    while (x < W + 60) {
      const ancho = 40 + rnd() * 70;
      const cx = x + ancho / 2,
        cy = y + alto / 2;
      envolver(W, W, cx, cy, ancho, (X, Y) => {
        // piedra con luz arriba y sombra abajo
        const gr = g.createLinearGradient(0, Y - alto / 2, 0, Y + alto / 2);
        const base = tonos[Math.floor(rnd() * tonos.length)];
        gr.addColorStop(0, color ? "#e2d4c8" : "#f0f0f0");
        gr.addColorStop(0.35, base);
        gr.addColorStop(1, color ? "#6e5d68" : "#505050");
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(X, Y, ancho / 2 - 2, alto / 2 - 2, (rnd() - 0.5) * 0.2, 0, Math.PI * 2);
        g.fill();
        // grietitas
        g.strokeStyle = color ? "rgba(70,55,70,0.35)" : "rgba(40,40,40,0.4)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(X - ancho * 0.2, Y - alto * 0.1);
        g.lineTo(X + ancho * (rnd() - 0.5) * 0.3, Y + alto * 0.15);
        g.stroke();
      });
      x += ancho - 4;
    }
    y += alto - 3;
  }
}

/** Bolitas de hojas para copas y arbustos (gris: el color lo pone el material). */
export function texFollaje(): THREE.CanvasTexture {
  return crear("follaje", 256, 256, (g, rnd) => {
    const W = 256;
    g.fillStyle = "#dadada";
    g.fillRect(0, 0, W, W);
    for (let i = 0; i < 520; i++) {
      const x = rnd() * W,
        y = rnd() * W,
        r = 5 + rnd() * 11;
      envolver(W, W, x, y, r, (X, Y) => {
        const gr = g.createRadialGradient(X - r * 0.3, Y - r * 0.35, 0, X, Y, r);
        gr.addColorStop(0, "#ffffff");
        gr.addColorStop(0.6, "#e8e8e8");
        gr.addColorStop(1, "#a4a4a4");
        g.fillStyle = gr;
        g.beginPath();
        g.arc(X, Y, r, 0, Math.PI * 2);
        g.fill();
      });
    }
  });
}

/** Corteza: vetas verticales. */
export function texCorteza(): THREE.CanvasTexture {
  return crear("corteza", 128, 256, (g, rnd) => {
    g.fillStyle = "#8a5a3e";
    g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 60; i++) {
      const x = rnd() * 128;
      g.strokeStyle = rnd() < 0.5 ? "rgba(60,35,25,0.55)" : "rgba(180,130,95,0.45)";
      g.lineWidth = 1 + rnd() * 3;
      envolver(128, 256, x, 0, 6, (X) => {
        g.beginPath();
        g.moveTo(X, 0);
        g.bezierCurveTo(X + (rnd() - 0.5) * 10, 90, X + (rnd() - 0.5) * 10, 170, X, 256);
        g.stroke();
      });
    }
  });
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

/** Tejas en escamas (techos de las casitas), en gris: el color lo pone el material. */
export function texTejas(): THREE.CanvasTexture {
  return crear("tejas", 256, 256, (g) => {
    g.fillStyle = "#9a9a9a";
    g.fillRect(0, 0, 256, 256);
    const fila = 32,
      ancho = 32;
    for (let y = -fila; y < 256 + fila; y += fila * 0.62) {
      const des = Math.round(y / (fila * 0.62)) % 2 ? ancho / 2 : 0;
      for (let x = -ancho; x < 256 + ancho; x += ancho) {
        const cx = x + des + ancho / 2;
        const gr = g.createLinearGradient(0, y, 0, y + fila);
        gr.addColorStop(0, "#f4f4f4");
        gr.addColorStop(0.7, "#d6d6d6");
        gr.addColorStop(1, "#8c8c8c");
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(cx - ancho / 2, y);
        g.lineTo(cx + ancho / 2, y);
        g.lineTo(cx + ancho / 2, y + fila * 0.55);
        g.arc(cx, y + fila * 0.55, ancho / 2, 0, Math.PI);
        g.closePath();
        g.fill();
        g.strokeStyle = "rgba(60,60,60,0.35)";
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
  });
}

/** Estuco suave (paredes): manchitas y grumos muy leves. */
export function texEstuco(): THREE.CanvasTexture {
  return crear("estuco", 256, 256, (g, rnd) => {
    g.fillStyle = "#f2f2f2";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * 256,
        y = rnd() * 256,
        r = 1 + rnd() * 4;
      g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.6)" : "rgba(225,220,215,0.3)";
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  });
}
