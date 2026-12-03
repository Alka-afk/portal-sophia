/**
 * Música del juego con instrumentos de verdad: notas grabadas (piano, flauta, clarinete, xilófono,
 * contrabajo, arpa, violín, chelo, corno y trompeta; ver publico/musica/CREDITOS.md) que un sampler propio
 * afina y toca, con reverb de sala y un compresor suave.
 *
 * Las canciones son originales y se programan compás por compás:
 *  - «Pradera Pompón»: jazz juguetón con swing en Re mayor (contrabajo caminando, piano que acompaña,
 *    flauta y clarinete con la melodía, xilófono, arpa y violines).
 *  - «Capitán Trueno»: orquesta en re menor, rápida y dramática (chelos insistentes, cornos, trompetas y
 *    timbales).
 *  - «¡Victoria!»: fanfarria corta al rescatar a un amigo.
 */

export type NombreCancion = "pradera" | "jefe" | "victoria" | "silencio";

const INDICE = {
  piano: ["C2", "Ds2", "Fs2", "A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4", "C5", "Ds5", "Fs5", "A5", "C6"],
  flauta: ["A4", "A5", "A6", "C4", "C5", "C6", "C7", "E4", "E5", "E6"],
  clarinete: ["As3", "As4", "As5", "D3", "D4", "D5", "D6", "F3", "F4", "F5", "Fs6"],
  xilofono: ["C5", "C6", "C7", "C8", "G4", "G5", "G6", "G7"],
  contrabajo: ["A2", "As1", "B3", "C2", "Cs3", "D2", "E2", "E3", "Fs1", "Fs2", "G1", "Gs2", "Gs3"],
  arpa: ["B1", "D2", "F2", "A2", "C3", "E3", "G3", "B3", "D4", "F4", "A4", "C5", "E5", "G5", "B5", "D6"],
  violin: ["A3", "A4", "A5", "A6", "C4", "C5", "C6", "C7", "E4", "E5", "E6", "G3", "G4", "G5", "G6"],
  chelo: ["C2", "Ds2", "A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4"],
  corno: ["A1", "A3", "C2", "C4", "D3", "D5", "Ds2", "F3", "F5", "G2"],
  trompeta: ["A3", "A5", "As3", "C3", "C6", "D5", "Ds4", "F3", "F4", "F5", "G4"],
} as const;
export type Instrumento = keyof typeof INDICE;

const NOTAS: Record<string, number> = { C: 0, Cs: 1, D: 2, Ds: 3, E: 4, F: 5, Fs: 6, G: 7, Gs: 8, A: 9, As: 10, B: 11 };
/** «Fs4» → 66 (MIDI). */
export function midiDe(nombre: string): number {
  const m = /^([A-G]s?)(-?\d)$/.exec(nombre)!;
  return NOTAS[m[1]] + (Number(m[2]) + 1) * 12;
}
/** Las mp3 traen ~28 ms de relleno del codificador al principio: se saltan. */
const RELLENO = 0.026;

interface Muestra {
  midi: number;
  buf: AudioBuffer;
}
interface OpcNota {
  ataque?: number;
  liberar?: number;
  pan?: number;
  /** Cuánto va a la reverb (0..1). */
  rev?: number;
}

export class Orquesta {
  private muestras = new Map<Instrumento, Muestra[]>();
  private seco: GainNode;
  private humedo: GainNode;
  listo = false;

