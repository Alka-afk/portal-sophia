/**
 * La sorpresa (primera parte): al tocar el botón rojo «?» del encabezado aparece una pantalla blanca
 * «EN MANTENCIÓN», con conos, barreras y cinta de obra. Aquí va a vivir el juego 3D más adelante.
 */
import React from "react";

const Juego = React.lazy(() => import("./juego/Juego"));

/* ---------- piezas de obra (dibujos propios) ---------- */
function Cono({ alto = 120, className = "", style }: { alto?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 100 120" width={(alto * 100) / 120} height={alto} className={className} style={style} aria-hidden>
      <defs>
        <linearGradient id="cono-g" x1="0" x2="1">
          <stop offset="0" stopColor="#ff7a1a" />
          <stop offset=".55" stopColor="#ff9a3c" />
          <stop offset="1" stopColor="#e85d04" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="114" rx="46" ry="5" fill="rgba(0,0,0,.12)" />
      <rect x="6" y="100" width="88" height="12" rx="3" fill="#e85d04" />
      <path d="M40 8 Q50 2 60 8 L82 100 H18 Z" fill="url(#cono-g)" />
      <path d="M33.5 36 H66.5 L70.6 53 H29.4 Z" fill="#fff" />
      <path d="M26 66 H74 L78 82 H22 Z" fill="#fff" />
    </svg>
  );
}

function Barrera({ ancho = 260 }: { ancho?: number }) {
  return (
    <svg viewBox="0 0 260 150" width={ancho} height={(ancho * 150) / 260} aria-hidden>
      <defs>
        <pattern id="franjas" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="20" height="40" fill="#ef4444" />
          <rect x="20" width="20" height="40" fill="#fff" />
        </pattern>
      </defs>
      <ellipse cx="130" cy="144" rx="120" ry="5" fill="rgba(0,0,0,.1)" />
      <path d="M30 40 L12 142 M44 40 L62 142 M216 40 L198 142 M230 40 L248 142" stroke="#64748b" strokeWidth="7" strokeLinecap="round" />
      <rect x="6" y="38" width="248" height="34" rx="6" fill="url(#franjas)" stroke="#475569" strokeWidth="2" />
      <rect x="20" y="88" width="220" height="20" rx="5" fill="url(#franjas)" stroke="#475569" strokeWidth="2" />
      <circle cx="37" cy="26" r="11" className="mant-luz" fill="#fbbf24" />
      <circle cx="223" cy="26" r="11" className="mant-luz mant-luz-2" fill="#fbbf24" />
      <rect x="31" y="34" width="12" height="6" fill="#334155" />
      <rect x="217" y="34" width="12" height="6" fill="#334155" />
    </svg>
  );
}

function Casco() {
  return (
    <svg viewBox="0 0 120 80" width={96} height={64} aria-hidden>
      <path d="M14 58 Q14 10 60 8 Q106 10 106 58 Z" fill="#facc15" />
      <path d="M54 9 h12 v46 h-12z" fill="#eab308" />
      <rect x="4" y="56" width="112" height="12" rx="6" fill="#eab308" />
      <path d="M30 26 Q38 16 50 14" stroke="#fff8" strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Cinta({ arriba }: { arriba: boolean }) {
  return (
    <div className={`mant-cinta absolute left-[-10%] w-[120%] ${arriba ? "top-[7%] -rotate-[4deg]" : "bottom-[24%] rotate-[3deg]"}`} aria-hidden>
      <div className={`mant-cinta-texto ${arriba ? "" : "mant-cinta-reversa"}`}>
        {Array.from({ length: 16 }, (_, i) => (
          <span key={i}>⚠ EN MANTENCIÓN ⚠ NO PASAR</span>
        ))}
      </div>
    </div>
  );
}

export default function Mantencion({ onCerrar }: { onCerrar: () => void }) {
  const [avance, setAvance] = React.useState(0);
  const [listo, setListo] = React.useState(false); // la carga «termina» y aparece la entrada al juego
  const [jugando, setJugando] = React.useState(false);
  const jugandoRef = React.useRef(false);
  jugandoRef.current = jugando;
  React.useEffect(() => {
    const t = setInterval(() => setAvance((a) => Math.min(100, a + 4 + Math.random() * 9)), 450);
    const k = (e: KeyboardEvent) => e.key === "Escape" && !jugandoRef.current && onCerrar();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      clearInterval(t);
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [onCerrar]);
  React.useEffect(() => {
    if (avance >= 100 && !listo) setTimeout(() => setListo(true), 600);
  }, [avance, listo]);

  return (
    <div className="mant fixed inset-0 z-[400] overflow-hidden bg-white text-slate-800" role="dialog" aria-label="En mantención" data-mantencion>
      <Cinta arriba />
      <Cinta arriba={false} />

      <button type="button" onClick={onCerrar} className="absolute top-4 left-4 z-10 flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-[13px] font-extrabold text-slate-600 shadow-sm transition hover:bg-slate-50" data-volver>
        ← Volver
      </button>

      <div className="relative z-[5] flex h-full flex-col items-center justify-center px-6 pb-[18vh] text-center">
        <div className="mant-casco mb-2">
          <Casco />
        </div>
        <h1 className="mant-titulo font-display text-[clamp(40px,9vw,104px)] leading-none font-black tracking-tight">
          EN MANTENCIÓN
        </h1>
        <p className="mt-4 max-w-md text-[clamp(14px,1.8vw,18px)] font-bold text-slate-500">Estamos construyendo algo especial aquí. Vuelve pronto… 🚧</p>
        <div className="mt-6 w-[min(360px,80vw)]">
          <div className="h-4 overflow-hidden rounded-full border-2 border-slate-800 bg-white p-[2px]">
            <div className="mant-barra h-full rounded-full transition-[width] duration-700" style={{ width: `${avance}%` }} />
          </div>
          <p className="mt-1.5 text-[12px] font-black tracking-wider text-slate-400 tabular-nums">{avance >= 100 ? "¡LISTO! (más o menos…)" : `CARGANDO… ${Math.floor(avance)} %`}</p>
        </div>
        {listo && (
          <button type="button" onClick={() => setJugando(true)} className="mant-entrar mt-6 cursor-pointer rounded-full px-7 py-3 text-[16px] font-black" data-entrar>
            🔨 Entrar de todos modos
          </button>
        )}
      </div>

      {/* la obra */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] flex items-end justify-center gap-[3vw] pb-[3vh]">
        <Cono alto={92} className="mant-cae" style={{ animationDelay: ".05s" }} />
        <Cono alto={128} className="mant-cae mant-bambolea" style={{ animationDelay: ".25s" }} />
        <div className="mant-cae hidden sm:block" style={{ animationDelay: ".45s" }}>
          <Barrera ancho={250} />
        </div>
        <Cono alto={110} className="mant-cae" style={{ animationDelay: ".65s" }} />
        <Cono alto={78} className="mant-cae mant-bambolea hidden md:block" style={{ animationDelay: ".85s", animationDuration: "0.7s, 3.4s" }} />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3vh] bg-slate-100" aria-hidden />
      {jugando && (
        <React.Suspense fallback={<div className="fixed inset-0 z-[410] grid place-items-center bg-[#c7e6ff] text-[18px] font-black text-sky-700">Inflando nubes… ☁️</div>}>
          <Juego onSalir={() => setJugando(false)} />
        </React.Suspense>
      )}
    </div>
  );
}
