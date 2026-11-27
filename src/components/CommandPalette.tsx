import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePortalAjustes } from "../lib/portalAjustes";
import { AnimatePresence, motion } from "motion/react";
import { useApp } from "../context/AppContext";
import { useTheme } from "../lib/theme";

interface Item {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: string;
  keywords?: string;
  tab?: string; // pestaña a la que lleva (para esconderla si está oculta)
  run: () => void;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const DAYS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Paleta de comandos (Ctrl/⌘ + K): navegar, ejecutar acciones y buscar apuntes, tareas, clases y materias. */
export const CommandPalette: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const app = useApp();
  const { toggle: toggleTheme, resolved } = useTheme();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const go = (tab: string) => () => app.setActiveTab(tab);
  const { ocultas } = usePortalAjustes();

  const items = useMemo<Item[]>(() => {
    const base: Item[] = [
      { id: "n-hub", group: "Ir a", label: "Hub Central", icon: "grid_view", run: go("hub"), tab: "hub", keywords: "inicio panel resumen" },
      { id: "n-horario", group: "Ir a", label: "Horario Escolar", icon: "calendar_month", run: go("horario"), tab: "horario", keywords: "clases calendario semana" },
      { id: "n-calc", group: "Ir a", label: "Calculadora de Notas", icon: "calculate", run: go("calculadora"), tab: "calculadora", keywords: "promedio notas calificaciones semestre" },
      { id: "n-bot", group: "Ir a", label: "Asistente Cinnabot", icon: "smart_toy", run: go("cinnabot"), tab: "cinnabot", keywords: "ia chat tutor flashcards quiz" },
      { id: "n-apps", group: "Ir a", label: "Apps de estudio", icon: "apps", run: go("apps"), tab: "apps", keywords: "paginas clase preguntas atlas parcial lector inmunologia" },
      { id: "n-bib", group: "Ir a", label: "Biblioteca Material", icon: "book_5", run: go("biblioteca"), tab: "biblioteca", keywords: "pubmed libros pdf drive" },
      { id: "n-apu", group: "Ir a", label: "Apuntes Médicos", icon: "edit_note", run: go("apuntes"), tab: "apuntes", keywords: "notas resumenes" },
      { id: "n-cua", group: "Ir a", label: "Cuadernos", icon: "draw", run: go("cuadernos"), tab: "cuadernos", keywords: "apuntes escribir dibujar lapiz goodnotes tablero materias" },
      { id: "n-sem", group: "Ir a", label: "Mi semestre", icon: "event_note", run: go("semestre"), tab: "semestre", keywords: "horario notas calendario examen prueba ramo materia promedio semestre" },
      { id: "n-malla", group: "Ir a", label: "Malla curricular", icon: "school", run: go("malla"), tab: "malla", keywords: "malla curricular plan de estudios carrera semestres creditos asignaturas upb" },
      { id: "n-preg", group: "Ir a", label: "Preguntas", icon: "quiz", run: go("preguntas"), tab: "preguntas", keywords: "banco preguntas quiz examen practicar alternativas test" },
      { id: "n-per", group: "Ir a", label: "Mi Perfil", icon: "person", run: go("perfil"), tab: "perfil", keywords: "perfil ajustes" },
      {
        id: "a-pomo",
        group: "Acciones",
        label: app.pomodoroIsRunning ? "Pausar Pomodoro" : "Iniciar Pomodoro",
        icon: app.pomodoroIsRunning ? "pause" : "play_arrow",
        keywords: "timer foco concentración",
        run: () => (app.pomodoroIsRunning ? app.pausePomodoro() : app.startPomodoro()),
      },
      { id: "a-pomo-open", group: "Acciones", label: "Abrir Pomodoro", icon: "timer", run: () => app.setIsPomodoroModalOpen(true) },
      { id: "a-insp", group: "Acciones", label: "Inspiración del día", icon: "auto_awesome", run: () => app.getRandomInspiration(), keywords: "frase motivación" },
      {
        id: "a-theme",
        group: "Acciones",
        label: resolved === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro",
        icon: resolved === "dark" ? "light_mode" : "dark_mode",
        keywords: "tema oscuro claro noche",
        run: toggleTheme,
      },
    ];
    if (!app.isTasksConnected)
      base.push({ id: "a-tasks", group: "Acciones", label: "Conectar Google Tasks", icon: "task_alt", run: () => app.connectGoogleTasks() });
    base.push(
      app.user
        ? { id: "a-logout", group: "Acciones", label: "Cerrar sesión", icon: "logout", run: () => app.logout() }
        : { id: "a-login", group: "Acciones", label: "Iniciar sesión con Google", icon: "login", run: () => app.loginWithGoogle() }
    );

    const dynamic: Item[] = [];
    (app.notes || []).forEach((n: any) =>
      dynamic.push({ id: "note-" + n.id, group: "Apuntes", label: n.title, hint: n.subject, icon: "description", keywords: (n.tags || []).join(" ") + " " + (n.content || "").slice(0, 600), run: go("apuntes") })
    );
    (app.googleTasks || [])
      .filter((t: any) => t.status !== "completed")
      .forEach((t: any) => dynamic.push({ id: "task-" + t.id, group: "Tareas pendientes", label: t.title, hint: t.due ? String(t.due).slice(0, 10) : undefined, icon: "radio_button_unchecked", run: go("hub") }));
    (app.schedule || []).forEach((c: any) =>
      dynamic.push({ id: "cls-" + c.id, group: "Clases", label: c.title, hint: `${DAYS[c.dayOfWeek] || ""} ${c.startTime}–${c.endTime}`, icon: "school", keywords: c.location, run: go("horario") })
    );
    (app.subjects || []).forEach((s: any) =>
      dynamic.push({ id: "sub-" + s.id, group: "Materias", label: s.name, hint: `Promedio ${Number(s.currentAverage || 0).toFixed(1)}`, icon: "calculate", run: go("calculadora") })
    );
    (app.studySessions || []).forEach((s: any) =>
      dynamic.push({ id: "ses-" + s.id, group: "Sesiones de Cinnabot", label: s.topic, icon: "chat", run: () => { app.setActiveSessionId(s.id); app.setActiveTab("cinnabot"); } })
    );
    return [...base, ...dynamic].filter((i) => !i.tab || !ocultas.includes(i.tab));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.pomodoroIsRunning, app.isTasksConnected, app.user, app.notes, app.googleTasks, app.schedule, app.subjects, app.studySessions, resolved, ocultas]);