  constructor(
    private ctx: AudioContext,
    salida: AudioNode,
  ) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;
    comp.connect(salida);
    this.seco = ctx.createGain();
    this.seco.connect(comp);
    const reverb = ctx.createConvolver();
    reverb.buffer = this.impulso(2.4);
    this.humedo = ctx.createGain();
    this.humedo.gain.value = 0.5;
    this.humedo.connect(reverb).connect(comp);
  }

  /** Respuesta de sala sintética: ruido estéreo que se apaga en exponencial (con un poco de pre-demora). */
  private impulso(seg: number): AudioBuffer {
    const sr = this.ctx.sampleRate;
    const n = Math.floor(sr * seg);
    const b = this.ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] = t < 0.015 ? 0 : (Math.random() * 2 - 1) * Math.pow(1 - t / seg, 3.2) * (t < 0.06 ? t / 0.06 : 1);
      }
    }
    return b;
  }

  async cargar(base: string, instrumentos: Instrumento[] = Object.keys(INDICE) as Instrumento[]) {
    await Promise.all(
      instrumentos.map(async (inst) => {
        const lista = await Promise.all(
          INDICE[inst].map(async (n) => {
            try {
              const r = await fetch(`${base}musica/${inst}/${n}.mp3`);
              const buf = await this.ctx.decodeAudioData(await r.arrayBuffer());
              return { midi: midiDe(n), buf };
            } catch {
              return null;
            }
          }),
        );
        this.muestras.set(
          inst,
          lista.filter((x): x is Muestra => !!x).sort((a, b) => a.midi - b.midi),
        );
      }),
    );
    this.listo = true;
  }

  /** Toca una nota: busca la muestra más cercana y la afina. `t` en tiempo del AudioContext. */
  nota(inst: Instrumento, midi: number, t: number, dur: number, vol = 0.7, o: OpcNota = {}) {
    const lista = this.muestras.get(inst);
    if (!lista?.length) return;
    let m = lista[0];
    for (const x of lista) if (Math.abs(x.midi - midi) < Math.abs(m.midi - midi)) m = x;
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = m.buf;
    src.playbackRate.value = Math.pow(2, (midi - m.midi) / 12);
    const g = c.createGain();
    const ataque = o.ataque ?? 0.005;
    const liberar = o.liberar ?? 0.25;
    const fin = t + Math.max(0.05, dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + ataque);
    g.gain.setValueAtTime(vol, fin);
    g.gain.exponentialRampToValueAtTime(0.0001, fin + liberar);
    let nodo: AudioNode = g;
    if (o.pan) {
      const p = c.createStereoPanner();
      p.pan.value = o.pan;
      g.connect(p);
      nodo = p;
    }
    src.connect(g);
    nodo.connect(this.seco);
    const r = c.createGain();
    r.gain.value = o.rev ?? 0.35;
    nodo.connect(r).connect(this.humedo);
    src.start(t, RELLENO);
    src.stop(fin + liberar + 0.05);
  }

  /* ---- percusión sintetizada (suave, para que no suene a chiptune) ---- */
  private ruido: AudioBuffer | null = null;
  private ruidoBuf() {
    if (this.ruido) return this.ruido;
    const n = this.ctx.sampleRate;
    this.ruido = this.ctx.createBuffer(1, n, n);
    const d = this.ruido.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return this.ruido;
  }
  /** Escobilla / shaker: ruido filtrado muy corto. */
  escobilla(t: number, vol: number, largo = 0.07, brillo = 6000) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.ruidoBuf();
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = brillo;
    f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + largo);
    s.connect(f).connect(g).connect(this.seco);
    s.start(t, Math.random() * 0.5);
    s.stop(t + largo + 0.02);
  }
  /** Bombo o timbal: seno que baja de tono. */
  tambor(t: number, vol: number, f0 = 110, f1 = 48, largo = 0.35) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + largo * 0.6);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + largo);
    o.connect(g).connect(this.seco);
    const r = c.createGain();
    r.gain.value = 0.25;
    g.connect(r).connect(this.humedo);
    o.start(t);
    o.stop(t + largo + 0.02);
  }
}

/* =================================================================================== */
/*                                     CANCIONES                                         */
/* =================================================================================== */

interface Contexto {
  o: Orquesta;
  /** Inicio del compás (segundos del AudioContext). */
  t0: number;
  /** Duración de una negra. */
  negra: number;
  /** Número de compás dentro de la canción. */
  c: number;
}
export interface Cancion {
  bpm: number;
  compases: number;
  /** Programa un compás completo. */
  compas(x: Contexto): void;
  /** Si es false, suena una sola vez. */
  bucle: boolean;
}

const humano = (v: number) => v * (0.88 + Math.random() * 0.2);
const flojo = () => (Math.random() - 0.5) * 0.012;

