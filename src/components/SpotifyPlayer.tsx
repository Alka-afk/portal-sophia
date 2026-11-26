// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import React from "react";
import {
  clearSpotifyToken,
  getSpotifyPlayback,
  getSpotifyToken,
  handleSpotifyRedirect,
  setSpotifyPlayback,
  setSpotifyVolume,
  spotifyNext,
  spotifyPrevious,
  startSpotifyLogin,
} from "../lib/spotify";

export const SpotifyPlayer = () => {
  const [t14, e] = React.useState(false),
    [n, r] = React.useState(null),
    [i, a] = React.useState(50),
    [s, o] = React.useState(false),
    [l, c] = React.useState(false),
    h = React.useRef(null);
  (React.useEffect(() => {
    (async () => {
      const w = await handleSpotifyRedirect();
      e(!!w);
    })();
  }, []),
    React.useEffect(() => {
      if (!t14) {
        r(null);
        return;
      }
      let B = true;
      const w = async () => {
        const k = await getSpotifyPlayback();
        B && (k ? (r(k), s || a(k.volumePercent)) : getSpotifyToken() || e(false));
      };
      w();
      const T = setInterval(() => !document.hidden && w(), 2500); // con la pestaña escondida no pregunta
      return () => {
        ((B = false), clearInterval(T));
      };
    }, [t14, s]));
  const d = async () => {
      if (!n || l) return;
      c(true);
      const B = !n.isPlaying;
      (r((w) => (w ? { ...w, isPlaying: B } : null)),
        await setSpotifyPlayback(n.isPlaying),
        setTimeout(async () => {
          const w = await getSpotifyPlayback();
          (w && r(w), c(false));
        }, 400));
    },
    p = async () => {
      l ||
        (c(true),
        await spotifyNext(),
        setTimeout(async () => {
          const B = await getSpotifyPlayback();
          (B && r(B), c(false));
        }, 500));
    },
    g = async () => {
      l ||
        (c(true),
        await spotifyPrevious(),
        setTimeout(async () => {
          const B = await getSpotifyPlayback();
          (B && r(B), c(false));
        }, 500));
    },
    y = (B) => {
      const w = Number(B.target.value);
      (a(w),
        o(true),
        h.current && clearTimeout(h.current),
        (h.current = setTimeout(async () => {
          (await setSpotifyVolume(w), o(false));
        }, 200)));
    },
    b = () => {
      (clearSpotifyToken(), e(false), r(null));
    };
  if (!t14)
    return (
      <div className="p-3 mx-2 rounded-2xl bg-[color:var(--b-white)]/70 backdrop-blur-md border border-[color:var(--o-white)] shadow-2xs text-center space-y-2 transition-all">
        <div className="flex items-center justify-center gap-1.5 text-xs font-black text-[color:var(--t-slate-700)]">
          <span className="material-symbols-outlined text-[color:var(--t-x1db954)] text-base">music_note</span>
          <span>Spotify Música de Estudio</span>
        </div>
        <p className="text-[11px] font-semibold text-[color:var(--t-slate-400)] leading-tight">
          Sincroniza tu música y contrólala mientras estudias 🌸
        </p>
        <button
          type="button"
          onClick={startSpotifyLogin}
          className="w-full py-1.5 px-3 rounded-full bg-[color:var(--b-x1db954)] hover:bg-[color:var(--b-x1aa34a)] text-white text-[11px] font-black flex items-center justify-center gap-1.5 shadow-sm shadow-[#1db954]/30 hover:scale-102 transition-all cursor-pointer border border-[color:var(--o-white)]/60"
        >
          <span className="text-xs">🟢</span>
          <span>Conectar con Spotify</span>
        </button>
      </div>
    );
  if (!n)
    return (
      <div className="p-3 mx-2 rounded-2xl bg-[color:var(--b-white)]/70 backdrop-blur-md border border-[color:var(--o-white)] shadow-2xs space-y-2 transition-all">
        <div className="flex items-center justify-between text-xs font-black text-[color:var(--t-slate-700)]">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[color:var(--b-x1db954)] animate-pulse" />
            <span className="text-[11px]">Spotify Conectado</span>
          </div>
          <button
            type="button"
            onClick={b}
            title="Desconectar Spotify"
            className="text-[10px] text-[color:var(--t-slate-400)] hover:text-[color:var(--t-red-500)] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-xs">logout</span>
          </button>
        </div>
        <p className="text-[11px] font-semibold text-[color:var(--t-slate-400)] text-center py-1">
          Abre Spotify en tu PC o móvil para reproducir música 🎧🌸
        </p>
      </div>
    );
  const C = n.durationMs > 0 ? Math.min(100, (n.progressMs / n.durationMs) * 100) : 0;
  return (
    <div className="p-3 mx-2 rounded-2xl bg-[color:var(--b-white)]/75 backdrop-blur-md border border-[color:var(--o-white)] shadow-2xs space-y-2.5 transition-all text-left">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${n.isPlaying ? "bg-[color:var(--b-x1db954)] animate-pulse" : "bg-[color:var(--b-x94a3b8)]"}`} />
          <span className="text-[10px] font-black uppercase text-[color:var(--t-x0369a1)] tracking-wider truncate max-w-[120px]">
            {n.deviceName || "Spotify"}
          </span>
        </div>
        <button
          type="button"
          onClick={b}
          title="Desconectar Spotify"
          className="text-[color:var(--t-x94a3b8)] hover:text-[color:var(--t-xef4444)] transition-colors p-0.5"
        >
          <span className="material-symbols-outlined text-xs">power_settings_new</span>
        </button>
      </div>
      <div className="flex items-center gap-2.5">
        <div className="relative w-11 h-11 shrink-0">
          {n.albumArtUrl ? (
            <img
              src={n.albumArtUrl}
              alt={n.album}
              className={`w-11 h-11 rounded-xl object-cover shadow-sm border border-[color:var(--o-white)] ${n.isPlaying ? "ring-2 ring-[color:var(--o-x7dd3fc)]" : ""}`}
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-[color:var(--b-xbae6fd)] flex items-center justify-center text-lg">🎵</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h5 className="text-xs font-black text-[color:var(--t-x0369a1)] truncate leading-tight" title={n.title}>
            {n.title}
          </h5>
          <p className="text-[10px] font-semibold text-[color:var(--t-x64748b)] truncate leading-tight mt-0.5" title={n.artist}>
            {n.artist}
          </p>
        </div>
      </div>
      <div className="w-full bg-[color:var(--b-xe2e8f0)] h-1 rounded-full overflow-hidden">
        <div
          className="bg-gradient-to-r from-[var(--b-x38bdf8)] to-[var(--b-xec4899)] h-full rounded-full transition-all duration-300"
          style={{ width: `${C}%` }}
        />
      </div>
      <div className="flex items-center justify-center gap-3 pt-0.5">
        <button
          type="button"
          onClick={g}
          className="w-7 h-7 rounded-full bg-[color:var(--b-white)] hover:bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] flex items-center justify-center shadow-2xs hover:scale-105 transition-all cursor-pointer"
          title="Canción anterior"
        >
          <span className="material-symbols-outlined text-sm">skip_previous</span>
        </button>
        <button
          type="button"
          onClick={d}
          className="w-8 h-8 rounded-full bg-gradient-to-r from-[var(--b-x0284c7)] to-[var(--b-x0369a1)] hover:from-[var(--b-x0369a1)] hover:to-[var(--b-x0284c7)] text-white flex items-center justify-center shadow-md shadow-[#0369a1]/30 hover:scale-110 transition-all cursor-pointer"
          title={n.isPlaying ? "Pausar" : "Reproducir"}
        >
          <span className="material-symbols-outlined text-base">{n.isPlaying ? "pause" : "play_arrow"}</span>
        </button>
        <button
          type="button"
          onClick={p}
          className="w-7 h-7 rounded-full bg-[color:var(--b-white)] hover:bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] flex items-center justify-center shadow-2xs hover:scale-105 transition-all cursor-pointer"
          title="Siguiente canción"
        >
          <span className="material-symbols-outlined text-sm">skip_next</span>
        </button>
      </div>
      <div className="flex items-center gap-1.5 pt-0.5 px-1">
        <span className="material-symbols-outlined text-xs text-[color:var(--t-x64748b)]">
          {i === 0 ? "volume_off" : i < 50 ? "volume_down" : "volume_up"}
        </span>
        <input
          type="range"
          min="0"
          max="100"
          value={i}
          onChange={y}
          className="w-full h-1 bg-[color:var(--b-xbae6fd)]/60 rounded-lg appearance-none cursor-pointer accent-[color:var(--t-x0369a1)]"
          title={`Volumen: ${i}%`}
        />
        <span className="text-[9px] font-bold text-[color:var(--t-x64748b)] w-5 text-right">{i}%</span>
      </div>
    </div>
  );
};
