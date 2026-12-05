/**
 * Música del juego con instrumentos de verdad: notas grabadas (piano, flauta, clarinete, xilófono,
 * contrabajo, arpa, violín, chelo, corno y trompeta; ver publico/musica/CREDITOS.md) que un sampler propio
 * afina y toca, con reverb de sala y un compresor suave.
 *
 * Las canciones son originales y se programan compás por compás. Cada una tiene forma larga (varias
 * secciones) y CAMBIA en cada vuelta (otro instrumento lleva la melodía, entran contracantos, hay un
 * intermedio suave), para que no se sienta repetitiva:
 *  - «Vals de Cinnaria» (título): vals en 3/4, en Fa lidio (la cuarta alta le da el aire de cuento),
 *    con caja de música, arpa, flauta, clarinete y cuerdas.
 *  - «Rumbo al Reino Nublar» (niveles): giga en 6/8 en Re mixolidio, como de música celta: flauta,
 *    clarinete y violín, cuerdas en pizzicato, arpa y un tambor tipo bodhrán.
 *  - «Capitán Trueno» (jefes): en 7/8 (2+2+3), en mi frigio: chelos que no paran, cornos, trompetas,
 *    timbales y violines en trémolo.
 *  - «¡Victoria!»: fanfarria corta al rescatar a un amigo.
 *  - La cinemática tiene su propia música, en cuatro partes: la paz de Cinnaria, la tormenta, la caída y
 *    la esperanza (vuelve el tema de Cinnaria, ahora heroico).
 */

export type NombreCancion = "cinnaria" | "aventura" | "jefe" | "victoria" | "cinePaz" | "cineTormenta" | "cineCaida" | "cineEsperanza" | "cineGuarida" | "silencio";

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
  /** Duración de un pulso (la unidad de `bpm`: negra, o corchea en los compases de 6/8 y 7/8). */
  negra: number;
  /** Número de compás dentro de la canción. */
  c: number;
  /** Cuántas veces ya sonó entera (para variar cada vuelta). */
  vuelta: number;
}
export interface Cancion {
  /** Pulsos por minuto (de la unidad que use la canción). */
  bpm: number;
  /** Pulsos por compás (4 si no se dice). */
  tiempos?: number;
  compases: number;
  /** Programa un compás completo. */
  compas(x: Contexto): void;
  /** Si es false, suena una sola vez. */
  bucle: boolean;
}

const humano = (v: number) => v * (0.88 + Math.random() * 0.2);
const flojo = () => (Math.random() - 0.5) * 0.012;
/** Toca una melodía [nota, pulsos] (0 = silencio) desde `t0`, con pulsos de `paso` segundos. */
function frase(o: Orquesta, inst: Instrumento, notas: [number, number][], t0: number, paso: number, vol: number, op: OpcNota = {}, transp = 0) {
  let t = t0;
  for (const [n, d] of notas) {
    if (n) o.nota(inst, n + transp, t + flojo(), d * paso * 0.94, humano(vol), op);
    t += d * paso;
  }
}

/* ------------------------------ Vals de Cinnaria ------------------------------ */
// cada compás: bajo, voces del acorde y melodía en corcheas ([nota, corcheas])
interface CompasVals {
  bajo: number;
  voces: number[];
  mel: [number, number][];
}
const V = (bajo: number, voces: number[], mel: [number, number][]): CompasVals => ({ bajo, voces, mel });
const FMAJ7 = [53, 57, 60, 64],
  G_F = [55, 59, 62, 67],
  EM7 = [52, 55, 59, 62],
  AM7 = [57, 60, 64, 67],
  DM7 = [53, 57, 60, 62],
  GSUS = [55, 60, 62, 67],
  BBMAJ7 = [53, 57, 58, 62],
  GM7 = [53, 55, 58, 62],
  C7SUS = [55, 58, 60, 65],
  DM9 = [53, 57, 60, 64],
  A7 = [55, 61, 64, 67],
  C9SUS = [55, 58, 62, 65],
  DBMAJ7 = [53, 56, 60, 61],
  EBMAJ7 = [55, 58, 62, 63],
  FLID = [57, 59, 60, 64],
  CM7 = [55, 58, 60, 63],
  CSUS = [53, 55, 60, 65];