/* ------------------------------ Pradera Pompón ------------------------------ */
// Acordes (voces de piano, sin la fundamental: la toca el contrabajo)
const VOCES: Record<string, { raiz: number; voces: number[]; tonos: number[] }> = {
  Dmaj7: { raiz: 38, voces: [54, 57, 61, 64], tonos: [0, 4, 7, 11] },
  Bm7: { raiz: 35, voces: [57, 62, 64, 66], tonos: [0, 3, 7, 10] },
  Em7: { raiz: 40, voces: [55, 59, 62, 66], tonos: [0, 3, 7, 10] },
  A7: { raiz: 33, voces: [55, 59, 61, 66], tonos: [0, 4, 7, 10] },
  B7: { raiz: 35, voces: [57, 63, 66, 68], tonos: [0, 4, 7, 10] },
  Gmaj7: { raiz: 31, voces: [54, 59, 62, 64], tonos: [0, 4, 7, 11] },
  Fsm7: { raiz: 30, voces: [57, 61, 64, 68], tonos: [0, 3, 7, 10] },
  Gm6: { raiz: 31, voces: [55, 58, 62, 64], tonos: [0, 3, 7, 9] },
};
// [acorde, negras] por compás
const ARMONIA: [string, number][][] = [
  [["Dmaj7", 4]],
  [["Bm7", 4]],
  [["Em7", 4]],
  [["A7", 4]],
  [["Dmaj7", 4]],
  [["B7", 4]],
  [
    ["Em7", 2],
    ["A7", 2],
  ],
  [["Dmaj7", 4]],
  [["Gmaj7", 4]],
  [["Fsm7", 4]],
  [["Em7", 4]],
  [["A7", 4]],
  [["Gmaj7", 4]],
  [["Gm6", 4]],
  [
    ["Fsm7", 2],
    ["B7", 2],
  ],
  [
    ["Em7", 2],
    ["A7", 2],
  ],
];
// melodía en corcheas (0 = silencio): A con flauta, B con clarinete y luego flauta + xilófono
const MELODIA = [
  [78, 0, 81, 0, 78, 76, 74, 0],
  [71, 0, 74, 0, 78, 0, 76, 0],
  [79, 0, 78, 76, 0, 74, 76, 0],
  [73, 0, 0, 0, 69, 0, 0, 0],
  [78, 0, 81, 0, 86, 0, 85, 0],
  [83, 0, 81, 0, 78, 0, 75, 0],
  [76, 0, 79, 0, 73, 0, 76, 0],
  [74, 0, 0, 0, 0, 0, 0, 0],
  [71, 0, 0, 74, 0, 78, 0, 0],
  [76, 0, 0, 73, 0, 69, 0, 0],
  [67, 0, 71, 0, 74, 0, 76, 0],
  [79, 0, 0, 76, 0, 73, 0, 0],
  [83, 0, 81, 0, 79, 0, 78, 0],
  [82, 0, 81, 0, 79, 0, 76, 0],
  [78, 0, 76, 0, 75, 0, 78, 0],
  [76, 0, 0, 0, 73, 0, 69, 0],
];
/** Posición de una corchea con swing (la de contratiempo llega un poco tarde). */
const corchea = (paso: number, negra: number) => Math.floor(paso / 2) * negra + (paso % 2 ? negra * 0.64 : 0);

