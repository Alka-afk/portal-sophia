/**
 * Buscador de las fuentes de estudio (BM25, sin gastar IA).
 * Lo usan el portal (Cinnabot con fuentes) y el servidor (Cinnabot en Discord).
 */
export type SourceLink = { kind: "tab"; tab: string } | { kind: "url"; url: string } | { kind: "app"; slug: string };

export interface Fragment {
  id: string;
  sourceId: string;
  section: string;
  title: string;
  text: string;
  link: SourceLink;
}

export interface Hit extends Fragment {
  score: number;
  n: number; // número de cita [n]
}

/* ------------------------------ texto y buscador ------------------------------ */
const STOP = new Set(
  "a al algo algun alguna algunas alguno algunos ante antes asi aun cada como con contra cual cuales cuando de del desde donde dos e el ella ellas ellos en entre era eran es esa esas ese eso esos esta estaba estan estar este esto estos fue fueron ha hace han hasta hay la las le les lo los mas me mi mis mucho muy no nos o otra otro para pero poco por porque que quien se sea segun ser si sin sobre su sus tambien tan te tiene tienen todo todos tu tus un una uno unos y ya yo the of and in to is are what que cual cuales explica explicame dime sobre acerca tema puedes podrias quiero saber".split(
    " ",
  ),
);
export const normalize = (s: string) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
const stem = (w: string) => (w.length > 4 ? w.replace(/(es|s)$/, "") : w);
export function tokenize(s: string): string[] {
  return normalize(s)
    .split(/[^a-z0-9₂₃⁺⁻αβγκ]+/i)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
}

/** Sinónimos y siglas frecuentes: amplían la pregunta para no perder fragmentos que usan la otra forma. */
const SYN: Record<string, string[]> = {
  toll: ["tlr"], tlr: ["toll"], mhc: ["hla", "histocompatibilidad"], hla: ["mhc"], histocompatibilidad: ["mhc", "hla"],
  nk: ["natural", "killer"], anticuerpo: ["inmunoglobulina", "ig"], inmunoglobulina: ["anticuerpo"],
  macrofago: ["fagocito"], neutrofilo: ["polimorfonuclear", "pmn"], citocina: ["interleucina", "il"],
  hemoglobina: ["hb"], hb: ["hemoglobina"], ventilacion: ["vq"], perfusion: ["vq"], espirometria: ["vef1", "cvf"],
  furosemida: ["diuretico"], diuretico: ["furosemida", "tiazida"], parcial: ["examen", "prueba"], examen: ["parcial", "prueba"],
};
const expand = (toks: string[]) => [...new Set(toks.flatMap((t) => [t, ...(SYN[t] || []).map(stem)]))];
/** Lo propio de Sophia (sus notas, subrayados y datos) pesa un poco más que el material general. */
const PERSONAL_BOOST: Record<string, number> = { apuntes: 1.35, "lector-notas": 1.5, notas: 1.3, horario: 1.2, calendario: 1.2 };

interface Indexed {
  frag: Fragment;
  tf: Map<string, number>;
  len: number;
}

export class SourceIndex {
  private docs: Indexed[] = [];
  private df = new Map<string, number>();
  private avg = 1;

  constructor(frags: Fragment[]) {
    for (const frag of frags) {
      // el título pesa el doble
      const toks = [...tokenize(frag.title), ...tokenize(frag.title), ...tokenize(frag.section), ...tokenize(frag.text)];
      const tf = new Map<string, number>();
      toks.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
      tf.forEach((_, t) => this.df.set(t, (this.df.get(t) || 0) + 1));
      this.docs.push({ frag, tf, len: toks.length || 1 });
    }
    this.avg = this.docs.reduce((a, d) => a + d.len, 0) / (this.docs.length || 1);
  }

  get size() {
    return this.docs.length;
  }

  search(query: string, opts: { sources?: Set<string>; k?: number; perSource?: number } = {}): Hit[] {
    const base = [...new Set(tokenize(query))];
    if (!base.length) return [];
    const q = expand(base);
    const N = this.docs.length;
    const k1 = 1.4,
      b = 0.72;
    const scored: { d: Indexed; s: number }[] = [];
    for (const d of this.docs) {
      if (opts.sources && !opts.sources.has(d.frag.sourceId)) continue;
      let s = 0,
        matched = 0;
      for (const t of q) {
        const f = d.tf.get(t);
        if (!f) continue;
        matched++;
        const df = this.df.get(t) || 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        s += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / this.avg)));
      }
      if (!s) continue;
      s *= (0.6 + 0.4 * Math.min(1, matched / base.length)) * (PERSONAL_BOOST[d.frag.sourceId] || 1); // premia cubrir la pregunta y lo propio
      scored.push({ d, s });
    }
    scored.sort((a, b2) => b2.s - a.s);
    const top = scored[0]?.s || 0;
    const k = opts.k ?? 6,
      perSource = opts.perSource ?? 3;
    const used = new Map<string, number>();
    const out: Hit[] = [];
    for (const { d, s } of scored) {
      if (out.length >= k) break;
      if (s < top * 0.28) break; // descarta lo poco relacionado
      const c = used.get(d.frag.sourceId) || 0;
      if (c >= perSource) continue;
      used.set(d.frag.sourceId, c + 1);
      out.push({ ...d.frag, score: s, n: out.length + 1 });
    }
    // Si una nota o subrayado propio de Sophia tiene relación (aunque use otras palabras), entra siempre uno.
    const mineIds = ["lector-notas", "apuntes"];
    if (!out.some((h) => mineIds.includes(h.sourceId))) {
      const mine = scored.find((x) => mineIds.includes(x.d.frag.sourceId) && x.s >= top * 0.1);
      if (mine) {
        if (out.length >= k) out.pop();
        out.push({ ...mine.d.frag, score: mine.s, n: 0 });
      }
    }
    return out.map((h, i) => ({ ...h, n: i + 1 }));
  }
}

