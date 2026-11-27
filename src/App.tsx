import React, { Suspense, lazy, useEffect, useState } from "react";
import { iniciarReposo } from "./lib/reposo";
import { ajustesActuales, usePortalAjustes } from "./lib/portalAjustes";
import { EncabezadoAuto } from "./components/EncabezadoAuto";
import { AnimatePresence } from "motion/react";
import { AppProvider, useApp } from "./context/AppContext";
import { Sidebar } from "./components/Sidebar";
import { PomodoroMini } from "./components/PomodoroMini";
import { PomodoroModal } from "./components/PomodoroModal";
import { InspirationModal } from "./components/InspirationModal";
import { SurpriseLetterModal } from "./components/SurpriseLetterModal";
import { Toaster } from "./components/Toaster";
import { ThemeToggle } from "./components/ThemeToggle";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { SkyDecor } from "./components/SkyDecor";

// Cada pestaña se descarga solo cuando se usa (el portal abre mucho más rápido)
const loaders = {
  hub: () => import("./components/HubCentral").then((m) => ({ default: m.HubCentral })),
  semestre: () => import("./components/semestre/MiSemestre").then((m) => ({ default: m.MiSemestre })),
  malla: () => import("./components/MallaCurricular").then((m) => ({ default: m.MallaCurricular })),
  horario: () => import("./components/HorarioEscolar").then((m) => ({ default: m.HorarioEscolar })),
  calculadora: () => import("./components/CalculadoraNotas").then((m) => ({ default: m.CalculadoraNotas })),
  cinnabot: () => import("./components/cinnabot/ChatCinnabot").then((m) => ({ default: m.AsistenteCinnabot })),
  biblioteca: () => import("./components/BibliotecaMaterial").then((m) => ({ default: m.BibliotecaMaterial })),
  apuntes: () => import("./components/ApuntesMedicos").then((m) => ({ default: m.ApuntesMedicos })),
  cuadernos: () => import("./components/Cuadernos").then((m) => ({ default: m.Cuadernos })),
  preguntas: () => import("./components/Preguntas").then((m) => ({ default: m.Preguntas })),
  perfil: () => import("./components/MiPerfil").then((m) => ({ default: m.MiPerfil })),
  apps: () => import("./components/AppsSection").then((m) => ({ default: m.AppsSection })),
};
const Tabs: Record<string, React.LazyExoticComponent<React.ComponentType<any>>> = Object.fromEntries(
  Object.entries(loaders).map(([key, load]) => [key, lazy(load)])
);
const UpdateBanner = lazy(() => import("./components/UpdateBanner"));
const SecretAdminPanel = lazy(() => import("./components/SecretAdminPanel").then((m) => ({ default: m.SecretAdminPanel })));
const Mantencion = lazy(() => import("./components/sorpresa/Mantencion"));
const CommandPalette = lazy(() => import("./components/CommandPalette").then((m) => ({ default: m.CommandPalette })));

const TabSkeleton = () => (
  <div className="space-y-5" aria-busy="true" aria-label="Cargando">
    <div className="skeleton h-28 w-full" />
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="skeleton h-64 lg:col-span-2" />
      <div className="skeleton h-64" />
    </div>
    <div className="skeleton h-40 w-full" />
  </div>
);

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