const VALS: CompasVals[] = [
  // A
  V(41, FMAJ7, [[72, 2], [69, 1], [72, 1], [77, 2]]),
  V(41, G_F, [[76, 3], [74, 1], [71, 2]]),
  V(41, FMAJ7, [[72, 2], [69, 1], [72, 1], [79, 2]]),
  V(41, G_F, [[76, 4], [74, 2]]),
  V(40, EM7, [[71, 2], [74, 1], [79, 1], [76, 2]]),
  V(45, AM7, [[72, 2], [76, 1], [81, 1], [79, 2]]),
  V(38, DM7, [[77, 3], [76, 1], [74, 1], [72, 1]]),
  V(43, GSUS, [[74, 6]]),
  // B
  V(46, BBMAJ7, [[74, 2], [77, 2], [81, 2]]),
  V(45, AM7, [[79, 3], [76, 3]]),
  V(43, GM7, [[77, 2], [74, 2], [70, 2]]),
  V(48, C7SUS, [[72, 4], [76, 2]]),
  V(46, BBMAJ7, [[77, 2], [81, 2], [84, 2]]),
  V(45, AM7, [[79, 2], [81, 1], [79, 1], [76, 2]]),
  V(38, DM9, [[77, 2], [76, 2], [74, 2]]),
  V(43, G_F.map((n) => n), [[72, 3], [71, 3]]),
  // A'
  V(41, FMAJ7, [[72, 2], [69, 1], [72, 1], [77, 2]]),
  V(41, G_F, [[76, 3], [74, 1], [71, 2]]),
  V(41, FMAJ7, [[72, 2], [69, 1], [72, 1], [79, 2]]),
  V(41, G_F, [[76, 4], [74, 2]]),
  V(40, EM7, [[71, 2], [74, 1], [79, 1], [76, 2]]),
  V(45, A7, [[73, 2], [76, 1], [81, 1], [79, 2]]),
  V(38, DM7, [[77, 2], [76, 2], [74, 2]]),
  V(48, C9SUS, [[72, 6]]),
  // C: se va lejos (Reb, Mib) y vuelve
  V(37, DBMAJ7, [[77, 3], [80, 3]]),
  V(39, EBMAJ7, [[79, 3], [82, 3]]),
  V(41, FLID, [[81, 6]]),
  V(41, FLID, [[84, 2], [83, 2], [81, 2]]),
  V(37, DBMAJ7, [[80, 3], [77, 3]]),
  V(48, CM7, [[79, 3], [75, 3]]),
  V(46, BBMAJ7, [[74, 3], [77, 3]]),
  V(48, CSUS, [[77, 3], [79, 3]]),
];

