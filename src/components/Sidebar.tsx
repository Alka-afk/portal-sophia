import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useApp } from "../context/AppContext";
import { PomodoroMini } from "./PomodoroMini";
import { SpotifyPlayer } from "./SpotifyPlayer";

interface NavItem {
  id: string;
  label: string;
  short: string;
  icon: string;
}
const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Estudio",
    items: [
      { id: "hub", label: "Hub Central", short: "Hub", icon: "grid_view" },
      { id: "horario", label: "Horario Escolar", short: "Horario", icon: "calendar_month" },
      { id: "calculadora", label: "Calculadora de Notas", short: "Notas", icon: "calculate" },
    ],
  },
  {
    title: "Aprender",
    items: [
      { id: "cinnabot", label: "Asistente Cinnabot", short: "Cinnabot", icon: "smart_toy" },
      { id: "apps", label: "Apps de estudio", short: "Apps", icon: "apps" },
      { id: "biblioteca", label: "Biblioteca", short: "Biblioteca", icon: "book_5" },
      { id: "apuntes", label: "Apuntes Médicos", short: "Apuntes", icon: "edit_note" },
    ],
  },
  { title: "Yo", items: [{ id: "perfil", label: "Mi Perfil", short: "Perfil", icon: "person" }] },
];
const ALL = GROUPS.flatMap((g) => g.items);
const spring = { type: "spring", stiffness: 520, damping: 38 } as const;

