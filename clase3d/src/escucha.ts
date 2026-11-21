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
}

export function escucharNombre(o: {
  onPedido: (texto: string) => void; // lo que le pediste (sin el nombre)
  onNombreSolo: () => void; // dijiste solo «Cinnabot»
  onEmpiezaAHablar?: () => void;
  onNivel?: (n: number) => void;
  ocupado: () => boolean; // está hablando (para no escucharse a sí mismo)
  siempre?: () => boolean; // si es true, responde aunque no lo nombres
}): Escucha {
  let mic: VoiceMic | null = null;
  let ventanaHasta = 0;
  let cola = Promise.resolve();
  const e: Escucha = {
    encendida: false,
    async encender() {
      if (mic) return true;
      const m = new VoiceMic({
        onLevel: (l) => o.onNivel?.(l),
        isBusy: o.ocupado,
        onSpeechStart: () => o.onEmpiezaAHablar?.(),
        onUtterance: (wav, ms) => {
          if (ms < 350 || ms > 15000) return; // golpes o conversaciones largas de fondo: no se mandan
          const abierta = Date.now() < ventanaHasta || !!o.siempre?.();
          cola = cola.then(async () => {
            try {
              const t = await transcribir(wav, "Conversación de estudio de medicina en español.");
              if (!t) return;
              if (NOMBRE.test(t)) {
                const resto = quitarNombre(t);
                if (resto.length < 3) o.onNombreSolo();
                else o.onPedido(resto);
              } else if (abierta || Date.now() < ventanaHasta) o.onPedido(t);
            } catch {}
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
    },
    abrirVentana(ms = 9000) {
      ventanaHasta = Date.now() + ms;
    },
  };
  return e;
}