const PRADERA: Cancion = {
  bpm: 112,
  compases: 16,
  bucle: true,
  compas({ o, t0, negra, c }) {
    const seccionB = c >= 8;
    // ---- contrabajo caminando ----
    let beat = 0;
    const segmentos = ARMONIA[c];
    const siguiente = ARMONIA[(c + 1) % 16][0][0];
    segmentos.forEach(([nombre, negras], si) => {
      const v = VOCES[nombre];
      const prox = si + 1 < segmentos.length ? VOCES[segmentos[si + 1][0]] : VOCES[siguiente];
      let r = v.raiz;
      if (r < 31) r += 12;
      const camino = negras === 4 ? [r, r + v.tonos[1], r + v.tonos[2], 0] : [r, 0];
      // última negra: nota de paso cromática hacia la próxima fundamental
      let pr = prox.raiz;
      if (pr < 31) pr += 12;
      camino[camino.length - 1] = pr + (pr > r ? -1 : 1);
      camino.forEach((n, k) => o.nota("contrabajo", n, t0 + (beat + k) * negra + flojo(), negra * 0.9, humano(0.62), { liberar: 0.12, rev: 0.2 }));
      // ---- piano: «Charleston» (1 y la «y» del 2) en A; notas largas en B ----
      const tPiano = t0 + beat * negra;
      if (!seccionB) {
        v.voces.forEach((n) => o.nota("piano", n, tPiano + flojo(), negra * 0.55, humano(0.26), { pan: -0.2, rev: 0.3 }));
        if (negras === 4) v.voces.forEach((n) => o.nota("piano", n, tPiano + negra * 1.64 + flojo(), negra * 1.2, humano(0.22), { pan: -0.2, rev: 0.3 }));
      } else {
        v.voces.forEach((n, k) => o.nota("piano", n, tPiano + k * 0.025, negra * negras * 0.95, humano(0.2), { pan: -0.2, rev: 0.4, liberar: 0.5 }));
        // violines de fondo
        o.nota("violin", v.voces[3] + 12, tPiano, negra * negras, 0.12, { ataque: 0.35, liberar: 0.6, pan: 0.3, rev: 0.6 });
        o.nota("violin", v.voces[1] + 12, tPiano, negra * negras, 0.1, { ataque: 0.35, liberar: 0.6, pan: 0.35, rev: 0.6 });
      }
      beat += negras;
    });
    // ---- melodía ----
    const mel = MELODIA[c];
    const inst = c < 8 ? "flauta" : c < 12 ? "clarinete" : "flauta";
    mel.forEach((n, k) => {
      if (!n) return;
      let largo = 1;
      while (k + largo < 8 && !mel[k + largo]) largo++;
      const t = t0 + corchea(k, negra) + flojo();
      const dur = Math.min(corchea(k + largo, negra) - corchea(k, negra), negra * 3) * 0.92;
      o.nota(inst, n, t, dur, humano(inst === "clarinete" ? 0.5 : 0.42), { pan: 0.15, rev: 0.4, liberar: 0.2 });
      if (c >= 12) o.nota("xilofono", n + 12, t, 0.3, humano(0.22), { pan: 0.35, rev: 0.4 });
    });
    // xilófono que contesta en los silencios de la sección A
    if (!seccionB && (c === 1 || c === 5)) [86, 88, 90, 93].forEach((n, k) => o.nota("xilofono", n - 12, t0 + negra * 2 + corchea(k, negra * 0.5), 0.25, humano(0.18), { pan: 0.4 }));
    // ---- arpa: glissando al cerrar cada frase ----
    if (c === 7 || c === 15) {
      const esc = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86];
      esc.forEach((n, k) => o.nota("arpa", n, t0 + negra * 2 + k * (negra * 2) / esc.length, 1.2, 0.2 + k * 0.012, { pan: -0.35, rev: 0.6 }));
    }
    // ---- batería suavecita: escobillas con swing, bombo en 1 y 3 ----
    for (let k = 0; k < 8; k++) o.escobilla(t0 + corchea(k, negra), k % 2 ? 0.04 : 0.06, k % 2 ? 0.05 : 0.09);
    o.tambor(t0, 0.2, 95, 45, 0.3);
    o.tambor(t0 + negra * 2, 0.15, 95, 45, 0.3);
    o.escobilla(t0 + negra, 0.1, 0.16, 2500);
    o.escobilla(t0 + negra * 3, 0.1, 0.16, 2500);
  },
};

