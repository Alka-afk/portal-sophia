/**
 * Pantalla del juego de nubes: el lienzo 3D, el marcador (corazones, estrellas, tiempo, avance),
 * los controles táctiles para celular/tablet y las pantallas de inicio, pausa y meta.
 * Teclado: flechas o WASD para moverse (en todas direcciones), Espacio para saltar, Esc para pausa.
 * En celular/tablet: joystick a la izquierda y botón de salto a la derecha.
 */
import React from "react";
import { JuegoNubes, type EstadoJuego } from "./motor";
import { NIVEL_1 } from "./nivel";

const tiempo = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function Juego({ onSalir }: { onSalir: () => void }) {
  const lienzo = React.useRef<HTMLCanvasElement>(null);
  const motor = React.useRef<JuegoNubes | null>(null);
  const [est, setEst] = React.useState<EstadoJuego | null>(null);
  const [empezo, setEmpezo] = React.useState(false);
  const empezoRef = React.useRef(false);
  empezoRef.current = empezo;
  const [error, setError] = React.useState("");
  const tactil = React.useMemo(() => typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches, []);

  React.useEffect(() => {
    if (!lienzo.current) return;
    let m: JuegoNubes;
    try {
      m = new JuegoNubes(lienzo.current, NIVEL_1, setEst, { liviano: document.documentElement.classList.contains("liviano") });
    } catch (e) {
      setError("Este navegador no pudo abrir el mundo 3D (WebGL).");
      return;
    }
    motor.current = m;
    if ((import.meta as any).env?.DEV) (window as any).__nubes = m; // solo en desarrollo, para las pruebas
    m.pausar(true);
    m.iniciar();
    const tam = () => m.redimensionar();
    window.addEventListener("resize", tam);
    const apretadas = new Set<string>();
    const direccion = () => {
      const h = (k: string[]) => k.some((x) => apretadas.has(x));
      m.entrada.x = (h(["arrowright", "d"]) ? 1 : 0) - (h(["arrowleft", "a"]) ? 1 : 0);
      m.entrada.z = (h(["arrowdown", "s"]) ? 1 : 0) - (h(["arrowup", "w"]) ? 1 : 0);
    };
    const teclas = (abajo: boolean) => (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowleft", "a", "arrowright", "d", "arrowup", "w", "arrowdown", "s"].includes(k)) {
        if (abajo) apretadas.add(k);
        else apretadas.delete(k);
        direccion();
      } else if ([" ", "k", "j", "enter"].includes(k)) m.entrada.salto = abajo;
      else if (k === "escape" && abajo) {
        if (empezoRef.current && m.fase !== "ganado") m.pausar(m.fase !== "pausa");
        return;
      } else return;
      e.preventDefault();
    };
    const bajar = teclas(true),
      subir = teclas(false);
    window.addEventListener("keydown", bajar, true);
    window.addEventListener("keyup", subir, true);
    const blur = () => {
      apretadas.clear();
      m.entrada = { x: 0, z: 0, salto: false };
    };
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("resize", tam);
      window.removeEventListener("keydown", bajar, true);
      window.removeEventListener("keyup", subir, true);
      window.removeEventListener("blur", blur);
      m.destruir();
      motor.current = null;
    };
  }, []);

  const jugar = () => {
    setEmpezo(true);
    motor.current?.pausar(false);
  };
  const otraVez = () => {
    motor.current?.reiniciar();
    motor.current?.pausar(false);
  };
  // botón de salto táctil: mantener apretado para planear
  const salto = {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      if (motor.current) motor.current.entrada.salto = true;
    },
    onPointerUp: () => motor.current && (motor.current.entrada.salto = false),
    onPointerCancel: () => motor.current && (motor.current.entrada.salto = false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  return (
    <div className="juego-nubes fixed inset-0 z-[410] select-none overflow-hidden bg-[#c7e6ff]" data-juego>
      <canvas ref={lienzo} className="absolute inset-0 h-full w-full touch-none" />

      {/* marcador */}
      {empezo && est && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-4">
          <div className="flex items-center gap-2">
            <div className="juego-chip flex gap-0.5 text-[20px] sm:text-[24px]" aria-label={`${est.vidas} corazones`}>
              {[0, 1, 2].map((i) => (
                <span key={i} className={i < est.vidas ? "" : "opacity-25 grayscale"}>
                  💗
                </span>
              ))}
            </div>
            <div className="juego-chip text-[15px] font-black tabular-nums sm:text-[17px]" data-estrellas>
              ⭐ {est.estrellas}/{est.total}
            </div>
          </div>
          <div className="hidden w-[min(320px,30vw)] sm:block">
            <div className="juego-chip !px-2 !py-1.5">
              <div className="relative h-2.5 rounded-full bg-sky-100">
                <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-pink-400" style={{ width: `${est.avance * 100}%` }} />
                <span className="absolute -top-[9px] text-[16px]" style={{ left: `calc(${est.avance * 100}% - 8px)` }}>
                  ☁️
                </span>
                <span className="absolute -top-[9px] -right-1 text-[15px]">💖</span>
              </div>
            </div>
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="juego-chip text-[14px] font-black tabular-nums">⏱ {tiempo(est.tiempo)}</div>
            <button type="button" onClick={() => motor.current?.pausar(true)} className="juego-chip cursor-pointer !px-3 text-[15px] font-black" aria-label="Pausa" data-pausa>
              ❚❚
            </button>
          </div>
        </div>
      )}

      {/* controles táctiles */}
      {empezo && tactil && est?.fase === "jugando" && (
        <>
          <Joystick onMover={(x, z) => motor.current && Object.assign(motor.current.entrada, { x, z })} />
          <button type="button" {...salto} className="juego-tecla juego-tecla-salto absolute right-5 bottom-6" aria-label="Saltar">
            ⤒
          </button>
        </>
      )}

      {/* inicio */}
      {!empezo && !error && (
        <Panel>
          <p className="text-[12px] font-black tracking-[.2em] text-sky-500 uppercase">Nivel 1</p>
          <h1 className="font-display mt-1 text-[clamp(30px,6vw,46px)] leading-none font-black text-slate-800">
            Valle de <span className="bg-gradient-to-r from-sky-400 to-pink-400 bg-clip-text text-transparent">Nubes</span>
          </h1>
          <p className="mt-3 text-[14px] font-semibold text-slate-500">Ayuda a la Nubecita a llegar al corazón 💖 juntando todas las estrellas.</p>
          <div className="mt-4 grid grid-cols-2 gap-2 text-left text-[12.5px] font-bold text-slate-600">
            <span className="juego-ayuda">{tactil ? "🕹️ Joystick" : "Flechas / WASD"}: moverse</span>
            <span className="juego-ayuda">{tactil ? "⤒" : "Espacio"}: saltar</span>
            <span className="juego-ayuda">En el aire: salta otra vez</span>
            <span className="juego-ayuda">Mantén el salto: planear</span>
            <span className="juego-ayuda">Pisa a los nubarrones 😠</span>
            <span className="juego-ayuda">Nube rosa: ¡rebota!</span>
          </div>
          <button type="button" onClick={jugar} className="juego-boton mt-5" data-jugar autoFocus>
            ▶ Jugar
          </button>
          <button type="button" onClick={onSalir} className="mt-2 cursor-pointer text-[13px] font-bold text-slate-400 hover:text-slate-600">
            Salir
          </button>
        </Panel>
      )}

      {/* pausa */}
      {empezo && est?.fase === "pausa" && (
        <Panel>
          <h2 className="font-display text-[34px] font-black text-slate-800">Pausa ☁️</h2>
          <button type="button" onClick={() => motor.current?.pausar(false)} className="juego-boton mt-4">
            ▶ Seguir
          </button>
          <button type="button" onClick={otraVez} className="juego-boton-suave mt-2">
            ↻ Empezar de nuevo
          </button>
          <button type="button" onClick={onSalir} className="mt-3 cursor-pointer text-[13px] font-bold text-slate-400 hover:text-slate-600">
            Salir del juego
          </button>
        </Panel>
      )}

      {/* meta */}
      {empezo && est?.fase === "ganado" && (
        <Panel>
          <div className="text-[54px] leading-none">💖</div>
          <h2 className="font-display mt-2 text-[34px] font-black text-slate-800">¡Llegaste!</h2>
          <p className="mt-1 text-[15px] font-bold text-slate-500">
            ⭐ {est.estrellas} de {est.total} estrellas · ⏱ {tiempo(est.tiempo)}
          </p>
          {est.estrellas === est.total && <p className="mt-2 text-[14px] font-black text-pink-500">¡Todas las estrellas! Eres increíble ✨</p>}
          <button type="button" onClick={otraVez} className="juego-boton mt-5">
            ↻ Jugar otra vez
          </button>
          <button type="button" onClick={onSalir} className="mt-3 cursor-pointer text-[13px] font-bold text-slate-400 hover:text-slate-600">
            Salir
          </button>
        </Panel>
      )}

      {error && (
        <Panel>
          <p className="text-[15px] font-bold text-slate-600">{error}</p>
          <button type="button" onClick={onSalir} className="juego-boton mt-4">
            Volver
          </button>
        </Panel>
      )}
    </div>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-white/25 p-4">
      <div className="juego-panel w-full max-w-md rounded-[32px] px-6 py-7 text-center">{children}</div>
    </div>
  );
}

/** Joystick táctil: se arrastra la perilla; devuelve x (−1…1) y z (−1 = hacia el fondo … 1 = hacia la cámara). */
function Joystick({ onMover }: { onMover: (x: number, z: number) => void }) {
  const base = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState({ x: 0, y: 0 });
  const R = 46;
  const mover = (e: React.PointerEvent) => {
    const b = base.current!.getBoundingClientRect();
    let x = e.clientX - (b.left + b.width / 2),
      y = e.clientY - (b.top + b.height / 2);
    const l = Math.hypot(x, y);
    if (l > R) (x = (x / l) * R), (y = (y / l) * R);
    setPos({ x, y });
    const fx = x / R,
      fy = y / R;
    onMover(Math.abs(fx) < 0.15 ? 0 : fx, Math.abs(fy) < 0.15 ? 0 : fy);
  };
  const soltar = () => {
    setPos({ x: 0, y: 0 });
    onMover(0, 0);
  };
  return (
    <div
      ref={base}
      className="juego-joystick absolute bottom-6 left-5"
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        mover(e);
      }}
      onPointerMove={(e) => e.buttons && mover(e)}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      aria-label="Joystick"
      data-joystick
    >
      <div className="juego-perilla" style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }} />
    </div>
  );
}
