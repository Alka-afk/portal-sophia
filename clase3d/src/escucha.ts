/**
 * Escucha con palabra clave: el micrófono queda abierto, pero Cinnabot solo responde cuando lo nombras
 * («Cinnabot, ¿qué es…?»). Si dices solo «Cinnabot», te pregunta «¿sí?» y lo siguiente que digas va sin nombre.
 * Justo después de que te responde, también puedes contestarle sin nombrarlo (unos segundos).
 */
import { VoiceMic, transcribir } from "./voz";

// cómo puede escribir Whisper el nombre: Cinnabot, Cinabot, Sinabot, Sina bot, Zinnabot, Cinnamon bot…
export const NOMBRE = /\b[csz]h?[iy]+n+[ae]?(?:mon)?[\s-]?b[oóa]t+?h?s?\b/i;

export function quitarNombre(t: string) {
  return t
    .replace(NOMBRE, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/([,.;:])\s*[,.;:]+/g, "$1")
    .replace(/^[\s,.:;!¡?¿\-–]*(oye|hey|ey|hola|ya|ok)?[\s,.:;!¡?¿\-–]+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface Escucha {
  encendida: boolean;
  encender(): Promise<boolean>;
  apagar(): void;
  /** Abre unos segundos en que no hace falta decir su nombre (después de que te habla o pregunta «¿sí?»). */
  abrirVentana(ms?: number): void;
  /** Lo que Cinnabot acaba de decir (para no confundir su propia voz por los parlantes con la tuya). */
  registrarDicho(t: string): void;
}

const palabras = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9ñ]+/)
    .filter((w) => w.length >= 4);

export function escucharNombre(o: {
  onPedido: (texto: string) => void; // lo que le pediste (sin el nombre)
  onNombreSolo: () => void; // dijiste solo «Cinnabot»
  onEmpiezaAHablar?: () => void;
  onNivel?: (n: number) => void;
  /** «oyendo» (hablas), «pensando» (transcribiendo), «" (nada) — para mostrarlo en pantalla */
  onEstado?: (e: "oyendo" | "transcribiendo" | "") => void;
  ocupado: () => boolean; // está hablando o explicando: para interrumpirlo hay que nombrarlo
  /** Si es true, te escucha sin que lo nombres (ej. en el lector cuando no está hablando). */
  libre?: () => boolean;
}): Escucha {
  let mic: VoiceMic | null = null;
  let ventanaHasta = 0;
  let cola = Promise.resolve();
  let ocupadoAlEmpezar = false;
  const dichos: { t: number; w: string[] }[] = [];
  /** ¿Lo que se oyó es Cinnabot mismo saliendo por los parlantes? */
  const esEco = (texto: string) => {
    const ahora = Date.now();
    while (dichos.length && ahora - dichos[0].t > 15000) dichos.shift();
    const w = palabras(texto);
    if (w.length < 2) return false;
    const suyas = new Set(dichos.flatMap((d) => d.w));
    return w.filter((x) => suyas.has(x)).length / w.length >= 0.55;
  };
  const e: Escucha = {
    encendida: false,
    async encender() {
      if (mic) return true;
      const m = new VoiceMic({
        onLevel: (l) => o.onNivel?.(l),
        isBusy: o.ocupado,
        onSpeechStart: () => {
          ocupadoAlEmpezar = o.ocupado();
          o.onEstado?.("oyendo");
          o.onEmpiezaAHablar?.();
        },
        onUtterance: (wav, ms) => {
          if (ms < 350 || ms > 20000) return o.onEstado?.(""); // golpes o conversaciones largas de fondo: no se mandan
          // si estaba hablando/explicando cuando empezaste, hace falta su nombre (así no se interrumpe con su propia voz)
          const sinNombre = !ocupadoAlEmpezar && (Date.now() < ventanaHasta || !!o.libre?.());
          o.onEstado?.("transcribiendo");
          cola = cola.then(async () => {
            try {
              const t = await transcribir(wav, "Conversación de estudio de medicina en español.");
              o.onEstado?.("");
              if (!t) return;
              if (NOMBRE.test(t)) {
                const resto = quitarNombre(t);
                if (resto.length < 3) o.onNombreSolo();
                else o.onPedido(resto);
              } else if (sinNombre && !esEco(t)) o.onPedido(t);
            } catch {
              o.onEstado?.("");
            }
          });
        },
      });
      try {
        await m.start();
        mic = m;
        e.encendida = true;
        return true;
      } catch {
        return false;
      }
    },
    apagar() {
      mic?.stop();
      mic = null;
      e.encendida = false;
      o.onEstado?.("");
    },
    abrirVentana(ms = 9000) {
      ventanaHasta = Date.now() + ms;
    },
    registrarDicho(t: string) {
      dichos.push({ t: Date.now(), w: palabras(t) });
    },
  };
  return e;
}
