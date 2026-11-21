import React from "react";
import { motion } from "motion/react";
import type { EsquemaVoz } from "../lib/geminiClient";

/**
 * Esquema que Cinnabot "dibuja" mientras explica: título, pasos que aparecen de a uno con flechas que se trazan,
 * cajas que saltan y puntos que se escriben. Mientras la IA lo arma, un lápiz "bocetea".
 *
 * Con `ver` va al ritmo de la voz: solo se ven las primeras `ver` piezas (pasos del flujo, cajas y la nota, en ese
 * orden); el resto espera como un hueco punteado. `foco` resalta la pieza de la que está hablando.
 */
const COLORES = ["#7c3aed", "#0ea5e9", "#ec4899", "#10b981", "#f59e0b", "#6366f1"];

export function EsquemaAnimado({ esquema, tema, onClose, ver, foco = -1, compacto }: { esquema: EsquemaVoz | null; tema?: string; onClose?: () => void; ver?: number; foco?: number; compacto?: boolean }) {
  const flujo = (esquema?.flujo || []).filter(Boolean).slice(0, 8);
  const bloques = (esquema?.bloques || []).filter((b) => b && (b.titulo || b.puntos?.length)).slice(0, 6);
  const sync = typeof ver === "number";
  const T_FLUJO = 0.45; // cada paso del flujo
  const t0 = 0.35 + flujo.length * T_FLUJO; // empiezan las cajas
  const T_CAJA = 0.55;
  const tNota = t0 + bloques.length * T_CAJA + 0.3;
  const iNota = flujo.length + bloques.length;
  const visible = (i: number) => !sync || i < (ver as number);
  const delay = (i: number, temporizado: number) => (sync ? 0.05 : temporizado);

  // la pieza recién aparecida (o la que está en foco) se desplaza a la vista
  const caja = React.useRef<HTMLDivElement>(null);
  const objetivo = foco >= 0 ? foco : sync ? (ver as number) - 1 : -1;
  React.useEffect(() => {
    if (objetivo < 0) return;
    const el = caja.current?.querySelector<HTMLElement>(`[data-pieza="${objetivo}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [objetivo]);

  const resalte = (i: number) =>
    foco === i
      ? { boxShadow: "0 0 0 3px rgba(236,72,153,.55), 0 10px 30px -6px rgba(236,72,153,.45)", scale: 1.04 }
      : { boxShadow: "0 0 0 0px rgba(236,72,153,0), 0 2px 6px rgba(0,0,0,.06)", scale: 1 };

  return (
    <div className={`relative h-full w-full overflow-hidden rounded-[28px] bg-gradient-to-br from-fuchsia-50 via-white to-sky-50 shadow-xl shadow-violet-500/15 ring-1 ring-violet-200/70 dark:from-[#1d1838] dark:via-[#161b33] dark:to-[#10233a] dark:ring-violet-400/20 ${compacto ? "p-3" : "p-4 sm:p-5"}`}>
      {/* hoja cuadriculada */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[.35] dark:opacity-[.12]"
        style={{ backgroundImage: "linear-gradient(#c7d2fe55 1px, transparent 1px), linear-gradient(90deg, #c7d2fe55 1px, transparent 1px)", backgroundSize: "22px 22px" }}
        aria-hidden
      />
      {onClose && (
        <button type="button" onClick={onClose} className="absolute right-3 top-3 z-10 grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-black/45 text-white backdrop-blur hover:bg-black/65" aria-label="Cerrar esquema">
          <span className="material-symbols-outlined text-[17px]">close</span>
        </button>
      )}
      <div ref={caja} className="@container relative h-full overflow-y-auto pr-1">
        {!esquema ? (
          <Boceto tema={tema} />
        ) : (
          <>
            <motion.h3
              className="mb-4 pr-8 text-center font-display text-[clamp(18px,2.4vw,26px)] font-black text-violet-800 dark:text-violet-200"
              initial={{ opacity: 0, y: -10, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.5 }}
            >
              {esquema.titulo || tema || "Esquema"}
            </motion.h3>

            {flujo.length > 0 && (
              <div className="mb-5 flex flex-wrap items-stretch justify-center gap-y-2">
                {flujo.map((p, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && (
                      <svg viewBox="0 0 40 20" className="mx-0.5 h-5 w-8 self-center" aria-hidden>
                        <path d="M2 10 H32 M24 3 L33 10 L24 17" fill="none" stroke="#c4b5fd" strokeWidth="2" strokeDasharray="3 4" strokeLinecap="round" opacity={visible(i) ? 0 : 0.6} />
                        <motion.path
                          d="M2 10 H32 M24 3 L33 10 L24 17"
                          fill="none"
                          stroke="#8b5cf6"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: visible(i) ? 1 : 0 }}
                          transition={{ delay: sync ? 0 : 0.35 + i * T_FLUJO - 0.18, duration: sync ? 0.35 : 0.3 }}
                        />
                      </svg>
                    )}
                    <Pieza i={i} visible={visible(i)}>
                      <motion.div
                        data-pieza={i}
                        className="relative flex h-full max-w-[11rem] items-center rounded-2xl border-2 border-violet-300 bg-white px-3 py-2 text-center text-[13.5px] font-bold leading-snug text-slate-800 dark:border-violet-400/50 dark:bg-[#2a2350] dark:text-slate-100"
                        initial={{ opacity: 0, scale: 0.6, y: 8 }}
                        animate={visible(i) ? { opacity: 1, y: 0, ...resalte(i) } : { opacity: 0, scale: 0.6, y: 8 }}
                        transition={{ delay: delay(i, 0.35 + i * T_FLUJO), type: "spring", stiffness: 260, damping: 18 }}
                      >
                        {sync && <Destello activo={visible(i)} />}
                        {p}
                      </motion.div>
                    </Pieza>
                  </React.Fragment>
                ))}
              </div>
            )}

            {bloques.length > 0 && (
              <div className={`grid gap-3 ${bloques.length === 1 ? "" : bloques.length === 2 || bloques.length === 4 ? "@md:grid-cols-2" : "@md:grid-cols-2 @3xl:grid-cols-3"}`}>
                {bloques.map((b, j) => {
                  const i = flujo.length + j;
                  const c = COLORES[j % COLORES.length];
                  const d = delay(i, t0 + j * T_CAJA);
                  const ve = visible(i);
                  return (
                    <Pieza key={j} i={i} visible={ve} redondo>
                      <motion.div
                        data-pieza={i}
                        className="relative h-full rounded-2xl bg-white/90 p-3 dark:bg-white/[.07]"
                        style={{ borderTop: `5px solid ${c}` }}
                        initial={{ opacity: 0, y: 18, rotate: j % 2 ? 2 : -2 }}
                        animate={ve ? { opacity: 1, y: 0, rotate: 0, ...resalte(i) } : { opacity: 0, y: 18, rotate: j % 2 ? 2 : -2 }}
                        transition={{ delay: d, type: "spring", stiffness: 220, damping: 20 }}
                      >
                        {sync && <Destello activo={ve} />}
                        <p className="mb-1.5 text-[15px] font-black" style={{ color: c }}>
                          {b.titulo}
                        </p>
                        <ul className="space-y-1 pl-4 text-[13.5px] font-semibold leading-snug text-slate-700 dark:text-slate-200">
                          {(b.puntos || []).slice(0, 7).map((pt, k) => (
                            <motion.li key={k} className="list-disc marker:text-slate-400" initial={{ opacity: 0, x: -8 }} animate={ve ? { opacity: 1, x: 0 } : { opacity: 0, x: -8 }} transition={{ delay: (ve ? d : 0) + 0.25 + k * (sync ? 0.35 : 0.16) }}>
                              {pt}
                            </motion.li>
                          ))}
                        </ul>
                      </motion.div>
                    </Pieza>
                  );
                })}
              </div>
            )}

            {esquema.nota && (
              <Pieza i={iNota} visible={visible(iNota)} redondo>
                <motion.p
                  data-pieza={iNota}
                  className="mt-4 rounded-2xl border-l-[6px] border-amber-400 bg-amber-50 px-3 py-2 text-[14px] font-bold text-amber-900 dark:bg-amber-400/10 dark:text-amber-200"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={visible(iNota) ? { opacity: 1, ...resalte(iNota) } : { opacity: 0, scale: 0.95 }}
                  transition={{ delay: delay(iNota, tNota) }}
                >
                  💡 {esquema.nota}
                </motion.p>
              </Pieza>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Hueco punteado donde va a aparecer una pieza (se desvanece cuando aparece). */
function Pieza({ i, visible, redondo, children }: { i: number; visible: boolean; redondo?: boolean; children: React.ReactNode }) {
  return (
    <div className="relative" data-hueco={i}>
      <motion.div
        aria-hidden
        className={`pointer-events-none absolute inset-0 border-2 border-dashed border-violet-300/70 dark:border-violet-400/30 ${redondo ? "rounded-2xl" : "rounded-2xl"}`}
        initial={false}
        animate={{ opacity: visible ? 0 : 1 }}
        transition={{ duration: 0.3 }}
      />
      {children}
    </div>
  );
}

/** Chispitas que saltan cuando aparece una pieza. */
function Destello({ activo }: { activo: boolean }) {
  if (!activo) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {[0, 1, 2, 3].map((k) => (
        <motion.span
          key={k}
          className="absolute text-[13px]"
          style={{ left: `${[8, 88, 15, 80][k]}%`, top: `${[5, 10, 80, 85][k]}%` }}
          initial={{ opacity: 0, scale: 0.2, y: 0 }}
          animate={{ opacity: [0, 1, 0], scale: [0.2, 1.2, 0.6], y: [0, -12, -18] }}
          transition={{ duration: 0.9, delay: 0.1 + k * 0.07 }}
        >
          {k % 2 ? "✨" : "⭐"}
        </motion.span>
      ))}
    </span>
  );
}

/** Mientras la IA arma el esquema: un lápiz que bocetea líneas. */
function Boceto({ tema }: { tema?: string }) {
  return (
    <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-3 text-center" role="status">
      <svg viewBox="0 0 220 120" className="w-[min(70%,260px)]" aria-hidden>
        {[0, 1, 2].map((i) => (
          <motion.rect
            key={i}
            x={12 + i * 70}
            y={i === 1 ? 14 : 34}
            width="56"
            height="40"
            rx="9"
            fill="none"
            stroke={COLORES[i]}
            strokeWidth="3"
            strokeDasharray="4 5"
            initial={{ pathLength: 0, opacity: 0.2 }}
            animate={{ pathLength: [0, 1, 1], opacity: [0.2, 1, 0.25] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.35 }}
          />
        ))}
        <motion.path d="M30 96 C 80 80, 140 112, 196 92" fill="none" stroke="#a78bfa" strokeWidth="3" strokeLinecap="round" animate={{ pathLength: [0, 1, 0] }} transition={{ duration: 2.4, repeat: Infinity }} />
        <motion.text x="0" y="0" fontSize="30" animate={{ x: [20, 170, 60, 180, 20], y: [80, 70, 40, 60, 80] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}>
          ✏️
        </motion.text>
      </svg>
      <p className="text-[13px] font-extrabold text-violet-700 dark:text-violet-200">Dibujando el esquema{tema ? ` de ${tema}` : ""}…</p>
    </div>
  );
}