/** Un compás del vals. `cine` es la versión de la cinemática (más íntima, sin percusión). */
function compasVals({ o, t0, negra, c, vuelta }: Contexto, cine = false) {
  const k = VALS[c % VALS.length];
  const corch = negra / 2;
  const seccion = Math.floor((c % 32) / 8); // 0 A, 1 B, 2 A', 3 C
  const bajo = k.bajo < 36 ? k.bajo + 12 : k.bajo;
  // contrabajo en el 1 (y la quinta en el 3 en B y C)
  o.nota("contrabajo", bajo, t0, negra * 1.8, humano(cine ? 0.4 : 0.55), { rev: 0.3, liberar: 0.3 });
  if (seccion % 2 === 1 && !cine) o.nota("contrabajo", bajo + 7, t0 + negra * 2, negra * 0.9, humano(0.4), { rev: 0.3 });
  // arpa: arpegio que sube y baja en corcheas
  const v = k.voces;
  const arp = [v[0], v[2], v[3], v[1] + 12, v[3], v[2]];
  arp.forEach((n, i) => o.nota("arpa", n, t0 + i * corch + flojo(), corch * 2.5, humano(i === 0 ? 0.26 : 0.18), { pan: -0.3, rev: 0.55, liberar: 0.6 }));
  // cuerdas largas en B y C (y siempre en la cinemática después del compás 4)
  if (seccion === 1 || seccion === 3 || (cine && c >= 4)) {
    o.nota("violin", v[3] + 12, t0, negra * 3, 0.1, { ataque: 0.5, liberar: 0.8, pan: 0.35, rev: 0.7 });
    o.nota("violin", v[1] + 12, t0, negra * 3, 0.08, { ataque: 0.5, liberar: 0.8, pan: 0.4, rev: 0.7 });
    o.nota("chelo", v[0], t0, negra * 3, 0.12, { ataque: 0.4, liberar: 0.8, pan: -0.2, rev: 0.6 });
  }
  // melodía: cambia de instrumento cada sección y cada vuelta
  const turnos: Instrumento[][] = [
    ["flauta", "clarinete", "flauta", "violin"],
    ["clarinete", "flauta", "violin", "flauta"],
    ["xilofono", "violin", "flauta", "clarinete"],
  ];
  let inst: Instrumento = cine ? (c < 4 ? "xilofono" : "flauta") : turnos[vuelta % 3][seccion];
  const transp = inst === "clarinete" ? -12 : inst === "xilofono" ? 12 : 0;
  const vol = inst === "xilofono" ? 0.22 : inst === "violin" ? 0.28 : 0.4;
  frase(o, inst, k.mel, t0, corch, vol, { pan: 0.1, rev: 0.5, liberar: 0.35, ataque: inst === "violin" ? 0.06 : 0.01 }, transp);
  // la flauta dobla una octava arriba en la última vuelta de A'
  if (!cine && seccion === 2 && vuelta % 3 === 2) frase(o, "flauta", k.mel, t0, corch, 0.2, { pan: -0.15, rev: 0.6 }, 12);
  // caja de música: arpegio brillante en las A de la primera vuelta (y al empezar la cinemática)
  if ((seccion === 0 && vuelta % 3 === 0 && !cine) || (cine && c < 4)) [v[3] + 24, v[2] + 24, v[1] + 24].forEach((n, i) => o.nota("xilofono", n, t0 + negra * (i + 0.5), 0.4, humano(0.08), { pan: 0.45, rev: 0.6 }));
  // contracanto de chelo en A' desde la segunda vuelta
  if (!cine && seccion === 2 && vuelta > 0) o.nota("chelo", v[1], t0 + negra, negra * 2, humano(0.22), { ataque: 0.1, rev: 0.5 });
  // percusión de vals muy suave (1 abajo, 2 y 3 arriba), menos en la C
  if (!cine && seccion !== 3) {
    o.tambor(t0, 0.12, 80, 42, 0.35);
    o.escobilla(t0 + negra, 0.035, 0.08, 5000);
    o.escobilla(t0 + negra * 2, 0.03, 0.08, 5000);
  }
  // glissando de arpa al cerrar cada sección
  if (c % 8 === 7) {
    const esc = [65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
    esc.forEach((n, i) => o.nota("arpa", n, t0 + negra + (i * negra * 1.6) / esc.length, 1.4, 0.16 + i * 0.01, { pan: -0.35, rev: 0.7 }));
  }
}
const CINNARIA_VALS: Cancion = { bpm: 92, tiempos: 3, compases: 32, bucle: true, compas: (x) => compasVals(x) };
const CINE_PAZ: Cancion = { bpm: 80, tiempos: 3, compases: 16, bucle: true, compas: (x) => compasVals(x, true) };

/* ------------------------------ Rumbo al Reino Nublar (giga 6/8) ------------------------------ */
// acordes en Re mixolidio: [bajo, voces]
const AC: Record<string, [number, number[]]> = {
  D: [38, [62, 66, 69]],
  C: [36, [60, 64, 67]],
  G: [43, [59, 62, 67]],
  Am: [45, [60, 64, 69]],
  Em: [40, [59, 64, 67]],
  A: [45, [61, 64, 69]],
  A7: [45, [61, 64, 67]],
};
// por compás: acordes ([nombre, corcheas]) y melodía en corcheas (0 silencio, -1 se sostiene)
const GIGA: { ac: [string, number][]; mel: number[] }[] = [
  // A
  { ac: [["D", 6]], mel: [74, 78, 81, 81, 78, 74] },
  { ac: [["D", 6]], mel: [76, 78, 79, 81, -1, 78] },
  { ac: [["C", 6]], mel: [79, 76, 72, 76, 79, 84] },
  { ac: [["G", 6]], mel: [83, 81, 79, 74, -1, 0] },
  { ac: [["D", 6]], mel: [74, 78, 81, 86, -1, 84] },
  { ac: [["D", 6]], mel: [83, 81, 78, 81, -1, 0] },
  { ac: [["C", 3], ["G", 3]], mel: [84, 79, 76, 83, 79, 74] },
  { ac: [["D", 6]], mel: [74, -1, -1, 0, 81, 84] },
  // A2
  { ac: [["D", 6]], mel: [86, 81, 78, 81, 78, 74] },
  { ac: [["Am", 6]], mel: [76, 72, 69, 72, 76, 81] },
  { ac: [["C", 6]], mel: [79, 76, 72, 76, 79, 84] },
  { ac: [["G", 6]], mel: [83, 81, 79, 79, -1, 0] },
  { ac: [["D", 6]], mel: [74, 78, 81, 86, -1, 84] },
  { ac: [["Am", 6]], mel: [84, 81, 76, 81, -1, 0] },
  { ac: [["G", 3], ["A", 3]], mel: [83, 79, 74, 85, 81, 76] },
  { ac: [["D", 6]], mel: [74, -1, -1, 0, 0, 0] },
  // B
  { ac: [["G", 6]], mel: [86, -1, 83, 79, 83, 86] },
  { ac: [["D", 6]], mel: [86, 81, 78, 81, -1, 0] },
  { ac: [["C", 6]], mel: [84, -1, 79, 76, 79, 84] },
  { ac: [["D", 6]], mel: [86, 84, 83, 81, 78, 76] },
  { ac: [["G", 6]], mel: [79, 83, 86, 88, -1, 86] },
  { ac: [["D", 6]], mel: [86, -1, 81, 78, 81, 86] },
  { ac: [["Em", 3], ["A", 3]], mel: [83, 79, 76, 85, 81, 76] },
  { ac: [["D", 6]], mel: [74, -1, -1, -1, 0, 0] },
  // B2 (cantábile)
  { ac: [["Em", 6]], mel: [79, -1, -1, 83, -1, -1] },
  { ac: [["C", 6]], mel: [84, -1, -1, 79, -1, -1] },
  { ac: [["G", 6]], mel: [83, -1, 81, 79, -1, 74] },
  { ac: [["D", 6]], mel: [78, -1, -1, 81, -1, -1] },
  { ac: [["Em", 6]], mel: [79, -1, -1, 83, -1, -1] },
  { ac: [["C", 6]], mel: [88, -1, -1, 84, -1, -1] },
  { ac: [["A7", 6]], mel: [85, -1, 83, 81, -1, 79] },
  { ac: [["A7", 6]], mel: [76, -1, -1, 73, 76, 79] },
];
const ESCALA_D = [62, 64, 66, 67, 69, 71, 72];
/** La nota de la escala de Re mixolidio que queda una tercera abajo (para la segunda voz). */
function terceraAbajo(n: number) {
  const oct = Math.floor((n - 62) / 12);
  const base = n - oct * 12;
  let i = ESCALA_D.findIndex((x) => x >= base);
  if (i < 0) i = 0;
  const j = i - 2;
  return j >= 0 ? ESCALA_D[j] + oct * 12 : ESCALA_D[j + 7] + (oct - 1) * 12;
}
const AVENTURA: Cancion = {
  bpm: 300,
  tiempos: 6,
  compases: 32,
  bucle: true,
  compas({ o, t0, negra: corch, c, vuelta }) {
    const k = GIGA[c];
    const seccion = Math.floor(c / 8); // 0 A, 1 A2, 2 B, 3 B2
    const intermedio = vuelta % 3 === 2 && seccion === 3; // en la tercera vuelta, B2 queda suave
    // ---- bajo, arpa y pizzicato según los acordes ----
    let paso = 0;
    for (const [nombre, dur] of k.ac) {
      const [b, voces] = AC[nombre];
      const bajo = b < 36 ? b + 12 : b;
      o.nota("contrabajo", bajo, t0 + paso * corch, corch * 2.4, humano(intermedio ? 0.35 : 0.6), { liberar: 0.1, rev: 0.2 });
      if (dur === 6) o.nota("contrabajo", bajo + 7, t0 + (paso + 3) * corch, corch * 2.4, humano(0.5), { liberar: 0.1, rev: 0.2 });
      // arpa: el acorde rasgueado en el tiempo fuerte
      voces.forEach((n, i) => o.nota("arpa", n, t0 + paso * corch + i * 0.018, corch * 3, humano(0.2), { pan: -0.3, rev: 0.4 }));
      // pizzicato (violín muy corto) en los contratiempos
      if (!intermedio)
        for (let i = 0; i < dur; i++) if (i % 3) o.nota("violin", voces[(i + c) % voces.length] + 12, t0 + (paso + i) * corch, 0.06, humano(0.12), { liberar: 0.05, pan: 0.35, rev: 0.25 });
      paso += dur;
    }
    // ---- melodía: el instrumento cambia por sección y por vuelta ----
    const turnos: Instrumento[][] = [
      ["flauta", "flauta", "violin", "clarinete"],
      ["clarinete", "flauta", "flauta", "violin"],
      ["xilofono", "violin", "flauta", "clarinete"],
    ];
    const inst = turnos[vuelta % 3][seccion];
    const transp = inst === "clarinete" && seccion !== 3 ? -12 : 0;
    const vol = inst === "xilofono" ? 0.3 : inst === "violin" ? 0.3 : 0.42;
    k.mel.forEach((n, i) => {
      if (n <= 0) return;
      let largo = 1;
      while (i + largo < 6 && k.mel[i + largo] === -1) largo++;
      const t = t0 + i * corch + flojo();
      // acento en 1 y 4 (como se toca una giga)
      const acento = i % 3 === 0 ? 1.15 : 0.9;
      o.nota(inst, n + transp, t, largo * corch * 0.9, humano(vol * acento), { pan: 0.12, rev: 0.35, liberar: 0.12, ataque: inst === "violin" ? 0.03 : 0.006 });
      // segunda voz una tercera abajo (desde la segunda vuelta, en A2 y B)
      if (vuelta > 0 && (seccion === 1 || seccion === 2) && inst !== "xilofono") o.nota("clarinete", terceraAbajo(n) - 12, t, largo * corch * 0.9, humano(0.22), { pan: -0.2, rev: 0.35 });
      // eco del xilófono en A2
      if (seccion === 1 && i % 3 === 0) o.nota("xilofono", n + 12, t + corch * 0.5, 0.2, humano(0.1), { pan: 0.45, rev: 0.4 });
    });
    // ---- bodhrán: abajo en 1, más arriba en 4, golpecitos en el resto ----
    if (!intermedio) {
      o.tambor(t0, 0.32, 95, 48, 0.3);
      o.tambor(t0 + corch * 3, 0.2, 140, 80, 0.2);
      for (let i = 0; i < 6; i++) o.escobilla(t0 + i * corch, i % 3 === 2 ? 0.07 : 0.035, 0.06, i % 3 === 2 ? 2600 : 6000);
    } else if (c % 2 === 0) o.tambor(t0, 0.15, 90, 50, 0.3);
    // remate al final de cada sección
    if (c % 8 === 7 && !intermedio) for (let i = 0; i < 3; i++) o.tambor(t0 + (3 + i) * corch, 0.18 + i * 0.05, 150, 70, 0.15);
  },
};

/* ------------------------------ Capitán Trueno (7/8) ------------------------------ */
const JEFE_RAICES = [40, 40, 36, 36, 45, 45, 47, 47, 40, 41, 43, 41, 40, 36, 38, 47];
const JEFE_MELODIA: [number, number][][] = [
  [[64, 7]],
  [[67, 4], [66, 3]],
  [[64, 7]],
  [[60, 4], [62, 3]],
  [[64, 7]],
  [[69, 4], [67, 3]],
  [[66, 7]],
  [[66, 4], [63, 3]],
  [[76, 4], [77, 3]],
  [[79, 7]],
  [[79, 4], [77, 3]],
  [[76, 7]],
  [[76, 4], [74, 3]],
  [[72, 7]],
  [[74, 4], [78, 3]],
  [[75, 7]],
];
const JEFE: Cancion = {
  bpm: 360,
  tiempos: 7,
  compases: 16,
  bucle: true,
  compas({ o, t0, negra: corch, c, vuelta }) {
    const r = JEFE_RAICES[c];
    const fuerte = [0, 2, 4]; // 2+2+3
    // chelos sin parar: la raíz, la octava, la quinta y la séptima
    [0, 0, 12, 0, 7, 0, 10].forEach((d, i) => o.nota("chelo", r + 12 + d, t0 + i * corch, corch * 0.7, humano(fuerte.includes(i) ? 0.48 : 0.34), { liberar: 0.06, pan: -0.3, rev: 0.2 }));
    for (const i of fuerte) o.nota("contrabajo", r < 31 ? r + 12 : r, t0 + i * corch, corch * (i === 4 ? 2.6 : 1.6), humano(0.55), { rev: 0.2 });
    // melodía: cornos en la primera mitad; trompeta (y cornos abajo) en la segunda
    const mel = JEFE_MELODIA[c];
    if (c < 8) {
      frase(o, "corno", mel, t0, corch, 0.5, { ataque: 0.04, liberar: 0.3, rev: 0.45 });
      frase(o, "corno", mel, t0, corch, 0.3, { ataque: 0.04, liberar: 0.3, rev: 0.45, pan: -0.25 }, -12);
      // golpe de trompetas al final del compás
      [r + 24, r + 31].forEach((n) => o.nota("trompeta", n, t0 + corch * 6, corch * 0.6, humano(0.3), { pan: 0.3, rev: 0.3 }));
    } else {
      frase(o, "trompeta", mel, t0, corch, 0.42, { ataque: 0.02, liberar: 0.25, rev: 0.45 });
      frase(o, "corno", mel, t0, corch, 0.34, { ataque: 0.04, liberar: 0.3, rev: 0.45, pan: -0.25 }, -12);
      // violines en trémolo
      for (let i = 0; i < 14; i++) o.nota("violin", r + 31, t0 + i * corch * 0.5, corch * 0.45, humano(0.07), { liberar: 0.04, pan: 0.4, rev: 0.4 });
    }
    // en las vueltas impares, la flauta y el xilófono brillan arriba
    if (vuelta % 2 === 1) frase(o, c < 8 ? "flauta" : "xilofono", mel, t0, corch, c < 8 ? 0.22 : 0.16, { pan: 0.3, rev: 0.5 }, 12);
    // timbales en los tiempos fuertes y redoble al cerrar cada mitad
    o.tambor(t0, 0.55, 120, 55, 0.45);
    o.tambor(t0 + corch * 2, 0.35, 110, 52, 0.35);
    o.tambor(t0 + corch * 4, 0.42, 115, 54, 0.4);
    if (c === 7 || c === 15) for (let i = 0; i < 8; i++) o.tambor(t0 + corch * 3 + i * corch * 0.5, 0.15 + i * 0.04, 150, 65, 0.12);
    for (let i = 0; i < 7; i++) o.escobilla(t0 + i * corch, fuerte.includes(i) ? 0.05 : 0.03, 0.04, 7500);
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

/* ------------------------------ Cinemática: la tormenta ------------------------------ */
// Do frigio: Do, Do, Reb, Do, Do, Lab, Sol, Sol
const TORM_RAICES = [36, 36, 37, 36, 36, 44, 43, 43];
const TORM_CORNOS: [number, number][][] = [[[0, 4]], [[0, 4]], [[60, 2], [61, 1], [60, 1]], [[55, 4]], [[56, 2], [55, 2]], [[60, 4]], [[62, 2], [63, 2]], [[67, 4]]];
const CINE_TORMENTA: Cancion = {
  bpm: 92,
  compases: 8,
  bucle: true,
  compas({ o, t0, negra, c, vuelta }) {
    const r = TORM_RAICES[c];
    const fuerte = c >= 4 || vuelta > 0;
    // pedal grave y chelos inquietos
    o.nota("contrabajo", r + 12, t0, negra * 3.9, humano(0.6), { ataque: 0.05, rev: 0.4, liberar: 0.4 });
    [0, 0, 1, 0, 0, 0, 1, 3].forEach((d, i) => o.nota("chelo", r + 12 + d, t0 + i * negra * 0.5, negra * 0.35, humano(c < 2 && vuelta === 0 ? 0.22 : 0.4), { liberar: 0.06, pan: -0.25, rev: 0.3 }));
    // cornos con el motivo (entra en el compás 3, cuando aparece el Capitán)
    if (c >= 2 || vuelta > 0) {
      frase(o, "corno", TORM_CORNOS[c], t0, negra, 0.5, { ataque: 0.08, liberar: 0.4, rev: 0.6 });
      frase(o, "corno", TORM_CORNOS[c], t0, negra, 0.3, { ataque: 0.08, liberar: 0.4, rev: 0.6, pan: -0.3 }, -12);
    }
    // el ataque: trompetas que golpean y violines en trémolo
    if (fuerte) {
      [r + 24, r + 27, r + 31].forEach((n) => {
        o.nota("trompeta", n, t0, negra * 0.4, humano(0.3), { pan: 0.3, rev: 0.4 });
        o.nota("trompeta", n, t0 + negra * 2.5, negra * 0.4, humano(0.26), { pan: 0.3, rev: 0.4 });
      });
      for (let i = 0; i < 16; i++) o.nota("violin", (i % 2 ? r + 44 : r + 43) - (c % 2), t0 + i * negra * 0.25, negra * 0.22, humano(0.07), { liberar: 0.03, pan: 0.4, rev: 0.5 });
    }
    // timbales: 1 y 3, y un redoble que crece al final de cada mitad
    o.tambor(t0, 0.55, 110, 45, 0.6);
    o.tambor(t0 + negra * 2, 0.35, 100, 45, 0.5);
    if (c === 3 || c === 7) for (let i = 0; i < 12; i++) o.tambor(t0 + negra * 2 + i * negra * 0.166, 0.1 + i * 0.03, 140, 60, 0.12);
    // viento: ruido que sube y baja
    o.escobilla(t0, 0.05, negra * 3, 900);
  },
};

/* ------------------------------ Cinemática: la caída ------------------------------ */
const CINE_CAIDA: Cancion = {
  bpm: 60,
  compases: 2,
  bucle: false,
  compas({ o, t0, negra, c }) {
    if (c === 0) {
      // Cinnabot salta: carrera hacia arriba de la flauta…
      [65, 69, 72, 77, 81, 84].forEach((n, i) => o.nota("flauta", n, t0 + i * 0.12, 0.2, 0.35, { rev: 0.4 }));
      // …y el trueno: golpe disonante de cornos, trompetas y timbal
      const golpe = t0 + negra * 1.7;
      [49, 55, 61, 64].forEach((n) => o.nota("corno", n, golpe, negra * 1.2, 0.36, { rev: 0.7, liberar: 0.8 }));
      [73, 76, 79].forEach((n) => o.nota("trompeta", n, golpe, negra * 0.5, 0.4, { rev: 0.7 }));
      o.tambor(golpe, 0.8, 90, 35, 1.4);
      // cae: glissando de arpa hacia abajo y un violín muy agudo que se queda
      const esc = [96, 93, 91, 88, 84, 81, 79, 76, 72, 69, 67, 64, 60, 57, 55, 52];
      esc.forEach((n, i) => o.nota("arpa", n, golpe + negra * 0.6 + i * negra * 0.14, 1.2, 0.2, { pan: (i % 2 ? 1 : -1) * 0.3, rev: 0.8 }));
      o.nota("violin", 88, golpe + negra * 0.5, negra * 3.5, 0.14, { ataque: 0.6, liberar: 1.2, rev: 0.8 });
    }
    if (c === 1) {
      // entre las nubes: una nota larga y suave de flauta, cada vez más lejos
      o.nota("flauta", 77, t0 + negra, negra * 2.5, 0.18, { ataque: 0.4, liberar: 1, rev: 0.9 });
      [84, 79, 76].forEach((n, i) => o.nota("xilofono", n, t0 + negra * (1.5 + i), 0.5, 0.08, { rev: 0.9 }));
    }
  },
};

/* ------------------------------ Cinemática: la esperanza ------------------------------ */
const CINE_ESPERANZA: Cancion = {
  bpm: 72,
  compases: 4,
  bucle: false,
  compas({ o, t0, negra, c }) {
    const corch = negra / 2;
    if (c === 0) {
      // despierta: la caja de música recuerda el tema de Cinnaria
      frase(o, "xilofono", [[72, 2], [69, 1], [72, 1], [77, 2], [76, 2]], t0 + negra * 0.5, corch, 0.2, { rev: 0.7 }, 12);
      FMAJ7.forEach((n, i) => o.nota("arpa", n + 12, t0 + i * corch, negra * 3, 0.16, { rev: 0.7 }));
      o.nota("contrabajo", 41, t0, negra * 4, 0.35, { rev: 0.5 });
    }
    if (c === 1) {
      // el clarinete sigue, las cuerdas entran
      frase(o, "clarinete", [[74, 2], [71, 2], [72, 2], [74, 2]], t0, corch, 0.4, { rev: 0.5 });
      DM7.forEach((n) => o.nota("violin", n + 12, t0, negra * 4, 0.08, { ataque: 0.6, liberar: 0.8, rev: 0.7 }));
      o.nota("chelo", 50, t0, negra * 4, 0.22, { ataque: 0.4, rev: 0.6 });
      o.nota("contrabajo", 38, t0, negra * 4, 0.4, { rev: 0.5 });
      // redoble que crece hacia el salto
      for (let i = 0; i < 16; i++) o.tambor(t0 + negra * 2 + i * negra * 0.125, 0.05 + i * 0.022, 130, 60, 0.12);
    }
    if (c === 2) {
      // ¡el salto!: el tema en los cornos, heroico, con trompetas y arpa
      frase(o, "corno", [[65, 2], [69, 1], [72, 1], [77, 2], [76, 1], [74, 1]], t0, corch, 0.45, { ataque: 0.03, liberar: 0.4, rev: 0.5 });
      frase(o, "trompeta", [[77, 2], [81, 1], [84, 1], [89, 2], [88, 1], [86, 1]], t0, corch, 0.36, { liberar: 0.3, rev: 0.5 });
      BBMAJ7.forEach((n) => o.nota("violin", n + 12, t0, negra * 2, 0.12, { ataque: 0.1, rev: 0.6 }));
      C7SUS.forEach((n) => o.nota("violin", n + 12, t0 + negra * 2, negra * 2, 0.12, { ataque: 0.1, rev: 0.6 }));
      o.nota("contrabajo", 46, t0, negra * 2, 0.6, { rev: 0.4 });
      o.nota("contrabajo", 48, t0 + negra * 2, negra * 2, 0.6, { rev: 0.4 });
      o.tambor(t0, 0.7, 110, 45, 0.7);
      o.tambor(t0 + negra * 2, 0.5, 110, 45, 0.6);
      const esc = [65, 69, 72, 77, 81, 84, 89, 93];
      esc.forEach((n, i) => o.nota("arpa", n, t0 + i * 0.06, 1.4, 0.22, { rev: 0.7 }));
    }
    if (c === 3) {
      // acorde final de Fa mayor, todos juntos, con la trompeta arriba
      [53, 57, 60, 65, 69, 72].forEach((n) => {
        o.nota("violin", n + 12, t0, negra * 3.5, 0.12, { ataque: 0.05, liberar: 1.2, rev: 0.7 });
        o.nota("corno", n, t0, negra * 3.5, 0.13, { ataque: 0.05, liberar: 1.2, rev: 0.7 });
      });
      o.nota("trompeta", 89, t0, negra * 3, 0.38, { liberar: 1, rev: 0.7 });
      o.nota("contrabajo", 41, t0, negra * 3.5, 0.65, { liberar: 1, rev: 0.5 });
      o.tambor(t0, 0.8, 100, 40, 1.2);
      for (let i = 0; i < 10; i++) o.tambor(t0 + negra * 2 + i * negra * 0.1, 0.1 + i * 0.03, 120, 50, 0.1);
      [77, 81, 84, 89].forEach((n, i) => o.nota("xilofono", n + 12, t0 + negra * 0.5 + i * 0.1, 0.6, 0.15, { rev: 0.7 }));
    }
  },
};

/* ------------------------------ Cinemática: la guarida y el vuelo por los reinos ------------------------------ */
// re menor: la guarida (amenaza con medio tono), después el motivo de la giga, ancho, mientras la cámara cruza los
// reinos (Rem, Sib, Do, La) y al final llega a Re mayor, con el tema de Cinnaria arriba
const GUARIDA_ACORDES: [number, number[]][] = [
  [38, [50, 53, 57]],
  [38, [50, 53, 58]],
  [38, [62, 65, 69]],
  [34, [58, 62, 65]],
  [36, [60, 64, 67]],
  [33, [57, 61, 64]],
  [38, [62, 65, 69]],
  [31, [55, 59, 62]],
  [34, [58, 62, 65]],
  [33, [57, 61, 64]],
  [38, [62, 66, 69]],
];
const CINE_GUARIDA: Cancion = {
  bpm: 84,
  compases: 11,
  bucle: false,
  compas({ o, t0, negra, c }) {
    const [raiz, voces] = GUARIDA_ACORDES[c];
    const corch = negra / 2;
    if (c < 2) {
      // la guarida: pedal grave que late, timbal que redobla y el motivo de los cornos (medio tono que amenaza)
      for (let i = 0; i < 8; i++) o.nota("contrabajo", raiz + 12, t0 + i * corch, corch * 0.8, humano(i % 2 ? 0.35 : 0.5), { rev: 0.4 });
      for (let i = 0; i < 8; i++) o.nota("chelo", raiz + 24 + (i % 4 === 3 ? 1 : 0), t0 + i * corch, corch * 0.7, humano(0.3), { rev: 0.4, pan: -0.25 });
      frase(o, "corno", c === 0 ? [[57, 2], [58, 1], [57, 1]] : [[57, 1], [58, 1], [61, 2]], t0, negra, 0.48, { ataque: 0.08, liberar: 0.5, rev: 0.7 });
      frase(o, "corno", c === 0 ? [[57, 2], [58, 1], [57, 1]] : [[57, 1], [58, 1], [61, 2]], t0, negra, 0.3, { ataque: 0.08, liberar: 0.5, rev: 0.7, pan: -0.3 }, -12);
      o.nota("violin", 81, t0, negra * 4, 0.07, { ataque: 0.6, liberar: 0.8, rev: 0.9, pan: 0.4 });
      o.tambor(t0, 0.6, 100, 40, 0.8);
      for (let i = 0; i < 10; i++) o.tambor(t0 + negra * 2.5 + i * negra * 0.15, 0.08 + i * 0.03, 130, 55, 0.12);
      if (c === 1) o.escobilla(t0 + negra * 2, 0.08, negra * 2, 1500);
      return;
    }
    // el viaje: el comienzo de la giga en los cornos y la trompeta, ancho; cuerdas en corcheas y timbales
    // (once compases, ~31 s: dos de guarida, ocho de viaje por los reinos y la llegada)
    const motivos: [number, number][][] = [
      [[62, 1], [65, 1], [69, 2]],
      [[70, 1], [69, 1], [65, 2]],
      [[67, 1], [72, 1], [76, 2]],
      [[73, 1], [72, 1], [69, 2]],
      [[69, 1], [72, 1], [74, 1], [77, 1]],
      [[74, 1], [71, 1], [67, 2]],
      [[70, 1], [74, 1], [77, 2]],
      [[73, 1], [76, 1], [79, 1], [81, 1]],
      [[74, 4]],
    ];
    const mot = motivos[c - 2];
    frase(o, "corno", mot, t0, negra, 0.5, { ataque: 0.04, liberar: 0.4, rev: 0.55 });
    frase(o, "trompeta", mot, t0, negra, c >= 6 ? 0.36 : 0.26, { liberar: 0.3, rev: 0.55 }, 12);
    for (let i = 0; i < 8; i++) o.nota("violin", voces[i % 3] + 12, t0 + i * corch, corch * 0.6, humano(0.13), { liberar: 0.05, pan: 0.35, rev: 0.4 });
    o.nota("contrabajo", raiz < 36 ? raiz + 12 : raiz, t0, negra * 1.9, 0.55, { rev: 0.3 });
    o.nota("contrabajo", (raiz < 36 ? raiz + 12 : raiz) + 7, t0 + negra * 2, negra * 1.9, 0.45, { rev: 0.3 });
    o.nota("chelo", voces[0], t0, negra * 4, 0.2, { ataque: 0.2, rev: 0.5 });
    o.tambor(t0, 0.5, 110, 45, 0.5);
    o.tambor(t0 + negra * 2, 0.35, 110, 45, 0.4);
    for (let i = 0; i < 8; i++) o.escobilla(t0 + i * corch, i % 2 ? 0.03 : 0.05, 0.05, 6500);
    if (c === 9) for (let i = 0; i < 14; i++) o.tambor(t0 + negra * 2 + i * negra * 0.14, 0.1 + i * 0.03, 140, 60, 0.12);
    if (c === 10) {
      // llegada: Re mayor con todos, arpa que sube y la caja de música con el tema de Cinnaria
      voces.forEach((n) => o.nota("violin", n + 12, t0, negra * 3.5, 0.12, { ataque: 0.05, liberar: 1, rev: 0.7 }));
      [62, 66, 69, 74, 78, 81, 86].forEach((n, i) => o.nota("arpa", n, t0 + i * 0.06, 1.6, 0.22, { rev: 0.7 }));
      frase(o, "xilofono", [[86, 1], [81, 1], [86, 1], [90, 1]], t0 + negra, corch, 0.16, { rev: 0.7 });
      o.tambor(t0, 0.75, 100, 40, 1.1);
    }
  },
};

export const CANCIONES: Record<Exclude<NombreCancion, "silencio">, Cancion> = {
  cinnaria: CINNARIA_VALS,
  aventura: AVENTURA,
  jefe: JEFE,
  victoria: VICTORIA,
  cinePaz: CINE_PAZ,
  cineTormenta: CINE_TORMENTA,
  cineCaida: CINE_CAIDA,
  cineEsperanza: CINE_ESPERANZA,
  cineGuarida: CINE_GUARIDA,
};