  const results = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return items.filter((i) => i.group === "Ir a" || i.group === "Acciones").slice(0, 12);
    const tokens = q.split(/\s+/);
    return items
      .map((i) => {
        const hay = norm(`${i.label} ${i.hint || ""} ${i.group} ${i.keywords || ""}`);
        if (!tokens.every((t) => hay.includes(t))) return null;
        const label = norm(i.label);
        const score = (label.startsWith(q) ? 3 : label.includes(q) ? 2 : 1) + (i.group === "Ir a" ? 0.5 : 0);
        return { i, score };
      })
      .filter(Boolean)
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, 30)
      .map((r: any) => r.i as Item);
  }, [items, query]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (item?: Item) => {
    if (!item) return;
    onClose();
    setTimeout(item.run, 60);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(results[active]);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  let lastGroup = "";
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-start justify-center bg-black/35 px-4 pt-[12vh] backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Buscar o ejecutar un comando"
            className="liquid-glass w-full max-w-xl overflow-hidden !rounded-3xl"
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            onKeyDown={onKeyDown}
          >
            <div className="flex items-center gap-3 border-b border-black/5 dark:border-white/10 px-5 py-4">
              <span className="material-symbols-outlined text-[color:var(--accent)]">search</span>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar apuntes, tareas, clases… o escribe un comando"
                className="w-full bg-transparent text-base font-bold text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink)]/40"
                aria-controls="cmd-list"
              />
              <span className="kbd">Esc</span>
            </div>
            <div id="cmd-list" ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
              {results.length === 0 && <p className="px-4 py-8 text-center text-sm font-bold text-[color:var(--ink)]/50">No encontré nada para “{query}” 🌸</p>}
              {results.map((item, idx) => {
                const header = item.group !== lastGroup ? item.group : null;
                lastGroup = item.group;
                return (
                  <React.Fragment key={item.id}>
                    {header && <div className="px-3 pb-1 pt-3 text-[11px] font-black uppercase tracking-wider text-[color:var(--ink)]/45">{header}</div>}
                    <button
                      data-idx={idx}
                      role="option"
                      aria-selected={idx === active}
                      onMouseEnter={() => setActive(idx)}
                      onClick={() => choose(item)}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors ${
                        idx === active ? "bg-[color:var(--accent)]/15" : ""
                      }`}
                    >
                      <span className={`material-symbols-outlined text-xl ${idx === active ? "text-[color:var(--accent)]" : "text-[color:var(--ink)]/50"}`}>{item.icon}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-[color:var(--ink)]">{item.label}</span>
                      {item.hint && <span className="shrink-0 text-xs font-bold text-[color:var(--ink)]/45">{item.hint}</span>}
                      {idx === active && <span className="kbd">↵</span>}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-black/5 dark:border-white/10 px-5 py-2.5 text-[11px] font-bold text-[color:var(--ink)]/45">
              <span>
                <span className="kbd">↑</span> <span className="kbd">↓</span> navegar · <span className="kbd">↵</span> abrir
              </span>
              <span>
                <span className="kbd">Ctrl</span> + <span className="kbd">K</span>
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
