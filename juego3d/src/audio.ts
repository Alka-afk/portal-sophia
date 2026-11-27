/**
 * Sonidos sintetizados con Web Audio (sin archivos): saltos, monedas, golpes, cristales… y una musiquita
 * suave en bucle. Todo se crea al primer toque/tecla (los navegadores no dejan sonar antes).
 */
type Onda = OscillatorType;
const VOL_MUSICA = 0.2;
const nota = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export type NombreCancion = "pradera" | "jefe";
interface Cancion {
  bpm: number;
  lead: "campana" | "cuadrada";
  /** Una nota MIDI por corchea (0 = silencio); 8 por compás. */
  melodia: number[];
  /** Acorde de cada compás (para el colchón). */
  acordes: number[][];
  bajo: (compas: number, corchea: number) => number;
  arpegio?: boolean;
  bateria?: boolean;
}
/**
 * «Pradera Pompón»: vals tranquilo de cajita de música en Fa mayor (Fmaj7 · Rem7 · Sibmaj7 · Do…).
 * «Capitán Trueno»: más rápida, en re menor, con bajo insistente y batería.
 */
const RAIZ_PRADERA = [41, 38, 34, 36, 41, 33, 34, 36];
const RAIZ_JEFE = [38, 34, 36, 33];
const CANCIONES: Record<NombreCancion, Cancion> = {
  pradera: {
    bpm: 92,
    lead: "campana",
    arpegio: true,
    melodia: [
      69, 0, 72, 0, 76, 0, 74, 72, 69, 0, 0, 65, 67, 0, 69, 0, 74, 0, 77, 0, 76, 0, 74, 72, 74, 0, 0, 0, 72, 0, 67, 0,
      69, 0, 72, 0, 77, 0, 76, 0, 76, 0, 74, 72, 0, 69, 0, 72, 74, 0, 72, 0, 69, 0, 67, 69, 67, 0, 0, 0, 0, 0, 0, 0,
    ],
    acordes: [
      [53, 57, 60, 64],
      [50, 57, 60, 65],
      [50, 53, 57, 58],
      [48, 55, 62, 64],
      [53, 57, 60, 64],
      [52, 57, 60, 67],
      [50, 53, 57, 58],
      [48, 53, 55, 60],
    ],
    bajo: (c, k) => (k === 0 ? RAIZ_PRADERA[c] : k === 4 ? RAIZ_PRADERA[c] + 7 : 0),
  },
  jefe: {
    bpm: 136,
    lead: "cuadrada",
    bateria: true,
    melodia: [62, 0, 65, 0, 69, 0, 67, 65, 70, 0, 69, 0, 65, 0, 62, 0, 72, 0, 70, 0, 69, 0, 67, 0, 69, 0, 0, 73, 74, 0, 0, 0],
    acordes: [
      [50, 53, 57],
      [46, 50, 53],
      [48, 52, 55],
      [45, 49, 52],
    ],
    bajo: (c, k) => RAIZ_JEFE[c] + (k % 4 === 2 ? 12 : 0),
  },
};

export type NombreSonido =
  | "salto"
  | "salto2"
  | "salto3"
  | "moneda"
  | "golpe"
  | "giro"
  | "pisoton"
  | "bomba"
  | "herido"
  | "cristal"
  | "jaula"
  | "rescate"
  | "rebote"
  | "bandera"
  | "caja"
  | "corazon"
  | "planeo"
  | "jefeGolpe"
  | "trueno"
  | "caida"
  | "derrape"
  | "bostezo"
  | "paso"
  | "aterriza"
  | "zap";

export class Sonido {
  private ctx: AudioContext | null = null;
  private maestro: GainNode | null = null;
  private musicaGain: GainNode | null = null;
  private ruido: AudioBuffer | null = null;
  private musicaTimer = 0;
  private paso = 0;
  private actual: NombreCancion = "pradera";
  private proximo = 0;
  silencio = false;
  musica = true;