/** Barra lateral completa (laptop ancho) → riel compacto (tablet / laptop chico) → dock inferior (móvil). */
export const Sidebar: React.FC = () => {
  const { activeTab, setActiveTab, profile, user, loginWithGoogle, logout, pomodoroIsRunning, pomodoroTimeLeft, pomodoroDuration, getRandomInspiration } = useApp();
  const [musicOpen, setMusicOpen] = useState(false);
  const musicRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!musicOpen) return;
    const close = (e: MouseEvent) => {
      if (!musicRef.current?.contains(e.target as Node)) setMusicOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [musicOpen]);

  const avatar = (size: string) => (
    <button
      onClick={() => setActiveTab("perfil")}
      className={`relative ${size} shrink-0 cursor-pointer overflow-hidden rounded-full border-2 border-white/90 dark:border-white/20 bg-gradient-to-br from-white to-sky-100 dark:from-sky-400/20 dark:to-pink-400/20 shadow-md float-animation`}
      title="Ver mi perfil"
      aria-label="Ver mi perfil"
    >
      <img
        alt=""
        className="h-full w-full object-contain p-0.5"
        src="/cinna.gif"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = "none";
        }}
      />
      {user && <span className="absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" title="Sesión iniciada" />}
    </button>
  );

  /* ============ BARRA COMPLETA (≥ xl) ============ */
  const full = (
    <aside data-portal-sidebar className="liquid-glass hidden xl:flex flex-col fixed left-0 top-0 z-40 h-screen w-72 !rounded-[0_36px_36px_0] py-5" aria-label="Navegación principal">
      <div className="flex flex-col items-center px-6 pb-4 text-center">
        {avatar("h-24 w-24")}
        <h2 onClick={() => setActiveTab("perfil")} className="mt-3 cursor-pointer font-display text-xl font-bold text-[color:var(--brand)]">
          Hola, {profile.name.split(" ")[0]}
        </h2>
        <p className="text-[11px] font-bold text-[color:var(--ink)]/55">{profile.career}</p>
      </div>

      <nav className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-3.5 pb-2">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <p className="px-3 pb-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-[color:var(--ink)]/40">{g.title}</p>
            <div className="space-y-1">
              {g.items.map((item) => {
                const active = activeTab === item.id;
                const index = ALL.findIndex((i) => i.id === item.id) + 1;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    aria-current={active ? "page" : undefined}
                    title={`${item.label} (Alt+${index})`}
                    className={`group relative flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-2.5 text-left text-sm font-extrabold transition-colors ${
                      active ? "text-[color:var(--brand)]" : "text-[color:var(--ink)]/65 hover:text-[color:var(--ink)] hover:bg-white/40 dark:hover:bg-white/5"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-pill-full"
                        transition={spring}
                        className="absolute inset-0 rounded-2xl border border-white/80 dark:border-white/15 shadow-sm"
                        style={{ background: "linear-gradient(120deg, var(--nav-active-a), var(--nav-active-b))" }}
                      />
                    )}
                    <span className={`material-symbols-outlined relative text-[22px] transition-transform group-hover:scale-110 ${active ? "fill-1" : ""}`}>{item.icon}</span>
                    <span className="relative">{item.label}</span>
                    {active && <span className="relative ml-auto h-1.5 w-1.5 rounded-full bg-[color:var(--blush)]" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {(pomodoroIsRunning || pomodoroTimeLeft < pomodoroDuration) && (
        <div className="px-3 pt-2">
          <PomodoroMini />
        </div>
      )}
      <div className="px-3 pt-2">
        <SpotifyPlayer />
      </div>
      <div className="flex items-center justify-between px-6 pt-3 text-[10px] font-bold text-[color:var(--ink)]/45">
        <button onClick={getRandomInspiration} className="flex cursor-pointer items-center gap-1 hover:text-[color:var(--blush)]">
          <span className="material-symbols-outlined text-sm">favorite</span> Inspiración
        </button>
        {user ? (
          <button onClick={logout} className="cursor-pointer hover:text-rose-500">
            Cerrar sesión
          </button>
        ) : (
          <button onClick={loginWithGoogle} className="cursor-pointer hover:text-[color:var(--brand)]">
            Iniciar sesión
          </button>
        )}
      </div>
    </aside>
  );

  /* ============ RIEL COMPACTO (md – xl) ============ */
  const rail = (
    <aside data-portal-sidebar className="liquid-glass hidden md:flex xl:hidden flex-col items-center fixed left-0 top-0 z-40 h-screen w-[5.5rem] !rounded-[0_30px_30px_0] py-4" aria-label="Navegación principal">
      {avatar("h-14 w-14")}
      <nav className="no-scrollbar mt-4 flex flex-1 flex-col items-center gap-1.5 overflow-y-auto px-2">
        {ALL.map((item, i) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? "page" : undefined}
              title={`${item.label} (Alt+${i + 1})`}
              className={`relative flex w-[4.25rem] cursor-pointer flex-col items-center gap-0.5 rounded-2xl py-2 text-[10px] font-extrabold transition-colors ${
                active ? "text-[color:var(--brand)]" : "text-[color:var(--ink)]/60 hover:text-[color:var(--ink)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="nav-pill-rail"
                  transition={spring}
                  className="absolute inset-0 rounded-2xl border border-white/80 dark:border-white/15 shadow-sm"
                  style={{ background: "linear-gradient(160deg, var(--nav-active-a), var(--nav-active-b))" }}
                />
              )}
              <span className={`material-symbols-outlined relative text-[26px] ${active ? "fill-1" : ""}`}>{item.icon}</span>
              <span className="relative leading-none">{item.short}</span>
            </button>
          );
        })}
      </nav>
      <div ref={musicRef} className="relative mt-2">
        <button
          onClick={() => setMusicOpen((v) => !v)}
          className="glass-pill-btn flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-emerald-500"
          title="Música de estudio (Spotify)"
          aria-label="Música de estudio"
          aria-expanded={musicOpen}
        >
          <span className="material-symbols-outlined text-xl">music_note</span>
        </button>
        <AnimatePresence>
          {musicOpen && (
            <motion.div
              initial={{ opacity: 0, x: -10, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -8, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="liquid-glass absolute bottom-0 left-[4.2rem] z-50 w-72 !rounded-3xl p-1"
            >
              <SpotifyPlayer />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );

  /* ============ DOCK INFERIOR (móvil) ============ */
  const dock = (
    <nav data-portal-dock className="liquid-glass md:hidden fixed inset-x-2.5 bottom-2.5 z-50 flex items-center justify-around !rounded-[28px] px-1.5 pb-1.5 pt-1.5 safe-bottom" aria-label="Navegación principal">
      {ALL.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-w-[3.1rem] flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 text-[10px] font-extrabold ${active ? "text-[color:var(--brand)]" : "text-[color:var(--ink)]/55"}`}
          >
            {active && (
              <motion.span
                layoutId="nav-pill-dock"
                transition={spring}
                className="absolute inset-0 rounded-2xl border border-white/80 dark:border-white/15 shadow-sm"
                style={{ background: "linear-gradient(160deg, var(--nav-active-a), var(--nav-active-b))" }}
              />
            )}
            <span className={`material-symbols-outlined relative text-[24px] ${active ? "fill-1" : ""}`}>{item.icon}</span>
            <span className="relative leading-none">{item.short}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      {full}
      {rail}
      {dock}
    </>
  );
};
