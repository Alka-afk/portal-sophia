import React, { useEffect, useRef, useState } from "react";
import { ImagenAnimada } from "./ImagenAnimada";
import { usePortalAjustes } from "../lib/portalAjustes";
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
export const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Estudio",
    items: [
      { id: "hub", label: "Hub Central", short: "Hub", icon: "grid_view" },
      { id: "semestre", label: "Mi semestre", short: "Semestre", icon: "event_note" },
      { id: "malla", label: "Malla curricular", short: "Malla", icon: "school" },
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
      { id: "cuadernos", label: "Cuadernos", short: "Cuadernos", icon: "draw" },
      { id: "preguntas", label: "Preguntas", short: "Preguntas", icon: "quiz" },
    ],
  },
  { title: "Yo", items: [{ id: "perfil", label: "Mi Perfil", short: "Perfil", icon: "person" }] },
];
export const NAV_ITEMS = GROUPS.flatMap((g) => g.items);
const spring = { type: "spring", stiffness: 520, damping: 38 } as const;

/** Menú lateral plegable (laptop y tablet) → dock inferior (móvil). */
export const Sidebar: React.FC = () => {
  const { activeTab, setActiveTab, profile, user, loginWithGoogle, logout, pomodoroIsRunning, pomodoroTimeLeft, pomodoroDuration, getRandomInspiration } = useApp();
  const { ocultas } = usePortalAjustes();
  // ¿Pantalla grande con mouse? → empieza abierto ("anclado") y se encoge a los 10 s sin tocarlo.
  const hoverCapable = () =>
    typeof window !== "undefined" && window.matchMedia("(min-width: 1280px) and (hover: hover) and (pointer: fine)").matches;
  const [expanded, setExpanded] = useState(hoverCapable);
  const [docked, setDocked] = useState(hoverCapable); // anclado = empuja el contenido; si no, se abre encima
  const asideRef = useRef<HTMLElement>(null);
  const idleTimer = useRef<number | undefined>(undefined);
  const leaveTimer = useRef<number | undefined>(undefined);
  const inside = useRef(false);

  const collapse = () => {
    window.clearTimeout(idleTimer.current);
    window.clearTimeout(leaveTimer.current);
    setDocked(false);
    setExpanded(false);
  };
  const armIdle = () => {
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => {
      if (!inside.current) collapse();
      else armIdle();
    }, 10000);
  };
  const touchIdle = () => {
    if (docked) armIdle();
  };
  const hoverOpen = () => {
    inside.current = true;
    window.clearTimeout(leaveTimer.current);
    setExpanded(true);
  };
  const hoverClose = () => {
    inside.current = false;
    if (docked) return armIdle();
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => setExpanded(false), 450);
  };

  // Al abrir la página: 10 s para usarlo antes de que se encoja.
  useEffect(() => {
    if (docked) armIdle();
    return () => {
      window.clearTimeout(idleTimer.current);
      window.clearTimeout(leaveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Avisa al resto del portal si el menú está abierto (el chat de las apps se achica mientras tanto)
  useEffect(() => {
    document.documentElement.classList.toggle("nav-expanded", expanded);
    return () => document.documentElement.classList.remove("nav-expanded");
  }, [expanded]);

  // El contenido se corre a la derecha solo mientras está anclado.
  useEffect(() => {
    document.documentElement.classList.toggle("nav-docked", docked);
    return () => document.documentElement.classList.remove("nav-docked");
  }, [docked]);

  // Tablet: tocar fuera del menú lo cierra.
  useEffect(() => {
    if (!expanded || docked) return;
    const close = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && !asideRef.current?.contains(e.target as Node)) setExpanded(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [expanded, docked]);

  const avatar = (size: string) => (
    <button
      onClick={() => setActiveTab("perfil")}
      className={`relative ${size} shrink-0 cursor-pointer overflow-hidden rounded-full border-2 border-white/90 dark:border-white/20 bg-gradient-to-br from-white to-sky-100 dark:from-sky-400/20 dark:to-pink-400/20 shadow-md float-animation`}
      title="Ver mi perfil"
      aria-label="Ver mi perfil"
    >
      <ImagenAnimada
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

  /* ============ MENÚ LATERAL PLEGABLE (≥ md) ============
     Computador: se abre completo; si en 10 s no lo tocas se encoge a solo íconos.
     Al pasar el cursor por encima vuelve a abrirse (encima del contenido) y se encoge al salir.
     Tablet / pantallas táctiles: empieza en íconos y se abre con la pestaña de la flecha. */
  const expandedW = 288;
  const railW = 88;
  const t = { type: "spring", stiffness: 260, damping: 30, mass: 0.9 } as const;
  const fade = { duration: 0.22, ease: "easeOut" } as const;

  const side = (
    <motion.aside
      ref={asideRef}
      data-portal-sidebar
      data-expanded={expanded ? "1" : "0"}
      initial={false}
      animate={{ width: expanded ? expandedW : railW }}
      transition={t}
      onPointerEnter={(e) => e.pointerType === "mouse" && hoverOpen()}
      onPointerLeave={(e) => e.pointerType === "mouse" && hoverClose()}
      onPointerMove={touchIdle}
      onPointerDown={touchIdle}
      onFocus={(e) => (e.target as HTMLElement).matches(":focus-visible") && setExpanded(true)}
      onKeyDown={(e) => e.key === "Escape" && collapse()}
      className={`liquid-glass hidden md:flex flex-col fixed left-0 top-0 z-40 h-screen !rounded-[0_32px_32px_0] transition-shadow duration-300 ${
        expanded && !docked ? "shadow-2xl shadow-sky-900/20" : ""
      }`}
      aria-label="Navegación principal"
    >
      <div className="flex h-full w-full flex-col overflow-hidden py-5">
        <div className="flex flex-col items-center px-3 pb-3 text-center">
          <motion.div initial={false} animate={{ width: expanded ? 96 : 56, height: expanded ? 96 : 56 }} transition={t}>
            {avatar("h-full w-full")}
          </motion.div>
          <motion.div
            initial={false}
            animate={{ opacity: expanded ? 1 : 0, height: expanded ? "auto" : 0, y: expanded ? 0 : -6 }}
            transition={fade}
            className="w-[264px] overflow-hidden"
            aria-hidden={!expanded}
          >
            <h2 onClick={() => setActiveTab("perfil")} className="mt-3 cursor-pointer whitespace-nowrap font-display text-xl font-bold text-[color:var(--brand)]">
              Hola, {profile.name.split(" ")[0]}
            </h2>
            <p className="whitespace-nowrap text-[11px] font-bold text-[color:var(--ink)]/55">{profile.career}</p>
          </motion.div>
        </div>

        <nav className="no-scrollbar flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-3.5 pb-2">
          {GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !ocultas.includes(i.id)) }))
            .filter((g) => g.items.length)
            .map((g, gi) => (
            <div key={g.title}>
              <div className="relative h-6">
                <motion.p
                  initial={false}
                  animate={{ opacity: expanded ? 1 : 0, x: expanded ? 0 : -10 }}
                  transition={fade}
                  className="absolute inset-0 whitespace-nowrap px-3 pt-1 text-[10px] font-black uppercase tracking-[0.14em] text-[color:var(--ink)]/40"
                >
                  {g.title}
                </motion.p>
                <motion.span
                  initial={false}
                  animate={{ opacity: expanded || gi === 0 ? 0 : 1, scaleX: expanded ? 0.3 : 1 }}
                  transition={fade}
                  className="absolute left-[18px] top-3 h-px w-6 rounded-full bg-[color:var(--ink)]/20"
                  aria-hidden
                />
              </div>
              <div className="space-y-1">
                {g.items.map((item) => {
                  const active = activeTab === item.id;
                  const index = NAV_ITEMS.findIndex((i) => i.id === item.id) + 1;
                  return (
                    <button
                      key={item.id}
                      data-tab={item.id}
                      onClick={() => {
                        setActiveTab(item.id);
                        if (!docked && !hoverCapable()) collapse();
                      }}
                      aria-current={active ? "page" : undefined}
                      aria-label={item.label}
                      title={expanded ? `${item.label} (Alt+${index})` : item.label}
                      className={`group relative flex h-11 w-full cursor-pointer items-center gap-3.5 rounded-2xl pl-[18px] pr-3 text-left text-sm font-extrabold transition-colors ${
                        active ? "text-[color:var(--brand)]" : "text-[color:var(--ink)]/65 hover:text-[color:var(--ink)] hover:bg-white/40 dark:hover:bg-white/5"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="nav-pill-side"
                          transition={spring}
                          className="absolute inset-0 rounded-2xl border border-white/80 dark:border-white/15 shadow-sm"
                          style={{ background: "linear-gradient(120deg, var(--nav-active-a), var(--nav-active-b))" }}
                        />
                      )}
                      <span className={`material-symbols-outlined relative shrink-0 text-[24px] transition-transform group-hover:scale-110 ${active ? "fill-1" : ""}`}>{item.icon}</span>
                      <motion.span
                        initial={false}
                        animate={{ opacity: expanded ? 1 : 0, x: expanded ? 0 : -8 }}
                        transition={fade}
                        className="relative whitespace-nowrap"
                      >
                        {item.label}
                      </motion.span>
                      {active && expanded && <span className="relative ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--blush)]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <AnimatePresence initial={false} mode="popLayout">
          {expanded ? (
            <motion.div
              key="extras-full"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.12, duration: 0.25 } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              className="w-[288px]"
            >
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
            </motion.div>
          ) : (
            <motion.div
              key="extras-rail"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1, transition: { delay: 0.15 } }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.1 } }}
              className="flex w-[88px] justify-center pt-2"
            >
              <button
                onClick={() => setExpanded(true)}
                className="glass-pill-btn flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-emerald-500"
                title="Música de estudio (Spotify)"
                aria-label="Música de estudio"
              >
                <span className="material-symbols-outlined text-xl">music_note</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Pestaña con flecha: abre / cierra el menú (pensada para tablet, también funciona con mouse) */}
      <motion.button
        type="button"
        onClick={() => (expanded ? collapse() : setExpanded(true))}
        whileHover={{ scaleY: 1.06, x: 2 }}
        whileTap={{ scale: 0.92 }}
        className="liquid-glass absolute -right-[22px] top-[calc(50%-48px)] flex h-24 w-[22px] cursor-pointer items-center justify-center !rounded-[0_14px_14px_0] border-l-0 !bg-white/90 dark:!bg-slate-800/90 shadow-md text-[color:var(--brand)]"
        aria-label={expanded ? "Encoger el menú" : "Abrir el menú"}
        aria-expanded={expanded}
        title={expanded ? "Encoger el menú" : "Abrir el menú"}
      >
        <motion.span initial={false} animate={{ rotate: expanded ? 180 : 0 }} transition={t} className="material-symbols-outlined text-[18px]">
          chevron_right
        </motion.span>
      </motion.button>
    </motion.aside>
  );

  /* ============ DOCK INFERIOR (móvil) ============ */
  const dock = (
    <nav data-portal-dock className="liquid-glass md:hidden fixed inset-x-2.5 bottom-2.5 z-50 flex items-center justify-around !rounded-[28px] px-1.5 pb-1.5 pt-1.5 safe-bottom" aria-label="Navegación principal">
      {NAV_ITEMS.filter((i) => !ocultas.includes(i.id)).map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            data-tab={item.id}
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
      {side}
      {dock}
    </>
  );
};