  /** Llamar desde un gesto de la persona (clic o tecla). */
  activar() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.maestro = this.ctx.createGain();
    this.maestro.gain.value = this.silencio ? 0 : 0.55;
    this.maestro.connect(this.ctx.destination);
    this.musicaGain = this.ctx.createGain();
    this.musicaGain.gain.value = this.musica ? VOL_MUSICA : 0;
    this.musicaGain.connect(this.maestro);
    const n = this.ctx.sampleRate * 0.5;
    this.ruido = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = this.ruido.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.proximo = this.ctx.currentTime + 0.1;
    this.musicaTimer = window.setInterval(() => this.programarMusica(), 60);
  }

  /** En la pausa todo el sonido se detiene (y vuelve al seguir). */
  pausar(p: boolean) {
    if (!this.ctx) return;
    if (p) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  alternarSilencio() {
    this.silencio = !this.silencio;
    if (this.maestro) this.maestro.gain.value = this.silencio ? 0 : 0.55;
    return this.silencio;
  }
  alternarMusica() {
    this.musica = !this.musica;
    if (this.musicaGain) this.musicaGain.gain.value = this.musica ? VOL_MUSICA : 0;
    return this.musica;
  }

  private tono(f0: number, f1: number, dur: number, onda: Onda = "square", vol = 0.25, retraso = 0, destino?: AudioNode) {
    const c = this.ctx;
    if (!c || !this.maestro) return;
    const t = c.currentTime + retraso;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = onda;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(destino ?? this.maestro);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  private chasquido(dur: number, vol = 0.3, filtro = 1200, retraso = 0, destino?: AudioNode) {
    const c = this.ctx;
    if (!c || !this.maestro || !this.ruido) return;
    const t = c.currentTime + retraso;
    const s = c.createBufferSource();
    s.buffer = this.ruido;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(filtro, t);
    f.frequency.exponentialRampToValueAtTime(80, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(destino ?? this.maestro);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  tocar(n: NombreSonido) {
    if (!this.ctx) return;
    switch (n) {
      case "salto":
        return this.tono(330, 720, 0.16, "square", 0.12);
      case "salto2":
        return this.tono(400, 900, 0.18, "square", 0.12);
      case "salto3":
        this.tono(460, 1100, 0.22, "square", 0.12);
        return this.tono(700, 1500, 0.2, "triangle", 0.1, 0.08);
      case "moneda":
        this.tono(988, 988, 0.07, "square", 0.09);
        return this.tono(1319, 1319, 0.22, "square", 0.09, 0.07);
      case "golpe":
        this.chasquido(0.09, 0.25, 2600);
        return this.tono(220, 90, 0.08, "triangle", 0.18);
      case "giro":
        return this.tono(300, 1200, 0.35, "sawtooth", 0.06);
      case "pisoton":
        this.tono(600, 160, 0.14, "square", 0.14);
        return this.chasquido(0.12, 0.2, 900);
      case "bomba":
        this.tono(140, 40, 0.35, "sine", 0.5);
        return this.chasquido(0.35, 0.35, 700);
      case "herido":
        this.tono(520, 140, 0.32, "square", 0.14);
        return this.tono(500, 130, 0.32, "sawtooth", 0.06, 0.03);
      case "cristal":
        [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tono(f, f, 0.32, "triangle", 0.16, i * 0.09));
        return this.tono(2349, 2349, 0.7, "sine", 0.12, 0.45);
      case "jaula":
        this.chasquido(0.06, 0.25, 4000);
        return this.tono(1800, 1200, 0.08, "square", 0.06);
      case "rescate":
        [523, 659, 784, 1047].forEach((f, i) => this.tono(f, f, 0.22, "square", 0.1, i * 0.1));
        return;
      case "rebote":
        return this.tono(200, 900, 0.3, "sine", 0.3);
      case "bandera":
        [659, 784, 988, 1319].forEach((f, i) => this.tono(f, f, 0.16, "triangle", 0.14, i * 0.07));
        return;
      case "caja":
        this.chasquido(0.18, 0.3, 1800);
        return this.tono(320, 120, 0.12, "triangle", 0.12);
      case "corazon":
        this.tono(660, 660, 0.1, "sine", 0.18);
        return this.tono(880, 880, 0.25, "sine", 0.18, 0.1);
      case "planeo":
        return this.tono(180, 240, 0.12, "sawtooth", 0.025);
      case "jefeGolpe":
        this.tono(180, 60, 0.4, "square", 0.22);
        return this.chasquido(0.3, 0.3, 1500);
      case "trueno":
        this.chasquido(0.9, 0.4, 500);
        return this.tono(70, 35, 0.8, "sine", 0.35);
      case "caida":
        return this.tono(700, 120, 0.6, "triangle", 0.15);
      case "derrape":
        return this.chasquido(0.25, 0.18, 3000);
      case "bostezo":
        this.tono(520, 300, 0.5, "sine", 0.08);
        return this.tono(300, 420, 0.4, "sine", 0.06, 0.45);
      case "paso":
        return this.chasquido(0.04, 0.05, 1600);
      case "aterriza":
        return this.chasquido(0.08, 0.12, 900);
      case "zap":
        this.tono(1200, 300, 0.25, "sawtooth", 0.07);
        return this.chasquido(0.2, 0.12, 5000);
    }
  }

  /* ---- música: secuenciador por corcheas, con dos canciones ---- */
  /** Cambia de canción (con un fundido suave). */
  cancion(c: NombreCancion) {
    if (c === this.actual) return;
    this.actual = c;
    this.paso = 0;
    if (this.ctx && this.musicaGain) {
      const t = this.ctx.currentTime;
      this.musicaGain.gain.cancelScheduledValues(t);
      this.musicaGain.gain.setValueAtTime(0, t);
      this.musicaGain.gain.linearRampToValueAtTime(this.musica ? VOL_MUSICA : 0, t + 1.2);
      this.proximo = t + 0.05;
    }
  }

  /** Cajita de música: seno con armónicos que se apagan rápido. */
  private campana(f: number, t: number, dur: number, vol: number) {
    const c = this.ctx!;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.musicaGain!);
    [
      [1, 1],
      [2, 0.35],
      [3.01, 0.12],
    ].forEach(([m, v]) => {
      const o = c.createOscillator();
      const gg = c.createGain();
      o.type = "sine";
      o.frequency.value = f * m;
      gg.gain.value = v;
      o.connect(gg).connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    });
  }
  /** Colchón de acordes: dos triangulares desafinadas, entrada lenta y filtro suave. */
  private colchon(notas: number[], t: number, dur: number, vol: number) {
    const c = this.ctx!;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 1400;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
    f.connect(g).connect(this.musicaGain!);
    for (const n of notas)
      for (const d of [-6, 6]) {
        const o = c.createOscillator();
        o.type = "triangle";
        o.frequency.value = nota(n);
        o.detune.value = d;
        o.connect(f);
        o.start(t);
        o.stop(t + dur * 1.1);
      }
  }
  private golpeBombo(t: number, vol: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.14);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(this.musicaGain!);
    o.start(t);
    o.stop(t + 0.25);
  }

  private programarMusica() {
    const c = this.ctx;
    if (!c || !this.musicaGain) return;
    const cancion = CANCIONES[this.actual];
    const dur = 60 / cancion.bpm / 2; // corcheas
    const total = cancion.melodia.length;
    while (this.proximo < c.currentTime + 0.3) {
      const i = this.paso % total;
      const compas = Math.floor(i / 8);
      const enCompas = i % 8;
      const t = this.proximo;
      const d = t - c.currentTime;
      const m = cancion.melodia[i];
      if (m) {
        // la nota dura hasta la siguiente
        let largo = 1;
        while (largo < 8 && !cancion.melodia[(i + largo) % total]) largo++;
        if (cancion.lead === "campana") this.campana(nota(m), t, Math.min(1.6, dur * largo + 0.5), 0.32);
        else this.tono(nota(m), nota(m), Math.min(dur * largo * 0.9, 0.4), "square", 0.16, d, this.musicaGain);
      } else if (cancion.arpegio && enCompas % 2 === 1) {
        // en los silencios de la melodía, notitas del acorde muy suaves
        const ac = cancion.acordes[compas];
        this.campana(nota(ac[(enCompas >> 1) % ac.length] + 24), t, 0.6, 0.07);
      }
      if (enCompas === 0) this.colchon(cancion.acordes[compas], t, dur * 8, cancion.lead === "campana" ? 0.09 : 0.05);
      const b = cancion.bajo(compas, enCompas);
      if (b) this.tono(nota(b), nota(b), dur * (cancion.lead === "campana" ? 1.8 : 0.8), "triangle", cancion.lead === "campana" ? 0.45 : 0.5, d, this.musicaGain);
      if (cancion.bateria) {
        if (enCompas === 0 || enCompas === 4) this.golpeBombo(t, 0.55);
        if (enCompas === 2 || enCompas === 6) this.chasquido(0.12, 0.12, 3500, d, this.musicaGain);
      } else if (enCompas === 3 || enCompas === 7) this.chasquido(0.03, 0.05, 8000, d, this.musicaGain); // shaker suavecito
      this.paso++;
      this.proximo += dur;
    }
  }

  destruir() {
    clearInterval(this.musicaTimer);
    void this.ctx?.close();
    this.ctx = null;
  }
}