/* ------------------------------ Capitán Trueno ------------------------------ */
const JEFE_RAICES = [38, 38, 34, 36, 38, 38, 31, 33]; // Rem Rem Sib Do Rem Rem Solm La
const JEFE_ACORDES: number[][] = [
  [62, 65, 69],
  [62, 65, 69],
  [62, 65, 70],
  [64, 67, 72],
  [62, 65, 69],
  [62, 65, 69],
  [62, 67, 70],
  [61, 64, 69],
];
// melodía de cornos: [nota, negras]
const JEFE_MELODIA: [number, number][][] = [
  [
    [62, 2],
    [65, 1],
    [64, 1],
  ],
  [
    [62, 3],
    [57, 1],
  ],
  [
    [58, 2],
    [62, 2],
  ],
  [
    [60, 2],
    [64, 2],
  ],
  [
    [65, 2],
    [69, 1],
    [67, 1],
  ],
  [
    [65, 2],
    [64, 2],
  ],
  [
    [62, 2],
    [67, 2],
  ],
  [[61, 4]],
];
const JEFE: Cancion = {
  bpm: 144,
  compases: 8,
  bucle: true,
  compas({ o, t0, negra, c }) {
    const r = JEFE_RAICES[c];
    // chelos insistentes en corcheas
    const patron = [0, 0, 12, 0, 7, 0, 10, 7];
    patron.forEach((d, k) => o.nota("chelo", r + 12 + d, t0 + k * negra * 0.5, negra * 0.32, humano(0.45), { liberar: 0.08, pan: -0.3, rev: 0.25 }));
    // contrabajo en blancas
    o.nota("contrabajo", r < 31 ? r + 12 : r, t0, negra * 1.9, 0.6, { rev: 0.2 });
    o.nota("contrabajo", r < 31 ? r + 12 : r, t0 + negra * 2, negra * 1.9, 0.55, { rev: 0.2 });
    // cornos con la melodía (y una octava abajo)
    let b = 0;
    for (const [n, negras] of JEFE_MELODIA[c]) {
      o.nota("corno", n, t0 + b * negra, negras * negra * 0.95, humano(0.5), { ataque: 0.04, liberar: 0.3, rev: 0.5 });
      o.nota("corno", n - 12, t0 + b * negra, negras * negra * 0.95, humano(0.32), { ataque: 0.04, liberar: 0.3, rev: 0.5, pan: -0.2 });
      b += negras;
    }
    // trompetas: golpes en la «y» del 4
    JEFE_ACORDES[c].forEach((n) => o.nota("trompeta", n + 12, t0 + negra * 3.5, negra * 0.35, humano(0.3), { pan: 0.3, rev: 0.35 }));
    // violines tensos en la segunda mitad
    if (c >= 4) o.nota("violin", JEFE_ACORDES[c][2] + 12, t0, negra * 4, 0.14, { ataque: 0.2, liberar: 0.4, pan: 0.4, rev: 0.6 });
    // timbales
    o.tambor(t0, 0.6, 120, 55, 0.5);
    o.tambor(t0 + negra * 2, 0.45, 110, 52, 0.45);
    if (c === 7) for (let k = 0; k < 8; k++) o.tambor(t0 + negra * 2 + k * negra * 0.25, 0.2 + k * 0.04, 140, 60, 0.15);
    for (let k = 0; k < 4; k++) o.escobilla(t0 + k * negra + negra * 0.5, 0.05, 0.05, 7000);
  },
};

/* ------------------------------ ¡Victoria! ------------------------------ */
const VICTORIA: Cancion = {
  bpm: 120,
  compases: 3,
  bucle: false,
  compas({ o, t0, negra, c }) {
    if (c === 0) {
      [74, 78, 81].forEach((n, k) => o.nota("trompeta", n, t0 + k * negra * 0.33, negra * 0.3, 0.5, { rev: 0.4 }));
      o.nota("trompeta", 86, t0 + negra, negra * 2.6, 0.55, { rev: 0.5, liberar: 0.5 });
      [62, 66, 69, 74].forEach((n) => o.nota("piano", n, t0 + negra, negra * 3, 0.3, { rev: 0.5 }));
      o.nota("contrabajo", 38, t0 + negra, negra * 3, 0.6);
      o.tambor(t0 + negra, 0.5, 120, 55, 0.6);
    }
    if (c === 1) {
      const esc = [62, 66, 69, 74, 78, 81, 86, 90, 93];
      esc.forEach((n, k) => o.nota("arpa", n, t0 + k * 0.07, 1.6, 0.25, { rev: 0.6 }));
      [86, 90, 93, 98].forEach((n, k) => o.nota("xilofono", n - 12, t0 + negra * 1.5 + k * 0.12, 0.4, 0.25));
    }
  },
};

export const CANCIONES: Record<Exclude<NombreCancion, "silencio">, Cancion> = { pradera: PRADERA, jefe: JEFE, victoria: VICTORIA };
