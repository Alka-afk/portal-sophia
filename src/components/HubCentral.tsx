// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import React from "react";
import { ImagenAnimada } from "./ImagenAnimada";
import { AnimatePresence } from "motion/react";
import { collection } from "firebase/firestore";
import { motion } from "motion/react";
import { onSnapshot } from "firebase/firestore";
import { useApp, usePomodoroTiempo } from "../context/AppContext";
import { DEFAULT_EVALS, promedioDb } from "../lib/promedioFirebase";
import { CinnabotLogo } from "./CinnabotLogo";
const ClaseCinnabot = React.lazy(() => import("./ClaseCinnabot"));

export const HubCentral = () => {
  var Te;
  const [claseOpen, setClaseOpen] = React.useState(false);
  const {
      profile,
      subjects,
      schedule,
      setActiveTab,
      getRandomInspiration,
      pomodoroMinutes,
      pomodoroSeconds,
      pomodoroTimeLeft,
      pomodoroDuration,
      adjustPomodoroMinutes,
      pomodoroIsRunning,
      pomodoroPhase,
      pomodoroSubject,
      setPomodoroSubject,
      startPomodoro,
      pausePomodoro,
      resetPomodoro,
      skipPomodoro,
      completedPomodoros,
      googleTasks,
      isTasksConnected,
      connectGoogleTasks,
      syncAllTasksWithGoogle,
      addNewGoogleTask,
      toggleGoogleTask,
      deleteGoogleTask,
      isTasksLoading,
    } = { ...useApp(), ...usePomodoroTiempo() },
    [H, L] = React.useState(""),
    [U, O] = React.useState(null),
    [W, j] = React.useState(false),
    [X, te] = React.useState(false),
    [ne, q] = React.useState([]),
    [P, Z] = React.useState([]),
    [$, pe] = React.useState([]),
    [Ce, xe] = React.useState([]),
    [Se, Ve] = React.useState([]),
    [Ie, Pe] = React.useState([]),
    [nt, xt] = React.useState(() => localStorage.getItem("currentProfileId") || null);
  React.useEffect(() => {
    const Fe = onSnapshot(collection(promedioDb, "perfiles"), (Ge) => {
        const fe = Ge.docs.map((K) => ({
          id: K.id,
          nombre: K.data().nombre || "Sin nombre",
          emoji: K.data().emoji || "\u{1F338}",
          createdAt: K.data().createdAt || 0,
        }));
        (fe.sort((K, we) => (K.createdAt || 0) - (we.createdAt || 0)), q(fe));
        const se = localStorage.getItem("currentProfileId");
        if (fe.length > 0) {
          const K = fe.find((we) => we.id === se);
          xt(K ? K.id : fe[0].id);
        }
      }),
      Be = onSnapshot(collection(promedioDb, "evaluaciones"), (Ge) => {
        Z(
          Ge.docs.map((fe) => ({
            id: fe.id,
            profileId: fe.data().profileId,
            materia: fe.data().materia,
            titulo: fe.data().titulo,
            calificacion:
              fe.data().calificacion !== void 0 && fe.data().calificacion !== null ? Number(fe.data().calificacion) : null,
            peso: Number(fe.data().peso ?? 0),
          })),
        );
      }),
      He = onSnapshot(collection(promedioDb, "custom_evals"), (Ge) => {
        pe(
          Ge.docs.map((fe) => ({
            id: fe.id,
            profileId: fe.data().profileId,
            materia: fe.data().materia,
            titulo: fe.data().titulo,
            pesoPorDefecto: Number(fe.data().pesoPorDefecto ?? 0),
            createdAt: fe.data().createdAt,
          })),
        );
      }),
      F = onSnapshot(collection(promedioDb, "hidden_evals"), (Ge) => {
        xe(
          Ge.docs.map((fe) => ({
            id: fe.id,
            profileId: fe.data().profileId,
            materia: fe.data().materia,
            titulo: fe.data().titulo,
          })),
        );
      }),
      me = onSnapshot(collection(promedioDb, "custom_ramos"), (Ge) => {
        Ve(
          Ge.docs.map((fe) => ({
            id: fe.id,
            profileId: fe.data().profileId,
            nombre: fe.data().nombre,
            createdAt: fe.data().createdAt,
          })),
        );
      }),
      ke = onSnapshot(collection(promedioDb, "hidden_ramos"), (Ge) => {
        Pe(Ge.docs.map((fe) => ({ id: fe.id, profileId: fe.data().profileId, materia: fe.data().materia })));
      });
    return () => {
      (Fe(), Be(), He(), F(), me(), ke());
    };
  }, []);
  const {
      averageGpa,
      totalMateriasCount,
      evaluatedMateriasCount,
      activeProfile,
      calculatedMateriasList,
    } = React.useMemo(() => {
      const Fe = ne.find((je) => je.id === nt) || ne[0] || null,
        Be = Fe ? Fe.id : nt;
      if (!Be)
        return {
          averageGpa:
            subjects.length > 0
              ? (subjects.reduce((Je, ht) => Je + (ht.currentAverage || 0), 0) / subjects.length).toFixed(2)
              : "0.0",
          totalMateriasCount: subjects.length,
          evaluatedMateriasCount: 0,
          activeProfile: null,
          calculatedMateriasList: [],
        };
      const He = Ie.filter((je) => je.profileId === Be).map((je) => je.materia),
        F = Se.filter((je) => je.profileId === Be),
        me = $.filter((je) => je.profileId === Be),
        ke = P.filter((je) => je.profileId === Be),
        Ge = Ce.filter((je) => je.profileId === Be),
        fe = {};
      (Object.keys(DEFAULT_EVALS).forEach((je) => {
        He.includes(je) || (fe[je] = DEFAULT_EVALS[je]);
      }),
        F.forEach((je) => {
          fe[je.nombre] = [];
        }));
      const se = Object.keys(fe);
      let K = 0,
        we = 0;
      return (
        se.forEach((je) => {
          const ht = (fe[je] || []).filter((It) => !Ge.some((Xt) => Xt.materia === je && Xt.titulo === It.titulo)),
            Xe = me
              .filter((It) => It.materia === je)
              .map((It) => ({ titulo: It.titulo, pesoPorDefecto: It.pesoPorDefecto, isCustom: true })),
            Bt = [...ht.map((It) => ({ ...It, isCustom: false })), ...Xe];
          let bt = 0,
            et = 0;
          if (
            (Bt.forEach((It) => {
              const Xt = ke.find((tr) => tr.materia === je && tr.titulo === It.titulo),
                xn =
                  (Xt == null ? void 0 : Xt.peso) !== void 0 && (Xt == null ? void 0 : Xt.peso) !== null
                    ? Xt.peso
                    : It.pesoPorDefecto;
              (Xt == null ? void 0 : Xt.calificacion) !== null &&
                (Xt == null ? void 0 : Xt.calificacion) !== void 0 &&
                !isNaN(Xt.calificacion) &&
                ((bt += xn), (et += Xt.calificacion * (xn / 100)));
            }),
            bt > 0)
          ) {
            const It = et / (bt / 100);
            ((K += It), we++);
          }
        }),
        {
          averageGpa: we > 0 ? (K / we).toFixed(2) : "0.0",
          totalMateriasCount: se.length,
          evaluatedMateriasCount: we,
          activeProfile: Fe,
          calculatedMateriasList: se,
        }
      );
    }, [ne, nt, Ie, Se, $, P, Ce, subjects]),
    ce = String(pomodoroMinutes).padStart(2, "0"),
    Ee = String(pomodoroSeconds).padStart(2, "0"),
    $e = pomodoroDuration > 0 ? Math.max(0, Math.min(100, ((pomodoroDuration - pomodoroTimeLeft) / pomodoroDuration) * 100)) : 0,
    st = schedule[0],
    Ae = async (Fe) => {
      (Fe.preventDefault(), H.trim() && (await addNewGoogleTask(H.trim()), L("")));
    },
    ae = React.useMemo(() => {
      const Fe = /* @__PURE__ */ new Date(),
        Be = Fe.getFullYear(),
        He = String(Fe.getMonth() + 1).padStart(2, "0"),
        F = String(Fe.getDate()).padStart(2, "0"),
        me = `${Be}-${He}-${F}`;
      return googleTasks.filter((ke) => (ke.due ? ke.due.split("T")[0] >= me : true));
    }, [googleTasks]);
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="space-y-8 max-w-7xl mx-auto"
    >
      <section className="liquid-glass p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-48 h-48 bg-gradient-to-br from-[var(--b-pink-200)]/40 to-[var(--b-sky-200)]/40 rounded-full blur-3xl pointer-events-none" />
        <div className="flex-1 text-center md:text-left z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-[color:var(--b-white)]/80 backdrop-blur-md rounded-full text-xs font-black text-[color:var(--t-x0284c7)] mb-3 shadow-2xs border border-[color:var(--o-white)]">
            <span className="material-symbols-outlined text-sm text-[color:var(--t-xec4899)]">local_hospital</span>
            <span>
              {"Semestre Activo: "}
              {profile.semester}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[color:var(--t-slate-700)] tracking-tight">
            {"¡Hola, "}
            {profile.title || "Sophia Ruiz"}! 🌸
          </h1>
          <p className="text-sm sm:text-base font-semibold text-[color:var(--t-slate-400)] mt-2 max-w-xl">"{profile.bio}"</p>
          <div className="mt-5 flex flex-wrap gap-3 justify-center md:justify-start">
            <button
              onClick={getRandomInspiration}
              className="glass-pill-btn text-[color:var(--t-xec4899)] font-extrabold text-xs sm:text-sm px-5 py-2.5 rounded-full flex items-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">auto_awesome</span>Inspiración Diaria
            </button>
            <button
              data-tab="cinnabot" onClick={() => setActiveTab("cinnabot")}
              className="bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white font-extrabold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-md shadow-sky-400/25 hover:scale-103 transition-all flex items-center gap-2 cursor-pointer border border-[color:var(--o-white)]/60"
            >
              <span className="material-symbols-outlined text-lg">psychology</span>Tutor IA Cinnabot
            </button>
          </div>
        </div>
        <div className="relative z-10 flex flex-col items-center">
          <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-[color:var(--b-white)]/80 p-2 border-2 border-[color:var(--o-white)] shadow-xl float-animation flex items-center justify-center backdrop-blur-md">
            <ImagenAnimada
              src={
                (Te = profile.avatarUrl) != null && Te.startsWith("http") && !profile.avatarUrl.includes("unsplash")
                  ? profile.avatarUrl
                  : "/cinna.gif"
              }
              alt="Avatar Sophia"
              className="w-full h-full object-contain rounded-full"
              onError={(Fe) => {
                Fe.target.src = "/cinna.gif";
              }}
            />
          </div>
          <span className="mt-2 text-xs font-black text-[color:var(--t-slate-700)] bg-[color:var(--b-white)]/90 px-3.5 py-1 rounded-full border border-[color:var(--o-white)] shadow-xs flex items-center gap-1">
            <span>{activeProfile ? `${activeProfile.emoji} ${activeProfile.nombre}` : "\u{1F338} Sophia Ruiz"}</span>
          </span>
        </div>
      </section>
      {/* Clases con Cinnabot */}
      <section className="liquid-glass relative overflow-hidden p-5 sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -left-10 -bottom-16 h-52 w-52 rounded-full bg-gradient-to-br from-violet-300/40 to-sky-300/40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-gradient-to-br from-pink-300/40 to-amber-200/40 blur-3xl" />
        <div className="relative flex flex-col items-center gap-4 lg:flex-row">
          <CinnabotLogo mood="happy" className="w-28 shrink-0 drop-shadow-lg sm:w-32" />
          <div className="flex-1 text-center lg:text-left">
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-100/80 px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider text-violet-700 dark:bg-white/10 dark:text-violet-200">Nuevo ✨</span>
            <h3 className="mt-1 font-display text-xl font-bold text-[color:var(--t-slate-700)] sm:text-2xl">Clases con Cinnabot 🎓</h3>
            <p className="mt-1 text-sm font-semibold text-[color:var(--t-slate-400)]">Elige materia y tema: Cinnabot te explica hablando, con imágenes, videos y animaciones. Interrúmpela cuando quieras y pídele que te haga preguntas. O sube tus documentos (un banco de preguntas, un apunte…) y Cinnabot 3D los lee, razona y te arma la clase.</p>
          </div>
          <div className="flex shrink-0 flex-col items-stretch gap-2">
            <button
              type="button"
              onClick={() => setClaseOpen(true)}
              className="cursor-pointer rounded-full bg-gradient-to-r from-sky-500 via-violet-500 to-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110"
            >
              Empezar una clase →
            </button>
            {/* Cinnabot 3D en la página: sube documentos (un banco, un apunte…) y él los lee, razona y te hace la clase */}
            <a
              href="/cinnabot3d/"
              target="_blank"
              rel="noopener"
              className="cursor-pointer rounded-full border-2 border-violet-300 bg-white/80 px-6 py-2.5 text-center text-sm font-extrabold text-violet-700 shadow transition hover:bg-violet-50 dark:border-violet-400/40 dark:bg-white/10 dark:text-violet-200"
            >
              📚 Clase 3D con documentos
            </a>
          </div>
        </div>
      </section>
      <AnimatePresence>
        {claseOpen && (
          <React.Suspense fallback={null}>
            <ClaseCinnabot onClose={() => setClaseOpen(false)} />
          </React.Suspense>
        )}
      </AnimatePresence>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 liquid-glass p-6 sm:p-8 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-[color:var(--o-slate-200)]/60 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[var(--b-sky-100)] to-[var(--b-pink-100)] border border-[color:var(--o-white)] flex items-center justify-center text-[color:var(--t-x0284c7)] shadow-2xs">
                <span className="material-symbols-outlined text-2xl">timer</span>
              </div>
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--t-slate-400)]">Técnica de Concentración</span>
                <h3 className="font-display text-xl font-bold text-[color:var(--t-slate-700)]">Pomodoro Clínico</h3>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="https://hubsophh.netlify.app"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1 bg-[color:var(--b-white)]/80 hover:bg-[color:var(--b-white)] text-[color:var(--t-xec4899)] rounded-full text-[11px] font-black border border-[color:var(--o-white)] shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer hover:scale-105"
                title="Abrir Hub Sophh"
              >
                <span className="material-symbols-outlined text-sm">open_in_new</span>
                <span>Próximamente...</span>
              </a>
              <span className="px-3.5 py-1 bg-[color:var(--b-pink-50)] text-[color:var(--t-xec4899)] rounded-full text-xs font-extrabold border border-[color:var(--o-pink-200)]/60 shadow-2xs">
                {pomodoroPhase}
              </span>
            </div>
          </div>
          <div className="my-8 flex flex-col items-center text-center">
            <div className="relative mb-4">
              <button
                onClick={() => j(!W)}
                className="glass-pill-btn text-[color:var(--t-x0284c7)] px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <span>
                  {"Materia: "}
                  {pomodoroSubject}
                </span>
                <span className="material-symbols-outlined text-sm">expand_more</span>
              </button>
              {W && (
                <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 liquid-glass p-2 z-30 w-64 max-h-60 overflow-y-auto space-y-1 shadow-2xl">
                  {(calculatedMateriasList.length > 0
                    ? calculatedMateriasList
                    : ["Semiolog\xEDa Pr\xE1ctica", "Farmacolog\xEDa", "Biolog\xEDa Molecular", "Fisiolog\xEDa", "Pediatr\xEDa"]
                  ).map((Fe) => (
                    <button
                      onClick={() => {
                        (setPomodoroSubject(Fe), j(false));
                      }}
                      className="w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold text-[color:var(--t-slate-700)] hover:bg-[color:var(--b-white)] transition-colors truncate cursor-pointer"
                      key={Fe}
                    >
                      {Fe}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center justify-center gap-4 sm:gap-6 my-2">
              <button
                type="button"
                onClick={() => adjustPomodoroMinutes(-1)}
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full glass-pill-btn text-[color:var(--t-rose-500)] hover:text-[color:var(--t-rose-600)] flex items-center justify-center cursor-pointer shadow-sm hover:scale-110 active:scale-95 transition-all border border-[color:var(--o-white)] select-none"
                title="Disminuir 1 minuto"
              >
                <span className="material-symbols-outlined text-xl sm:text-2xl font-black">remove</span>
              </button>
              <div className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center flex-shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" fill="transparent" stroke="var(--ring-track)" strokeWidth="6" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="transparent"
                    stroke="url(#pomodoroGradient)"
                    strokeWidth="6"
                    strokeDasharray="264"
                    strokeDashoffset={264 - (264 * $e) / 100}
                    strokeLinecap="round"
                    className="transition-none"
                  />
                  <defs>
                    <linearGradient id="pomodoroGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#bae6fd" />
                      <stop offset="100%" stopColor="#f472b6" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="font-display text-4xl sm:text-5xl font-black text-[color:var(--t-slate-700)] tracking-tight">
                    {ce}:{Ee}
                  </span>
                  <span className="text-xs font-extrabold text-[color:var(--t-slate-400)] mt-1">
                    {pomodoroIsRunning ? "En progreso..." : "Pausado"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => adjustPomodoroMinutes(1)}
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full glass-pill-btn text-[color:var(--t-sky-600)] hover:text-[color:var(--t-sky-700)] flex items-center justify-center cursor-pointer shadow-sm hover:scale-110 active:scale-95 transition-all border border-[color:var(--o-white)] select-none"
                title="Aumentar 1 minuto"
              >
                <span className="material-symbols-outlined text-xl sm:text-2xl font-black">add</span>
              </button>
            </div>
            <div className="flex items-center gap-4 mt-6">
              <button
                onClick={() => resetPomodoro()}
                title="Reiniciar"
                className="w-12 h-12 rounded-full glass-pill-btn text-[color:var(--t-x0284c7)] flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">refresh</span>
              </button>
              <button
                onClick={pomodoroIsRunning ? pausePomodoro : startPomodoro}
                className="px-8 py-3.5 rounded-full bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white font-black text-base shadow-lg shadow-sky-400/25 hover:scale-103 transition-all flex items-center gap-2 cursor-pointer border border-[color:var(--o-white)]/60"
              >
                <span className="material-symbols-outlined text-2xl">{pomodoroIsRunning ? "pause" : "play_arrow"}</span>
                <span>{pomodoroIsRunning ? "Pausar" : "Comenzar"}</span>
              </button>
              <button
                onClick={skipPomodoro}
                title="Saltar Fase"
                className="w-12 h-12 rounded-full glass-pill-btn text-[color:var(--t-xec4899)] flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">skip_next</span>
              </button>
            </div>
          </div>
          <div className="bg-[color:var(--b-white)]/60 backdrop-blur-sm rounded-2xl p-3 text-center border border-[color:var(--o-white)] text-xs font-bold text-[color:var(--t-x0284c7)] flex items-center justify-center gap-2 shadow-2xs">
            <span className="material-symbols-outlined text-base text-[color:var(--t-xec4899)]">verified</span>
            <span>
              {completedPomodoros}
              {" bloques completados hoy. ¡Excelente disciplina! ✨"}
            </span>
          </div>
        </div>
        <div className="lg:col-span-5 space-y-6 flex flex-col justify-between">
          <div className="liquid-glass p-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-extrabold uppercase text-[color:var(--t-slate-400)]">Rendimiento Global</span>
                <h3 className="font-display text-xl font-bold text-[color:var(--t-slate-700)]">Promedio Actual</h3>
              </div>
              <button
                data-tab="calculadora" onClick={() => setActiveTab("calculadora")}
                className="text-xs font-extrabold text-[color:var(--t-sky-600)] hover:text-[color:var(--t-xec4899)] underline flex items-center gap-1 cursor-pointer"
              >
                <span>Calculadora</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </button>
            </div>
            <div className="flex items-baseline gap-3 my-4">
              <span className="font-display text-5xl font-black text-[color:var(--t-slate-700)]">{averageGpa}</span>
              <span className="text-xl font-extrabold text-[color:var(--t-slate-400)]">/ 5.0</span>
              <span className="ml-auto px-3 py-1 bg-[color:var(--b-sky-50)] text-[color:var(--t-sky-700)] rounded-full text-xs font-black border border-[color:var(--o-sky-200)]/60 shadow-2xs">
                {parseFloat(averageGpa) >= 3 ? "Aprobando \u{1F31F}" : "Preparando \u{1F338}"}
              </span>
            </div>
            <div className="w-full bg-[color:var(--b-white)]/70 h-3 rounded-full overflow-hidden p-0.5 border border-[color:var(--o-white)] shadow-inner">
              <div
                className="bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-xec4899)] h-full rounded-full transition-all duration-500 shadow-xs"
                style={{ width: `${Math.min(100, (parseFloat(averageGpa) / 5) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-xs font-bold text-[color:var(--t-slate-400)] mt-3">
              <span>
                {totalMateriasCount}
                {" Materias Registradas"}
              </span>
              <span className="text-[color:var(--t-sky-700)] font-black">
                {evaluatedMateriasCount > 0
                  ? `${evaluatedMateriasCount} con notas registradas \u2728`
                  : "Base de datos conectada \u{1F338}"}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <button
              data-tab="horario" onClick={() => setActiveTab("horario")}
              className="liquid-glass p-4 text-left hover:scale-[1.02] transition-all flex flex-col justify-between group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[var(--b-sky-100)] to-[var(--b-blue-50)] text-[color:var(--t-x0284c7)] flex items-center justify-center border border-[color:var(--o-white)] shadow-2xs">
                <span className="material-symbols-outlined text-2xl">calendar_month</span>
              </div>
              <div className="mt-3">
                <h4 className="font-display font-bold text-[color:var(--t-slate-700)] text-sm">Horario Escolar</h4>
                <p className="text-[11px] text-[color:var(--t-slate-400)] font-semibold truncate">{st ? st.title : "Ver Horario"}</p>
              </div>
            </button>
            <button
              data-tab="apuntes" onClick={() => setActiveTab("apuntes")}
              className="liquid-glass p-4 text-left hover:scale-[1.02] transition-all flex flex-col justify-between group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[var(--b-pink-100)] to-[var(--b-rose-50)] text-[color:var(--t-xec4899)] flex items-center justify-center border border-[color:var(--o-white)] shadow-2xs">
                <span className="material-symbols-outlined text-2xl">edit_note</span>
              </div>
              <div className="mt-3">
                <h4 className="font-display font-bold text-[color:var(--t-slate-700)] text-sm">Apuntes Médicos</h4>
                <p className="text-[11px] text-[color:var(--t-slate-400)] font-semibold">LADME y Fisiología</p>
              </div>
            </button>
            <button
              data-tab="calculadora" onClick={() => setActiveTab("calculadora")}
              className="liquid-glass p-4 text-left hover:scale-[1.02] transition-all flex flex-col justify-between group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[var(--b-amber-100)] to-[var(--b-yellow-50)] text-[color:var(--t-amber-700)] flex items-center justify-center border border-[color:var(--o-white)] shadow-2xs">
                <span className="material-symbols-outlined text-2xl">calculate</span>
              </div>
              <div className="mt-3">
                <h4 className="font-display font-bold text-[color:var(--t-slate-700)] text-sm">Calculadora (5.0)</h4>
                <p className="text-[11px] text-[color:var(--t-slate-400)] font-semibold">Simular nota mínima</p>
              </div>
            </button>
            <button
              data-tab="biblioteca" onClick={() => setActiveTab("biblioteca")}
              className="liquid-glass p-4 text-left hover:scale-[1.02] transition-all flex flex-col justify-between group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[var(--b-purple-100)] to-[var(--b-indigo-50)] text-[color:var(--t-purple-700)] flex items-center justify-center border border-[color:var(--o-white)] shadow-2xs">
                <span className="material-symbols-outlined text-2xl">book_5</span>
              </div>
              <div className="mt-3">
                <h4 className="font-display font-bold text-[color:var(--t-slate-700)] text-sm">Biblioteca</h4>
                <p className="text-[11px] text-[color:var(--t-slate-400)] font-semibold">{"PubMed & Archivos"}</p>
              </div>
            </button>
            <button
              data-tab="apps" onClick={() => setActiveTab("apps")}
              className="col-span-full liquid-glass relative overflow-hidden p-4 text-left hover:scale-[1.01] transition-all flex items-center gap-4 group cursor-pointer"
              style={{ isolation: "isolate" }}
              aria-label="Abrir Apps de estudio"
            >
              <div className="lib-aurora" aria-hidden />
              <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-200/80 to-pink-200/80 dark:from-sky-400/25 dark:to-pink-400/25 grid place-items-center border border-white/70 shadow-sm">
                <span className="material-symbols-outlined text-2xl text-sky-700 dark:text-sky-200">apps</span>
              </div>
              <div className="relative min-w-0 flex-1">
                <h4 className="font-display font-bold text-[15px]">Apps de estudio ✨</h4>
                <p className="text-[11.5px] font-semibold opacity-65">Clase, preguntas, atlas 3D, parcial y lector · con Cinnabot en cada una</p>
              </div>
              <div className="relative hidden 2xl:flex -space-x-2 text-xl" aria-hidden>
                {["🧫", "❓", "🧬", "🫁", "📖"].map((e, i) => (
                  <span key={i} className="w-9 h-9 rounded-full grid place-items-center bg-white/80 dark:bg-white/10 border border-white shadow-sm transition-transform group-hover:-translate-y-1" style={{ transitionDelay: `${i * 40}ms` }}>
                    {e}
                  </span>
                ))}
              </div>
              <span className="relative material-symbols-outlined text-sky-700 dark:text-sky-200 transition-transform group-hover:translate-x-1">arrow_forward</span>
            </button>
          </div>
        </div>
      </div>
      <section className="liquid-glass p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[color:var(--o-slate-200)]/60 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[var(--b-sky-100)] to-[var(--b-pink-100)] border border-[color:var(--o-white)] text-[color:var(--t-x0284c7)] flex items-center justify-center shadow-2xs">
              <span className="material-symbols-outlined text-2xl">task_alt</span>
            </div>
            <div>
              <span className="text-xs font-extrabold uppercase text-[color:var(--t-slate-400)]">Lista de Metas y Tareas</span>
              <h3 className="font-display text-xl font-bold text-[color:var(--t-slate-700)] flex items-center gap-2 flex-wrap">
                <span>{"Google Tasks & Deberes Médicos"}</span>
                {isTasksConnected ? (
                  <span className="text-xs bg-[color:var(--b-emerald-50)] text-[color:var(--t-emerald-700)] font-bold px-2.5 py-0.5 rounded-full border border-[color:var(--o-emerald-200)]/60 shadow-2xs">
                    Conectado con Google ✨
                  </span>
                ) : (
                  <span className="text-xs bg-[color:var(--b-sky-50)] text-[color:var(--t-sky-700)] font-bold px-2.5 py-0.5 rounded-full border border-[color:var(--o-sky-200)]/60 shadow-2xs">
                    Modo Nube Local Sophia 🌸
                  </span>
                )}
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <button
              onClick={async () => {
                if (!isTasksConnected) await connectGoogleTasks();
                else
                  try {
                    const Fe = await syncAllTasksWithGoogle();
                    Fe &&
                      Fe.success &&
                      (O(
                        Fe.newlyAdded && Fe.newlyAdded > 0
                          ? `\xA1Listo! ${Fe.newlyAdded} tareas transferidas a Google Tasks \u2728`
                          : "\xA1Tareas 100% sincronizadas con tu Google Tasks! \u2728",
                      ),
                      setTimeout(() => O(null), 4500));
                  } catch {}
              }}
              disabled={isTasksLoading}
              className="bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white font-extrabold text-xs px-4 py-2.5 rounded-full shadow-md shadow-sky-400/25 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 border border-[color:var(--o-white)]/60"
            >
              <span className={`material-symbols-outlined text-base ${isTasksLoading ? "animate-spin" : ""}`}>sync</span>
              <span>
                {isTasksLoading
                  ? "Sincronizando con Google..."
                  : isTasksConnected
                    ? "Sincronizar Google Tasks"
                    : "Elegir Cuenta Google"}
              </span>
            </button>
          </div>
        </div>
        {U && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 p-3.5 bg-[color:var(--b-emerald-50)]/80 border border-[color:var(--o-emerald-200)]/70 rounded-2xl text-xs font-black text-[color:var(--t-emerald-800)] flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-base text-[color:var(--t-emerald-600)]">check_circle</span>
            <span>{U}</span>
          </motion.div>
        )}
        <form onSubmit={Ae} className="mt-6 flex gap-3">
          <input
            type="text"
            placeholder="Ej: Repasar preguntas de práctica (Bloque 4)..."
            value={H}
            onChange={(Fe) => L(Fe.target.value)}
            className="flex-1 liquid-glass-input px-4 py-3 rounded-2xl text-sm font-semibold text-[color:var(--t-slate-700)] placeholder:text-[color:var(--t-slate-400)]"
          />
          <button
            type="submit"
            className="glass-pill-btn text-[color:var(--t-x0284c7)] font-black text-sm px-6 py-3 rounded-2xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">add</span>
            <span className="hidden sm:inline">Agregar Tarea</span>
          </button>
        </form>
        <div className="mt-6 space-y-3">
          {ae.length === 0 ? (
            <div className="p-8 text-center bg-[color:var(--b-white)]/40 backdrop-blur-sm rounded-2xl border border-dashed border-[color:var(--o-slate-200)]">
              <span className="material-symbols-outlined text-3xl text-[color:var(--t-sky-400)] mb-1">checklist</span>
              <p className="text-sm font-bold text-[color:var(--t-slate-600)]">
                No tienes tareas pendientes para hoy. ¡Todo al día, Dra. Sophia! 🌸
              </p>
            </div>
          ) : (
            ae.slice(0, 10).map((Fe) => {
              const Be = Fe.status === "completed";
              return (
                <div
                  className={`p-4 rounded-2xl border transition-all flex items-center justify-between group ${Be ? "bg-[color:var(--b-white)]/40 border-[color:var(--o-slate-200)]/60 opacity-60" : "bg-[color:var(--b-white)]/70 backdrop-blur-sm border-[color:var(--o-white)] hover:bg-[color:var(--b-white)] shadow-2xs"}`}
                  key={Fe.id}
                >
                  <div
                    onClick={() => toggleGoogleTask(Fe.id, Fe.status)}
                    className="flex items-center gap-3.5 flex-1 cursor-pointer"
                  >
                    <div
                      className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors flex-shrink-0 ${Be ? "bg-[color:var(--b-x0284c7)] border-[color:var(--o-x0284c7)] text-white" : "border-[color:var(--o-sky-300)] bg-[color:var(--b-white)] text-transparent"}`}
                    >
                      <span className="material-symbols-outlined text-sm font-black">check</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-bold text-[color:var(--t-x181c1f)] ${Be ? "line-through text-[color:var(--t-x6f787e)]" : ""}`}>{Fe.title}</p>
                      {Fe.due && (
                        <p className="text-[11px] text-[color:var(--t-x0369a1)] font-bold flex items-center gap-1 mt-0.5">
                          <span className="material-symbols-outlined text-[13px]">calendar_month</span>
                          <span>{Fe.due.split("T")[0]}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-xs font-bold text-[color:var(--t-x6f787e)]">{Be ? "Completada" : "Pendiente"}</span>
                    <button
                      onClick={(He) => {
                        (He.stopPropagation(), deleteGoogleTask(Fe.id));
                      }}
                      title="Eliminar tarea"
                      className="opacity-0 group-hover:opacity-100 text-[color:var(--t-x94a3b8)] hover:text-[color:var(--t-xef4444)] p-1 rounded-lg hover:bg-[color:var(--b-white)] transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-base">delete</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
      <AnimatePresence>
        {X && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="liquid-glass max-w-md w-full p-6 sm:p-8 border border-[color:var(--o-white)]/90 shadow-2xl space-y-5 text-center relative bg-[color:var(--b-white)]/90 backdrop-blur-3xl rounded-[32px]"
            >
              <button
                onClick={() => te(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[color:var(--b-white)]/80 text-[color:var(--t-slate-700)] hover:bg-[color:var(--b-white)] flex items-center justify-center font-black transition-all cursor-pointer shadow-2xs border border-[color:var(--o-white)]"
              >
                ×
              </button>
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-[var(--b-pink-200)]/90 to-[var(--b-sky-200)]/90 flex items-center justify-center mx-auto text-3xl shadow-md float-animation border border-[color:var(--o-white)]">
                ❓
              </div>
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[color:var(--t-slate-700)] mt-1">Próximamente...</h3>
                <p className="text-xs sm:text-sm font-semibold text-[color:var(--t-slate-400)] mt-2 leading-relaxed">
                  Este sitio todavía está en construcción.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => window.open("https://hubsophh.netlify.app", "_blank")}
                  className="flex-1 py-3 px-5 rounded-2xl bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white text-xs sm:text-sm font-extrabold transition-all shadow-md shadow-sky-400/25 flex items-center justify-center gap-2 cursor-pointer hover:scale-102 border border-[color:var(--o-white)]/60"
                >
                  <span className="material-symbols-outlined text-base">open_in_new</span>
                  <span>Abrir Hub Sophh</span>
                </button>
                <button
                  type="button"
                  onClick={() => te(false)}
                  className="py-3 px-6 rounded-2xl glass-pill-btn text-[color:var(--t-slate-600)] text-xs sm:text-sm font-bold transition-all cursor-pointer"
                >
                  Entendido
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
