/**
 * Copia de clase3d/src/cara.ts para el juego (a media resolución: en el juego Cinnabot se ve chico y
 * redibujar la cara a 1024 px en cada cuadro cuesta). Si cambias la cara allá, tráela también aquí.
 *
 * La cara de Cinnabot: se dibuja en un canvas que va de textura en la pantalla del visor.
 * Ojos, boca, mejillas y efectos (puntos de "pensando", "?", chispitas) con las mismas expresiones de la página.
 * Medidas sacadas del logo: el visor es una píldora y los ojos/boca van donde están en el SVG.
 */
import * as THREE from "three";

// (el juego agrega «dormido» y «guino»: no están en clase3d)
export type Expresion = "neutral" | "feliz" | "explica" | "piensa" | "confundido" | "sorprendido" | "celebra" | "preocupado" | "dormido" | "guino";
export const EXPRESIONES: Expresion[] = ["feliz", "explica", "piensa", "confundido", "sorprendido", "celebra", "preocupado"];

const W = 1024;
const H = 450;
const CIAN = "#7ff3ff";
const FONDO_A = "#1b2a52";
const FONDO_B = "#101a38";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export class Cara {
  readonly canvas = document.createElement("canvas");
  readonly textura: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  expresion: Expresion = "neutral";
  boca = 0; // 0..1 (nivel de voz)
  mirarX = 0; // -1..1
  mirarY = 0;
  private bocaSuave = 0;
  private mx = 0;
  private my = 0;
  private parpadeo = 0; // 0 abierto · 1 cerrado
  private proximoParpadeo = 2;
  private t = 0;
  // cada rasgo se mezcla suave entre expresiones
  private k = { feliz: 0, sorpresa: 0, triste: 0, confuso: 0, piensa: 0, sonrisa: 0, rubor: 0, chispas: 0, dormido: 0, guino: 0 };

  constructor() {
    this.canvas.width = W / 2;
    this.canvas.height = H / 2;
    this.ctx = this.canvas.getContext("2d")!;
    this.textura = new THREE.CanvasTexture(this.canvas);
    this.textura.colorSpace = THREE.SRGBColorSpace;
    this.textura.flipY = false; // el modelo (glTF) tiene la coordenada V hacia abajo: sin esto la cara sale al revés
    this.textura.anisotropy = 8;
  }

  actualizar(dt: number) {
    this.t += dt;
    const e = this.expresion;
    const meta = {
      feliz: e === "feliz" || e === "celebra" ? 1 : 0,
      sorpresa: e === "sorprendido" ? 1 : 0,
      triste: e === "preocupado" ? 1 : 0,
      confuso: e === "confundido" ? 1 : 0,
      piensa: e === "piensa" ? 1 : 0,
      sonrisa: e === "feliz" || e === "celebra" || e === "explica" ? 1 : e === "neutral" ? 0.45 : 0,
      rubor: e === "feliz" || e === "celebra" ? 1 : e === "explica" ? 0.5 : 0.25,
      chispas: e === "celebra" ? 1 : 0,
      dormido: e === "dormido" ? 1 : 0,
      guino: e === "guino" ? 1 : 0,
    };
    const f = 1 - Math.exp(-dt * 9);
    for (const key of Object.keys(this.k) as (keyof Cara["k"])[]) this.k[key] = lerp(this.k[key], meta[key], f);
    this.bocaSuave = lerp(this.bocaSuave, this.boca, 1 - Math.exp(-dt * 22));
    const lx = this.k.piensa > 0.5 ? 0.55 + Math.sin(this.t * 0.9) * 0.2 : this.mirarX;
    const ly = this.k.piensa > 0.5 ? -0.55 : this.mirarY;
    this.mx = lerp(this.mx, lx, 1 - Math.exp(-dt * 7));
    this.my = lerp(this.my, ly, 1 - Math.exp(-dt * 7));
    // parpadeo
    this.proximoParpadeo -= dt;
    if (this.proximoParpadeo <= 0) {
      this.parpadeo += dt * 14;
      if (this.parpadeo >= 2) {
        this.parpadeo = 0;
        this.proximoParpadeo = 2 + Math.random() * 3.5;
      }
    }
    this.dibujar();
    this.textura.needsUpdate = true;
  }

  private dibujar() {
    const c = this.ctx;
    const k = this.k;
    c.setTransform(0.5, 0, 0, 0.5, 0, 0); // se dibuja en medidas de 1024 px sobre un canvas de 512
    // fondo de pantalla: degradado, brillo y líneas finas
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, FONDO_A);
    g.addColorStop(1, FONDO_B);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.05;
    c.fillStyle = "#9fd8ff";
    for (let y = (this.t * 30) % 6; y < H; y += 6) c.fillRect(0, y, W, 1.5);
    c.globalAlpha = 1;
    const rg = c.createRadialGradient(W * 0.3, H * 0.15, 10, W * 0.3, H * 0.15, W * 0.6);
    rg.addColorStop(0, "rgba(160,210,255,.12)");
    rg.addColorStop(1, "rgba(160,210,255,0)");
    c.fillStyle = rg;
    c.fillRect(0, 0, W, H);

    const ox = this.mx * 34;
    const oy = this.my * 26;
    const ojoY = H * 0.47 + oy;
    const ojos = [W * 0.27 + ox, W * 0.73 + ox];
    const parp = this.parpadeo <= 1 ? this.parpadeo : 2 - this.parpadeo;

    c.shadowColor = CIAN;
    c.shadowBlur = 28;
    c.strokeStyle = CIAN;
    c.fillStyle = CIAN;
    c.lineCap = "round";
    c.lineJoin = "round";

    ojos.forEach((x, i) => {
      const lado = i === 0 ? -1 : 1;
      if (k.dormido > 0.5 || (k.guino > 0.5 && i === 1)) {
        // ojos cerrados: una curvita hacia abajo
        c.lineWidth = 22;
        c.beginPath();
        c.moveTo(x - 44, ojoY);
        c.quadraticCurveTo(x, ojoY + 40, x + 44, ojoY);
        c.stroke();
        return;
      }
      if (k.feliz > 0.5) {
        // ojos felices: arcos ^ ^
        c.lineWidth = 26;
        c.beginPath();
        c.moveTo(x - 46, ojoY + 18);
        c.quadraticCurveTo(x, ojoY - 62, x + 46, ojoY + 18);
        c.stroke();
        return;
      }
      let w = 72 * (1 + k.sorpresa * 0.35);
      let h = 140 * (1 + k.sorpresa * 0.25) * (1 - parp * 0.92);
      if (k.confuso > 0.5 && i === 1) h *= 0.6; // un ojo más chico: «¿eh?»
      c.save();
      c.translate(x, ojoY);
      if (k.triste > 0.1) c.rotate(lado * -0.22 * k.triste);
      redondo(c, -w / 2, -h / 2, w, Math.max(10, h), Math.min(w, Math.max(10, h)) / 2);
      c.fill();
      // brillito
      c.shadowBlur = 0;
      c.fillStyle = "rgba(255,255,255,.75)";
      if (h > 50) {
        c.beginPath();
        c.ellipse(-w * 0.16, -h * 0.22, w * 0.13, h * 0.1, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      c.fillStyle = CIAN;
      c.shadowBlur = 28;
      // cejas de preocupación
      if (k.triste > 0.3) {
        c.lineWidth = 14;
        c.beginPath();
        c.moveTo(x - lado * 50, ojoY - 104);
        c.lineTo(x + lado * 30, ojoY - 82);
        c.stroke();
      }
    });

    // boca
    const bx = W / 2 + ox * 0.6;
    const by = H * 0.74 + oy * 0.5;
    const abre = Math.min(1, this.bocaSuave * 1.35);
    c.lineWidth = 18;
    if (abre > 0.06 || k.sorpresa > 0.5) {
      // hablando (o sorprendido): boca abierta con lengüita
      const ah = k.sorpresa > 0.5 ? 64 : 14 + abre * 70;
      const aw = k.sorpresa > 0.5 ? 54 : 58 + abre * 26 + k.sonrisa * 14;
      c.beginPath();
      c.ellipse(bx, by, aw / 2 + 4, ah / 2 + 4, 0, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = "#0b1430";
      c.beginPath();
      c.ellipse(bx, by, aw / 2 - 6, Math.max(2, ah / 2 - 6), 0, 0, Math.PI * 2);
      c.fill();
      if (ah > 36) {
        c.fillStyle = "#ff8fb8";
        c.beginPath();
        c.ellipse(bx, by + ah * 0.22, aw * 0.28, ah * 0.16, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = CIAN;
      c.shadowBlur = 28;
    } else if (k.dormido > 0.5) {
      c.beginPath();
      c.ellipse(bx, by + 6, 16, 12 + Math.sin(this.t * 2) * 4, 0, 0, Math.PI * 2);
      c.stroke();
    } else if (k.confuso > 0.5) {
      c.beginPath();
      for (let i = 0; i <= 4; i++) {
        const x = bx - 64 + i * 32;
        if (i === 0) c.moveTo(x, by);
        else c.quadraticCurveTo(x - 16, by + (i % 2 ? -22 : 22), x, by);
      }
      c.stroke();
    } else if (k.triste > 0.5) {
      c.beginPath();
      c.moveTo(bx - 56, by + 22);
      c.quadraticCurveTo(bx, by - 26, bx + 56, by + 22);
      c.stroke();
    } else if (k.sonrisa > 0.6) {
      c.beginPath();
      c.moveTo(bx - 70, by - 12);
      c.quadraticCurveTo(bx, by + 62 * k.sonrisa, bx + 70, by - 12);
      c.stroke();
    } else {
      // la boquita "w" del logo
      c.beginPath();
      c.moveTo(bx - 56, by - 14);
      c.bezierCurveTo(bx - 56, by + 30, bx - 8, by + 26, bx, by - 4);
      c.bezierCurveTo(bx + 8, by + 26, bx + 56, by + 30, bx + 56, by - 14);
      c.stroke();
    }
    c.shadowBlur = 0;

    // mejillas
    if (k.rubor > 0.05) {
      c.fillStyle = `rgba(255,150,200,${0.55 * k.rubor})`;
      for (const x of [W * 0.13, W * 0.87]) {
        c.beginPath();
        c.ellipse(x + ox * 0.5, H * 0.72, 50, 22, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
    // pensando: puntitos que suben
    if (k.piensa > 0.3) {
      c.fillStyle = `rgba(127,243,255,${k.piensa})`;
      for (let i = 0; i < 3; i++) {
        const a = Math.max(0, Math.sin(this.t * 4 - i * 0.8));
        c.beginPath();
        c.arc(W * 0.86 + i * 34, H * 0.3 - i * 26 - a * 8, 9 + i * 4, 0, Math.PI * 2);
        c.fill();
      }
    }
    if (k.dormido > 0.3) {
      c.fillStyle = `rgba(127,243,255,${k.dormido})`;
      for (let i = 0; i < 3; i++) {
        const a = (this.t * 0.6 + i / 3) % 1;
        c.globalAlpha = k.dormido * Math.sin(a * Math.PI);
        c.font = `900 ${50 + i * 14}px system-ui, sans-serif`;
        c.fillText("z", W * 0.8 + a * 90, H * 0.45 - a * 150);
      }
      c.globalAlpha = 1;
    }
    if (k.confuso > 0.3) {
      c.fillStyle = `rgba(127,243,255,${k.confuso})`;
      c.font = "900 120px system-ui, sans-serif";
      c.fillText("?", W * 0.86, H * 0.42 + Math.sin(this.t * 3) * 6);
    }
    if (k.chispas > 0.2) {
      for (let i = 0; i < 6; i++) {
        const a = (this.t * 1.5 + i) % 1;
        c.fillStyle = ["#ffd27a", "#ff9fd0", "#7ee8ff"][i % 3];
        c.globalAlpha = k.chispas * (1 - a);
        estrella(c, W * (0.08 + (i * 0.17) % 0.85), H * (0.85 - a * 0.7), 10 + (i % 3) * 5);
      }
      c.globalAlpha = 1;
    }
  }
}

function redondo(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function estrella(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rr = i % 2 ? r * 0.35 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
}