const MainContent = () => {
  const {
    activeTab,
    setActiveTab,
    setIsPomodoroModalOpen,
    pomodoroIsRunning,
    activeSurpriseMessage,
    isSurpriseModalOpen,
    setIsSurpriseModalOpen,
    isSecretAdminOpen,
    setIsSecretAdminOpen,
    surpriseMessages,
    sharePresence,
  } = useApp();
  const { ocultas, encabezadoAuto } = usePortalAjustes();
  // si la pestaña abierta se escondió desde el panel de admin, va a la primera que se vea
  useEffect(() => {
    if (!ocultas.includes(activeTab)) return;
    const libre = ["hub", "semestre", "malla", "horario", "calculadora", "cinnabot", "apps", "biblioteca", "apuntes", "cuadernos", "preguntas", "perfil"].find((t) => !ocultas.includes(t));
    if (libre) setActiveTab(libre);
  }, [ocultas, activeTab, setActiveTab]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sorpresa, setSorpresa] = useState(false); // botón rojo «?» → pantalla «En mantención» (futuro juego 3D)
  const cerrarSorpresa = React.useCallback(() => setSorpresa(false), []);
  const [paletteMounted, setPaletteMounted] = useState(false);
  useEffect(() => {
    if (paletteOpen) setPaletteMounted(true);
  }, [paletteOpen]);

  // Atajos globales: Ctrl/⌘+K abre la paleta de comandos
  useEffect(() => {
    const tabs = ["hub", "horario", "calculadora", "cinnabot", "apps", "biblioteca", "apuntes", "cuadernos", "preguntas", "perfil"];
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        const t = tabs[Number(e.key) - 1];
        if (!ajustesActuales().ocultas.includes(t)) setActiveTab(t);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Precarga una pestaña solo cuando se va a abrir (mouse encima, foco o dedo en su botón del menú),
  // en vez de bajarlas todas al entrar: la página ocupa bastante menos memoria.
  useEffect(() => {
    const hecho = new Set<string>();
    const precargar = (e: Event) => {
      const id = (e.target as HTMLElement | null)?.closest?.("[data-tab]")?.getAttribute("data-tab");
      if (!id || hecho.has(id) || !(id in loaders)) return;
      hecho.add(id);
      (loaders as Record<string, () => Promise<unknown>>)[id]().catch(() => hecho.delete(id));
    };
    for (const n of ["pointerover", "focusin", "touchstart"]) document.addEventListener(n, precargar, { passive: true });
    return () => {
      for (const n of ["pointerover", "focusin", "touchstart"]) document.removeEventListener(n, precargar);
    };
  }, []);
  // Reposo: congela lo decorativo cuando nadie está usando la página
  useEffect(() => iniciarReposo(), []);

  const Tab = Tabs[activeTab] || Tabs.horario;

  return (
    <div className="min-h-screen ambient-mesh-bg text-[color:var(--ink)] flex relative overflow-x-hidden font-['Nunito',sans-serif]">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] glass-pill-btn rounded-full px-4 py-2 text-sm font-black">
        Saltar al contenido
      </a>
      <SkyDecor />
      <Sidebar />
      <main
        id="contenido"
        data-portal-main
        className={`relative flex-1 min-w-0 min-h-screen pb-28 md:pb-10 px-3 sm:px-5 lg:px-6 max-w-[1680px] mx-auto w-full ${activeTab === "cinnabot" ? "pt-2 sm:pt-3" : "pt-3 sm:pt-4"}`}
      >
        {activeTab !== "cinnabot" && (
          <EncabezadoAuto
            auto={encabezadoAuto}
            avisos={
              <>
                {activeSurpriseMessage && <span className="animate-bounce text-[13px]">💌</span>}
                {pomodoroIsRunning && <span className="material-symbols-outlined text-[15px] text-[color:var(--accent)]">timer</span>}
              </>
            }
          >
          <header data-portal-topbar className="mb-5 liquid-glass px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                onDoubleClick={() => setIsSecretAdminOpen(true)}
                className="w-10 h-10 shrink-0 rounded-2xl bg-gradient-to-br from-sky-100/90 to-pink-100/90 dark:from-sky-400/20 dark:to-pink-400/20 border border-white/80 dark:border-white/10 flex items-center justify-center text-xl shadow-sm float-animation cursor-default select-none"
                title="☁️ Portal Sophia"
              >
                ☁️
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[color:var(--accent)] flex items-center gap-1.5 truncate">
                  <span className="hidden lg:inline">Portal Médico</span>
                  <span className="bg-gradient-to-r from-[#ec4899] to-[#f43f5e] dark:from-[#f9a8d4] dark:to-[#fb7185] bg-clip-text text-transparent font-extrabold">Sophia :)</span>
                </h1>
                <span className="text-[11px] font-semibold text-[color:var(--ink)]/55 hidden lg:block truncate">Cinnamoroll Medical Scholar 🌸</span>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {sharePresence && (
                <button
                  onClick={() => setActiveTab("perfil")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-black text-emerald-700 dark:text-emerald-300"
                  title="Estás compartiendo tu actividad (dispositivo y pestaña) con Ale. Toca para ir a Mi Perfil y cambiarlo."
                  aria-label="Actividad compartida con Ale. Abrir Mi Perfil para cambiarlo"
                >
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  <span className="hidden lg:inline">Actividad compartida</span>
                </button>
              )}
              <button
                onClick={() => setPaletteOpen(true)}
                className="hidden sm:flex items-center gap-2 rounded-full glass-pill-btn px-3.5 py-2 text-xs font-bold text-[color:var(--ink)]/60 cursor-pointer"
                title="Buscar o ejecutar un comando"
              >
                <span className="material-symbols-outlined text-base">search</span>
                <span>Buscar</span>
                <span className="kbd kbd-hint">{isMac ? "⌘" : "Ctrl"} K</span>
              </button>
              <button onClick={() => setPaletteOpen(true)} className="sm:hidden w-9 h-9 rounded-full glass-pill-btn flex items-center justify-center cursor-pointer" aria-label="Buscar">
                <span className="material-symbols-outlined text-lg text-[color:var(--accent)]">search</span>
              </button>
              {activeSurpriseMessage && (
                <button
                  onClick={() => setIsSurpriseModalOpen(true)}
                  className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-pink-400 via-rose-400 to-indigo-400 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-pink-400/30 hover:scale-105 active:scale-95 transition-transform cursor-pointer border border-white/50"
                  title="¡Tienes una carta especial hoy! 💖"
                >
                  <span className="animate-bounce">💌</span>
                  <span className="hidden sm:inline">Carta Especial</span>
                </button>
              )}
              <button
                onClick={() => setSorpresa(true)}
                className="boton-sorpresa grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border-2 border-white/70 text-[17px] font-black text-white"
                title="?"
                aria-label="Sorpresa"
                data-boton-sorpresa
              >
                ?
              </button>
              {pomodoroIsRunning ? (
                <div onClick={() => setIsPomodoroModalOpen(true)} className="cursor-pointer">
                  <PomodoroMini compact />
                </div>
              ) : (
                <button
                  onClick={() => setIsPomodoroModalOpen(true)}
                  className="w-9 h-9 sm:w-auto sm:px-4 sm:py-2 rounded-full glass-pill-btn text-[color:var(--accent)] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  title="Pomodoro Rápido"
                >
                  <span className="material-symbols-outlined text-base">timer</span>
                  <span className="hidden sm:inline">Pomodoro</span>
                </button>
              )}
              <ThemeToggle />
            </div>
          </header>
          </EncabezadoAuto>
        )}
        <ErrorBoundary resetKey={activeTab}>
          <Suspense fallback={<TabSkeleton />}>
            <AnimatePresence mode="wait">
              <Tab key={activeTab} />
            </AnimatePresence>
          </Suspense>
        </ErrorBoundary>
      </main>
      <PomodoroModal />
      {sorpresa && (
        <Suspense fallback={null}>
          <Mantencion onCerrar={cerrarSorpresa} />
        </Suspense>
      )}
      <InspirationModal />
      <Toaster />
      <SurpriseLetterModal message={activeSurpriseMessage} isOpen={isSurpriseModalOpen} onClose={() => setIsSurpriseModalOpen(false)} />
      <Suspense fallback={null}>
        <UpdateBanner />
        {isSecretAdminOpen && <SecretAdminPanel isOpen={isSecretAdminOpen} onClose={() => setIsSecretAdminOpen(false)} messages={surpriseMessages} />}
        {(paletteOpen || paletteMounted) && <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />}
      </Suspense>
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <MainContent />
    </AppProvider>
  );
}
