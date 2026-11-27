import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { auth, db, googleProvider } from "../lib/firebase";
import { fetchFromFirestoreSpace, saveToFirestoreSpace } from "../lib/firebaseSpaceSync";
import { isLetterActive, subscribeToLetters, todayKey } from "../lib/cartas";
import { trackDevice } from "../lib/devices";
import { playAlarmSound } from "../lib/audio";
import { pauseSpotify } from "../lib/spotify";
import {
  createGoogleTask,
  fetchGoogleTasks,
  getTasksToken,
  requestTasksToken,
  setGoogleTaskCompleted,
  deleteGoogleTask as deleteRemoteGoogleTask,
} from "../lib/googleTasks";
import {
  DAILY_INSPIRATIONS,
  DEFAULT_CALENDAR_NOTES,
  DEFAULT_LIBRARY,
  DEFAULT_NOTES,
  DEFAULT_PROFILE,
  DEFAULT_SCHEDULE,
  DEFAULT_STUDY_SESSIONS,
  DEFAULT_SUBJECTS,
  DEFAULT_WEEKLY_TASKS,
} from "../lib/defaultData";
import { toast } from "../lib/toast";

/* ============================================================================
 * Utilidades de almacenamiento (a prueba de datos corruptos y de cuota llena)
 * ========================================================================== */
function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch (err) {
    console.warn(`Dato corrupto en "${key}", se usan los valores por defecto.`, err);
    return fallback;
  }
}

function saveJson(key: string, value: unknown) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  try {
    localStorage.setItem(key, text);
  } catch (err) {
    console.warn(`Cuota de localStorage llena en "${key}". Se optimiza el contenido.`, err);
    try {
      if (key === "sophia_sessions_v5" && Array.isArray(value)) {
        const lighter = value.map((s: any) => ({
          ...s,
          messages: (s.messages || []).map(({ imageBase64, ...rest }: any) => rest),
        }));
        localStorage.setItem(key, JSON.stringify(lighter));
      } else if (key === "sophia_notes_v5" && Array.isArray(value)) {
        const lighter = value.map((n: any) => ({
          ...n,
          images: (n.images || []).map((img: any) => {
            if (typeof img === "string" && img.length > 1e5) {
              if (img.startsWith("data:application/pdf") || img.includes(";base64,JVBERi0"))
                return "data:application/pdf;placeholder=true;name=DocumentoPDF;base64,";
              if (img.startsWith("data:text/plain")) return img.slice(0, 1e4);
            }
            return img;
          }),
        }));
        localStorage.setItem(key, JSON.stringify(lighter));
      }
    } catch (err2) {
      console.warn("No se pudo guardar ni la versión liviana.", err2);
      toast.error("Tu navegador se quedó sin espacio para guardar datos. Libera espacio o borra apuntes con muchas imágenes.");
    }
  }
}

const LS = {
  profile: "sophia_profile_v5",
  subjects: "sophia_subjects_v5",
  schedule: "sophia_schedule_v5",
  notes: "sophia_notes_v5",
  library: "sophia_library_v5",
  sessions: "sophia_sessions_v5",
  tasks: "sophia_weekly_tasks_v5",
  calendarNotes: "sophia_calendar_notes_v5",
  spaceCode: "nube-space-code",
  spaceDirty: "sophia_space_dirty",
  localUpdatedAt: "sophia_local_updated_at",
  lastTab: "sophia_last_tab",
  pomodoro: "sophia_pomodoro_v2",
  sharePresence: "sophia_share_presence",
};

/* ============================================================================
 * Pomodoro (basado en marcas de tiempo: no se desfasa con la pestaña en segundo plano
 * y sobrevive a recargas de la página)
 * ========================================================================== */
export type PomodoroPhase = "Foco" | "Descanso Corto" | "Descanso Largo";
const PHASE_SECONDS: Record<PomodoroPhase, number> = { Foco: 1500, "Descanso Corto": 300, "Descanso Largo": 900 };

interface PomodoroState {
  phase: PomodoroPhase;
  duration: number; // segundos de la fase actual
  remaining: number; // segundos restantes cuando está en pausa
  endAt: number | null; // epoch ms cuando termina (null = en pausa)
  subject: string;
  doneDate: string; // yyyy-mm-dd de los bloques completados
  doneCount: number;
}

const initialPomodoro = (): PomodoroState => {
  const saved = loadJson<Partial<PomodoroState> | null>(LS.pomodoro, null);
  const today = todayKey();
  const base: PomodoroState = {
    phase: "Foco",
    duration: 1500,
    remaining: 1500,
    endAt: null,
    subject: "Semiología Práctica",
    doneDate: today,
    doneCount: 0,
  };
  if (!saved) return base;
  const merged = { ...base, ...saved } as PomodoroState;
  if (merged.doneDate !== today) {
    merged.doneDate = today;
    merged.doneCount = 0;
  }
  return merged;
};

export interface AppContextValue {
  [key: string]: any;
}

export const AppContext = createContext<AppContextValue | null>(null);

const recalculateSubject = (subject: any) => {
  let weighted = 0;
  let accumulated = 0;
  (subject.evaluations || []).forEach((ev: any) => {
    if (ev.isCompleted && typeof ev.score === "number") {
      weighted += (ev.score * ev.weight) / 100;
      accumulated += ev.weight;
    }
  });
  const average = accumulated > 0 ? weighted / (accumulated / 100) : 0;
  const rounded = Math.round(average * 10) / 10;
  let badge = "Aprobando Seguro 🌟";
  let badgeStatus: "safe" | "warning" | "danger" = "safe";
  if (rounded >= 4.5) badge = "Sobresaliente 🌟";
  else if (rounded >= 3.5) badge = "Aprobando Seguro 🌸";
  else if (rounded >= 3) badge = "Aprobando Regular 💫";
  else if (rounded >= 2.5) {
    badge = "En Riesgo Moderado 🌙";
    badgeStatus = "warning";
  } else {
    badge = "Atención Requerida ⚠️";
    badgeStatus = "danger";
  }
  return { ...subject, currentAverage: rounded, accumulatedWeight: accumulated, badge, badgeStatus };
};

const newId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const welcomeSession = (topic: string, long = true) => ({
  id: newId("session"),
  topic,
  date: "Hoy",
  messages: [
    {
      id: newId("m-welcome"),
      role: "assistant",
      content: long
        ? `¡Hola Dra. Sophia! 🌸🐾 He abierto nuestra sesión de estudio sobre **${topic}**. ¿Qué concepto clave, caso clínico pediátrico o mecanismo fisiopatológico deseas repasar a fondo? ✨`
        : "¡Hola Dra. Sophia! 🌸 He iniciado una nueva sesión. ¿Qué tema médico te gustaría repasar hoy? 🩺🐾",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ],
});

/* ============================================================================
 * Provider
 * ========================================================================== */
export const AppProvider = ({ children }: { children: React.ReactNode }) => {
  // Sección Apps con dirección propia: /apps (catálogo) y /apps/<app> (la app abierta)
  const parseAppsPath = () => {
    const m = typeof location !== "undefined" ? location.pathname.match(/^\/apps(?:\/([\w-]+))?\/?$/) : null;
    return m ? { slug: m[1] || null } : null;
  };
  const [activeTab, setActiveTabState] = useState<string>(() => {
    if (parseAppsPath()) return "apps";
    if (typeof location !== "undefined" && new URLSearchParams(location.search).has("cuaderno")) return "cuadernos";
    const saved = localStorage.getItem(LS.lastTab);
    return saved && ["hub", "semestre", "malla", "horario", "calculadora", "cinnabot", "biblioteca", "apuntes", "cuadernos", "preguntas", "perfil", "apps"].includes(saved) ? saved : "horario";
  });
  const [appSlug, setAppSlug] = useState<string | null>(() => parseAppsPath()?.slug || null);
  const go = (path: string) => {
    try {
      if (location.pathname !== path) history.pushState({}, "", path + location.search);
    } catch {}
  };
  const setActiveTab = useCallback((tab: string) => {
    setActiveTabState(tab);
    if (tab === "apps") {
      setAppSlug(null);
      go("/apps");
    } else if (location.pathname.startsWith("/apps")) go("/");
    try {
      localStorage.setItem(LS.lastTab, tab);
    } catch {}
  }, []);
  const openApp = useCallback((slug: string | null) => {
    setActiveTabState("apps");
    setAppSlug(slug);
    go(slug ? `/apps/${slug}` : "/apps");
    try {
      localStorage.setItem(LS.lastTab, "apps");
    } catch {}
  }, []);
  useEffect(() => {
    const onPop = () => {
      const r = parseAppsPath();
      if (r) {
        setActiveTabState("apps");
        setAppSlug(r.slug);
      } else setActiveTabState((t) => (t === "apps" ? "hub" : t));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(() => loadJson(LS.profile, DEFAULT_PROFILE));
  const [subjects, setSubjects] = useState<any[]>(() => loadJson(LS.subjects, DEFAULT_SUBJECTS));
  const [schedule, setSchedule] = useState<any[]>(() => loadJson(LS.schedule, DEFAULT_SCHEDULE));
  const [notes, setNotes] = useState<any[]>(() => loadJson(LS.notes, DEFAULT_NOTES));
  const [library, setLibrary] = useState<any[]>(() => loadJson(LS.library, DEFAULT_LIBRARY));
  const [studySessions, setStudySessions] = useState<any[]>(() => loadJson(LS.sessions, DEFAULT_STUDY_SESSIONS));
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const list = loadJson<any[]>(LS.sessions, DEFAULT_STUDY_SESSIONS);
    return list[0]?.id || "session-1";
  });
  const [googleTasks, setGoogleTasks] = useState<any[]>(() => loadJson(LS.tasks, DEFAULT_WEEKLY_TASKS));
  const [calendarNotes, setCalendarNotes] = useState<Record<string, any[]>>(() => loadJson(LS.calendarNotes, DEFAULT_CALENDAR_NOTES));
  const [spaceCode, setSpaceCodeState] = useState<string>(() => localStorage.getItem(LS.spaceCode) || "soph-horario-2026-02");
  const [isTasksConnected, setIsTasksConnected] = useState(false);
  const [isTasksLoading, setIsTasksLoading] = useState(false);
  const [isPomodoroModalOpen, setIsPomodoroModalOpen] = useState(false);
  const [isInspirationOpen, setIsInspirationOpen] = useState(false);
  const [currentInspiration, setCurrentInspiration] = useState<string>(DAILY_INSPIRATIONS[0]);
  const [surpriseMessages, setSurpriseMessages] = useState<any[]>([]);
  const [activeSurpriseMessage, setActiveSurpriseMessage] = useState<any>(null);
  const [isSurpriseModalOpen, setIsSurpriseModalOpen] = useState(false);
  const [isSecretAdminOpen, setIsSecretAdminOpen] = useState(false);
  const [sharePresence, setSharePresenceState] = useState<boolean>(() => localStorage.getItem(LS.sharePresence) !== "0"); // activada por defecto; Sophia puede apagarla en Mi Perfil

  // Siempre apunta al estado más reciente (evita los "cierres obsoletos" de las funciones asíncronas)
  const latest = useRef({ profile, subjects, schedule, notes, library, studySessions, calendarNotes, googleTasks, spaceCode, isTasksConnected });
  latest.current = { profile, subjects, schedule, notes, library, studySessions, calendarNotes, googleTasks, spaceCode, isTasksConnected };

  /* ---------------- Persistencia local ---------------- */
  useEffect(() => saveJson(LS.profile, profile), [profile]);
  useEffect(() => saveJson(LS.subjects, subjects), [subjects]);
  useEffect(() => saveJson(LS.schedule, schedule), [schedule]);
  useEffect(() => saveJson(LS.notes, notes), [notes]);
  useEffect(() => saveJson(LS.library, library), [library]);
  useEffect(() => saveJson(LS.sessions, studySessions), [studySessions]);
  useEffect(() => saveJson(LS.tasks, googleTasks), [googleTasks]);
  useEffect(() => saveJson(LS.calendarNotes, calendarNotes), [calendarNotes]);

  // Marcas de "hay cambios locales sin subir": evitan que la nube pise tus datos más nuevos
  const touch = useCallback((space = false) => {
    try {
      localStorage.setItem(LS.localUpdatedAt, String(Date.now()));
      if (space) localStorage.setItem(LS.spaceDirty, "1");
    } catch {}
  }, []);

  /* ---------------- Celebración (limitada y respeta "reducir movimiento") ---------------- */
  const lastCelebration = useRef(0);
  const triggerCelebration = useCallback(() => {
    const now = Date.now();
    if (now - lastCelebration.current < 1200) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    lastCelebration.current = now;
    try {
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 }, colors: ["#bae6fd", "#7dd3fc", "#f472b6", "#ffd8ed", "#a21caf"], disableForReducedMotion: true });
    } catch {}
  }, []);

  /* ---------------- Código de espacio y sincronización en la nube ---------------- */
  const setSpaceCode = useCallback((code: string) => {
    const trimmed = code.trim();
    setSpaceCodeState(trimmed);
    localStorage.setItem(LS.spaceCode, trimmed);
  }, []);

  const normalizeNotesMap = (map: Record<string, any[]>) => {
    const out: Record<string, any[]> = {};
    let count = 0;
    Object.entries(map || {}).forEach(([date, list]) => {
      if (!Array.isArray(list)) return;
      out[date] = list.map((item: any, idx: number) => {
        count++;
        return {
          id: item.id || `cn-${date}-${idx}-${Date.now()}`,
          text: item.text || "Recordatorio",
          time: item.time || "",
          repeat: item.repeat || "none",
          remind: item.remind ?? false,
          isCompleted: item.isCompleted ?? false,
        };
      });
    });
    return { out, count };
  };

  const applyCloudSpace = useCallback((cloud: any, { force = false } = {}) => {
    let classes = 0;
    let notesCount = 0;
    if (cloud.schedule?.length) {
      setSchedule(cloud.schedule);
      classes = cloud.schedule.length;
    }
    if (cloud.notesMap && (force || Object.keys(cloud.notesMap).length > 0)) {
      const { out, count } = normalizeNotesMap(cloud.notesMap);
      setCalendarNotes(out);
      notesCount = count;
    }
    // Las tareas manuales se conservan: solo se agregan las que vienen de recordatorios de la nube
    if (cloud.tasks?.length) {
      setGoogleTasks((prev) => {
        const known = new Set(prev.map((t) => t.title.trim().toLowerCase()));
        const extra = cloud.tasks.filter((t: any) => !known.has(t.title.trim().toLowerCase()));
        return extra.length ? [...extra, ...prev] : prev;
      });
    }
    if (Array.isArray(cloud.studySessions) && (force || cloud.studySessions.length)) setStudySessions(cloud.studySessions);
    if (Array.isArray(cloud.medicalNotes) && (force || cloud.medicalNotes.length)) setNotes(cloud.medicalNotes);
    return { classes, notesCount };
  }, []);

  const [spaceReady, setSpaceReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setSpaceReady(false);
    (async () => {
      try {
        const cloud = await fetchFromFirestoreSpace(spaceCode);
        if (cancelled) return;
        const hasUnsynced = localStorage.getItem(LS.spaceDirty) === "1";
        const restoreSeen = localStorage.getItem("sophia_space_restore_seen") || "";
        if (cloud && cloud.restoredAt && cloud.restoredAt > restoreSeen) {
          // Se restauró un respaldo desde el panel de admin: la nube manda, aunque aquí hubiera cambios sin subir
          applyCloudSpace(cloud, { force: true });
          localStorage.setItem(LS.spaceDirty, "0");
          localStorage.setItem("sophia_space_restore_seen", cloud.restoredAt);
        }
        // Si tienes cambios sin subir (por ejemplo, hechos sin internet), tus datos locales ganan y se suben después.
        else if (cloud && !hasUnsynced) applyCloudSpace(cloud);
      } catch (err) {
        console.warn("Sincronización de fondo con la nube:", err);
      } finally {
        if (!cancelled) setSpaceReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [spaceCode, applyCloudSpace]);

  // Subida con retraso (agrupa varios cambios seguidos en una sola escritura)
  useEffect(() => {
    if (!spaceReady || localStorage.getItem(LS.spaceDirty) !== "1") return;
    const timer = setTimeout(async () => {
      const ok = await saveToFirestoreSpace(spaceCode, schedule, calendarNotes, studySessions, notes);
      if (ok) localStorage.setItem(LS.spaceDirty, "0");
    }, 1200);
    return () => clearTimeout(timer);
  }, [spaceReady, spaceCode, schedule, calendarNotes, studySessions, notes]);

  const refreshFromCloudSpace = useCallback(
    async (targetCode?: string) => {
      const code = (targetCode || latest.current.spaceCode).trim();
      if (!code) return { success: false, notesCount: 0, classesCount: 0 };
      try {
        const cloud = await fetchFromFirestoreSpace(code);
        if (!cloud) return { success: false, notesCount: 0, classesCount: 0 };
        const { classes, notesCount } = applyCloudSpace(cloud, { force: true });
        localStorage.setItem(LS.spaceDirty, "0");
        return { success: true, notesCount, classesCount: classes };
      } catch (err) {
        console.error("Error al refrescar desde la nube:", err);
        return { success: false, notesCount: 0, classesCount: 0 };
      }
    },
    [applyCloudSpace]
  );

  /* ---------------- Usuario de Firebase (documento personal) ---------------- */
  const [userReady, setUserReady] = useState(false);
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (current) => {
      setUser(current);
      setUserReady(false);
      if (!current) return;
      try {
        const ref = doc(db, "users", current.uid);
        const snap = await getDoc(ref);
        const localTs = Number(localStorage.getItem(LS.localUpdatedAt) || 0);
        if (snap.exists()) {
          const data = snap.data();
          const cloudTs = Date.parse(data.updatedAt || "") || 0;
          // Solo se aplica la nube si es más nueva que lo último que cambiaste aquí
          if (cloudTs >= localTs) {
            if (data.profile) setProfile(data.profile);
            if (data.subjects) setSubjects(data.subjects);
            if (data.schedule) setSchedule(data.schedule);
            if (data.notes) setNotes(data.notes);
            if (data.library) setLibrary(data.library);
            if (data.studySessions) setStudySessions(data.studySessions);
          }
        }
      } catch (err) {
        console.warn("Aviso al leer tus datos de Firebase:", err);
      } finally {
        setUserReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !userReady) return;
    const localTs = Number(localStorage.getItem(LS.localUpdatedAt) || 0);
    if (!localTs) return; // aún no hay cambios propios
    const timer = setTimeout(async () => {
      try {
        await setDoc(
          doc(db, "users", user.uid),
          { profile, subjects, schedule, notes, library, studySessions, updatedAt: new Date(localTs).toISOString() },
          { merge: true }
        );
      } catch (err) {
        console.warn("No se pudo guardar en Firebase:", err);
      }
    }, 1800);
    return () => clearTimeout(timer);
  }, [user, userReady, profile, subjects, schedule, notes, library, studySessions]);

  const loginWithGoogle = useCallback(async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setUser(result.user);
      if (result.user.displayName) {
        setProfile((p: any) => ({
          ...p,
          name: result.user.displayName || p.name,
          email: result.user.email || p.email,
          avatarUrl: result.user.photoURL || p.avatarUrl,
        }));
      }
      toast.success("Sesión iniciada con Google ✨");
      triggerCelebration();
    } catch (err: any) {
      console.warn("Inicio de sesión con Google:", err);
      const code = err?.code || "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      toast.error(
        code === "auth/unauthorized-domain"
          ? "Este sitio no está autorizado en Firebase. Agrega el dominio en Authentication → Settings → Authorized domains."
          : code === "auth/popup-blocked"
          ? "El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo."
          : "No se pudo iniciar sesión con Google. Revisa tu conexión e inténtalo otra vez."
      );
    }
  }, [triggerCelebration]);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Error al cerrar sesión:", err);
    }
    setUser(null);
  }, []);

  /* ---------------- Google Tasks ---------------- */
  const syncAllTasksWithGoogle = useCallback(async () => {
    setIsTasksLoading(true);
    try {
      if (!getTasksToken()) await requestTasksToken(undefined);
      const remote: any[] = await fetchGoogleTasks();
      const remoteByTitle = new Map<string, any>();
      remote.forEach((t) => remoteByTitle.set(t.title.trim().toLowerCase(), t));

      const toUpload: any[] = [];
      let notesMap = latest.current.calendarNotes;
      if (!notesMap || Object.keys(notesMap).length === 0) notesMap = loadJson(LS.calendarNotes, {});
      Object.entries(notesMap || {}).forEach(([date, list]) => {
        if (!Array.isArray(list)) return;
        list.forEach((n: any) => {
          if (n?.text?.trim())
            toUpload.push({
              title: n.text.trim(),
              notes: `Fecha: ${date}${n.time ? ` • Hora: ${n.time}` : ""} • Recordatorio Calendario Sophia 🌸`,
              due: date,
              status: n.isCompleted ? "completed" : "needsAction",
            });
        });
      });
      let localTasks = latest.current.googleTasks;
      if (!localTasks?.length) localTasks = loadJson<any[]>("sophia_google_tasks_v5", []);
      (localTasks || []).forEach((t: any) => {
        if (t?.title?.trim() && !toUpload.some((u) => sameText(u.title, t.title)))
          toUpload.push({ title: t.title.trim(), notes: t.notes, due: t.due, status: t.status });
      });

      let newlyAdded = 0;
      for (const item of toUpload) {
        const key = item.title.trim().toLowerCase();
        const existing = remoteByTitle.get(key);
        if (existing) {
          if (item.status === "completed" && existing.status !== "completed") {
            try {
              await setGoogleTaskCompleted(existing.id, true);
              existing.status = "completed";
            } catch (err) {
              console.warn(err);
            }
          }
        } else {
          try {
            const created = await createGoogleTask(item.title, item.notes, item.due);
            if (item.status === "completed") {
              await setGoogleTaskCompleted(created.id, true);
              created.status = "completed";
            }
            remote.unshift(created);
            remoteByTitle.set(key, created);
            newlyAdded++;
          } catch (err) {
            console.error(`No se pudo subir "${item.title}" a Google Tasks:`, err);
          }
        }
      }
      toUpload.forEach((item) => {
        if (!remoteByTitle.has(item.title.trim().toLowerCase()))
          remote.push({ id: newId("local-task"), title: item.title, notes: item.notes, status: item.status, due: item.due, updated: new Date().toISOString() });
      });
      setGoogleTasks(remote);
      setIsTasksConnected(true);
      triggerCelebration();
      return { success: true, total: remote.length, newlyAdded };
    } catch (err: any) {
      console.error("Error sincronizando tareas con Google:", err);
      return { success: false, total: latest.current.googleTasks.length, newlyAdded: 0, error: err?.message || String(err) };
    } finally {
      setIsTasksLoading(false);
    }
  }, [triggerCelebration]);

  useEffect(() => {
    if (getTasksToken()) {
      setIsTasksConnected(true);
      syncAllTasksWithGoogle();
    }
  }, [syncAllTasksWithGoogle]);

  const connectGoogleTasks = useCallback(async () => {
    setIsTasksLoading(true);
    try {
      if (!getTasksToken()) await requestTasksToken(undefined);
      await syncAllTasksWithGoogle();
    } catch (err) {
      console.error("Error conectando Google Tasks:", err);
      toast.error("No se pudo conectar con Google Tasks. Revisa que permitiste el acceso.");
    } finally {
      setIsTasksLoading(false);
    }
  }, [syncAllTasksWithGoogle]);

  const addNewGoogleTask = useCallback(
    async (title: string, notesText?: string, due?: string) => {
      const local = { id: "task-" + Date.now(), title, notes: notesText || "Portal Sophia 🌸", status: "needsAction", due, updated: new Date().toISOString() };
      setGoogleTasks((prev) => [local, ...prev]);
      if (latest.current.isTasksConnected) {
        try {
          const created = await createGoogleTask(title, notesText, due);
          setGoogleTasks((prev) => [created, ...prev.filter((t) => t.id !== local.id)]);
        } catch (err) {
          console.warn("Tarea guardada localmente; falta sincronizar con Google:", err);
        }
      }
      triggerCelebration();
    },
    [triggerCelebration]
  );

  const toggleGoogleTask = useCallback(
    async (taskId: string, currentStatus: string) => {
      const next = currentStatus === "completed" ? "needsAction" : "completed";
      const completed = next === "completed";
      const task = latest.current.googleTasks.find((t) => t.id === taskId);
      setGoogleTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: next } : t)));
      if (latest.current.isTasksConnected) {
        try {
          await setGoogleTaskCompleted(taskId, completed);
        } catch (err) {
          console.warn("No se pudo actualizar la tarea en Google:", err);
        }
      }
      if (task) {
        // Mantiene sincronizado el recordatorio del calendario con el mismo texto
        let changed = false;
        const updated: Record<string, any[]> = {};
        Object.entries(latest.current.calendarNotes).forEach(([date, list]) => {
          updated[date] = list.map((n) => (sameText(n.text, task.title) ? ((changed = true), { ...n, isCompleted: completed }) : n));
        });
        if (changed) {
          setCalendarNotes(updated);
          touch(true);
        }
      }
      if (completed) triggerCelebration();
    },
    [touch, triggerCelebration]
  );

  const deleteGoogleTask = useCallback(
    (taskId: string) => {
      const task = latest.current.googleTasks.find((t) => t.id === taskId);
      if (latest.current.isTasksConnected) deleteRemoteGoogleTask(taskId).catch((e: any) => console.warn(e));
      setGoogleTasks((prev) => prev.filter((t) => t.id !== taskId));
      if (task) {
        let changed = false;
        const updated: Record<string, any[]> = {};
        Object.entries(latest.current.calendarNotes).forEach(([date, list]) => {
          const kept = list.filter((n) => !sameText(n.text, task.title));
          if (kept.length !== list.length) changed = true;
          if (kept.length) updated[date] = kept;
        });
        if (changed) {
          setCalendarNotes(updated);
          touch(true);
        }
      }
    },
    [touch]
  );

  const syncExamToTasks = useCallback(
    async (event: any) => {
      const parsed = event.date ? new Date(event.date) : null;
      const due = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : undefined;
      await addNewGoogleTask(
        `Estudiar para: ${event.title}`,
        `Materia: ${event.subject} | Horario: ${event.startTime} - ${event.endTime} | Ubicación: ${event.location}`,
        due
      );
    },
    [addNewGoogleTask]
  );

  /* ---------------- Notas del calendario ---------------- */
  const addCalendarNote = useCallback(
    async (dateKey: string, note: { text: string; time?: string; repeat?: string; remind?: boolean }) => {
      const id = String(Date.now());
      const entry = { id, text: note.text.trim(), time: note.time || "", repeat: note.repeat || "none", remind: note.remind ?? false, isCompleted: false };
      setCalendarNotes((prev) => ({ ...prev, [dateKey]: [...(prev[dateKey] || []), entry] }));
      touch(true);
      const task: any = {
        id: "task-" + id,
        title: entry.text,
        notes: `Fecha: ${dateKey}${entry.time ? ` • Hora: ${entry.time}` : ""} • Recordatorio Calendario Sophia 🌸`,
        status: "needsAction",
        due: dateKey,
        updated: new Date().toISOString(),
      };
      if (latest.current.isTasksConnected) {
        try {
          const created = await createGoogleTask(task.title, task.notes, dateKey);
          task.id = created.id;
        } catch (err) {
          console.warn("No se pudo crear la tarea de Google desde la nota:", err);
        }
      }
      setGoogleTasks((prev) => [task, ...prev]);
      triggerCelebration();
    },
    [touch, triggerCelebration]
  );

  const deleteCalendarNote = useCallback(
    async (dateKey: string, noteId: string) => {
      const note = (latest.current.calendarNotes[dateKey] || []).find((n) => n.id === noteId);
      setCalendarNotes((prev) => {
        const kept = (prev[dateKey] || []).filter((n) => n.id !== noteId);
        const next = { ...prev, [dateKey]: kept };
        if (!kept.length) delete next[dateKey];
        return next;
      });
      touch(true);
      if (note) {
        const linked = latest.current.googleTasks.find((t) => t.id === "task-" + noteId || sameText(t.title, note.text));
        if (linked && latest.current.isTasksConnected) deleteRemoteGoogleTask(linked.id).catch((e: any) => console.warn(e));
      }
      setGoogleTasks((prev) => prev.filter((t) => t.id !== "task-" + noteId && t.id !== noteId && (!note || !sameText(t.title, note.text))));
    },
    [touch]
  );

  const toggleCalendarNote = useCallback(
    async (dateKey: string, noteId: string) => {
      const note = (latest.current.calendarNotes[dateKey] || []).find((n) => n.id === noteId);
      if (!note) return;
      const completed = !note.isCompleted;
      setCalendarNotes((prev) => ({ ...prev, [dateKey]: (prev[dateKey] || []).map((n) => (n.id === noteId ? { ...n, isCompleted: completed } : n)) }));
      touch(true);
      const linked = latest.current.googleTasks.find((t) => t.id === "task-" + noteId || sameText(t.title, note.text));
      if (linked) {
        setGoogleTasks((prev) => prev.map((t) => (t.id === linked.id ? { ...t, status: completed ? "completed" : "needsAction" } : t)));
        if (latest.current.isTasksConnected) setGoogleTaskCompleted(linked.id, completed).catch((e: any) => console.warn(e));
      }
    },
    [touch]
  );

  /* ---------------- Materias y evaluaciones ---------------- */
  const addSubject = useCallback(
    (subject: any) => {
      setSubjects((prev) => [...prev, recalculateSubject({ ...subject, id: "sub-" + Date.now(), accumulatedWeight: 0, currentAverage: 0 })]);
      touch();
      triggerCelebration();
    },
    [touch, triggerCelebration]
  );
  const updateSubject = useCallback(
    (id: string, fields: any) => {
      setSubjects((prev) => prev.map((s) => (s.id === id ? recalculateSubject({ ...s, ...fields }) : s)));
      touch();
    },
    [touch]
  );
  const deleteSubject = useCallback(
    (id: string) => {
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      touch();
    },
    [touch]
  );
  const addEvaluationToSubject = useCallback(
    (subjectId: string, evaluation: any) => {
      setSubjects((prev) => prev.map((s) => (s.id !== subjectId ? s : recalculateSubject({ ...s, evaluations: [...s.evaluations, { ...evaluation, id: newId("ev") }] }))));
      touch();
      triggerCelebration();
    },
    [touch, triggerCelebration]
  );
  const updateEvaluationScore = useCallback(
    (subjectId: string, evaluationId: string, score: number) => {
      setSubjects((prev) =>
        prev.map((s) => (s.id !== subjectId ? s : recalculateSubject({ ...s, evaluations: s.evaluations.map((e: any) => (e.id !== evaluationId ? e : { ...e, score, isCompleted: true })) })))
      );
      touch();
    },
    [touch]
  );
  const deleteEvaluation = useCallback(
    (subjectId: string, evaluationId: string) => {
      setSubjects((prev) => prev.map((s) => (s.id !== subjectId ? s : recalculateSubject({ ...s, evaluations: s.evaluations.filter((e: any) => e.id !== evaluationId) }))));
      touch();
    },
    [touch]
  );

  /* ---------------- Horario ---------------- */
  const addScheduleEvent = useCallback(
    (event: any) => {
      setSchedule((prev) => [...prev, { ...event, id: newId("sch") }]);
      touch(true);
      triggerCelebration();
    },
    [touch, triggerCelebration]
  );
  const updateScheduleEvent = useCallback(
    (id: string, fields: any) => {
      setSchedule((prev) => prev.map((e) => (e.id === id ? { ...e, ...fields } : e)));
      touch(true);
    },
    [touch]
  );
  const deleteScheduleEvent = useCallback(
    (id: string) => {
      setSchedule((prev) => prev.filter((e) => e.id !== id));
      touch(true);
    },
    [touch]
  );
  const replaceSchedule = useCallback(
    (events: any[]) => {
      setSchedule(events);
      touch(true);
      triggerCelebration();
    },
    [touch, triggerCelebration]
  );

  /* ---------------- Apuntes ---------------- */
  const addNote = useCallback(
    (note: any) => {
      setNotes((prev) => [{ ...note, id: "note-" + Date.now(), updatedAt: "Recién guardado", updatedAtISO: new Date().toISOString() }, ...prev]);
      touch(true);
      triggerCelebration();
    },
    [touch, triggerCelebration]
  );
  const updateNote = useCallback(
    (id: string, fields: any) => {
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...fields, updatedAt: "Editado hace un momento", updatedAtISO: new Date().toISOString() } : n)));
      touch(true);
    },
    [touch]
  );
  const deleteNote = useCallback(
    (id: string) => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      touch(true);
    },
    [touch]
  );
  const toggleStarNote = useCallback(
    (id: string) => {
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, isStarred: !n.isStarred } : n)));
      touch(true);
    },
    [touch]
  );

  /* ---------------- Biblioteca ---------------- */
  const addLibraryResource = useCallback(
    (resource: any) => {
      setLibrary((prev) => [{ ...resource, id: "lib-" + Date.now(), viewedAt: "Recién añadido" }, ...prev]);
      touch();
      triggerCelebration();
    },
    [touch, triggerCelebration]
  );
  const deleteLibraryResource = useCallback(
    (id: string) => {
      setLibrary((prev) => prev.filter((r) => r.id !== id));
      touch();
    },
    [touch]
  );

  /* ---------------- Sesiones de estudio (Cinnabot) ---------------- */
  const saveStudySession = useCallback(
    (session: any) => {
      setStudySessions((prev) => {
        const idx = prev.findIndex((s) => s.id === session.id);
        if (idx < 0) return [session, ...prev];
        const next = [...prev];
        next[idx] = session;
        return next;
      });
      touch(true);
    },
    [touch]
  );
  const createStudySession = useCallback(
    (topic: string) => {
      const session = welcomeSession(topic);
      setStudySessions((prev) => [session, ...prev]);
      setActiveSessionId(session.id);
      touch(true);
      return session.id;
    },
    [touch]
  );
  const deleteStudySession = useCallback(
    (id: string) => {
      const remaining = latest.current.studySessions.filter((s) => s.id !== id);
      if (!remaining.length) {
        const fallback = welcomeSession("Medicina General", false);
        setStudySessions([fallback]);
        setActiveSessionId(fallback.id);
      } else {
        setStudySessions(remaining);
        setActiveSessionId((current) => (current === id ? remaining[0].id : current));
      }
      touch(true);
    },
    [touch]
  );
  // Si la sesión activa ya no existe (por datos de otra sesión/nube), se elige la primera
  useEffect(() => {
    if (studySessions.length && !studySessions.some((s) => s.id === activeSessionId)) setActiveSessionId(studySessions[0].id);
  }, [studySessions, activeSessionId]);

  const updateProfile = useCallback(
    (data: any) => {
      setProfile((prev: any) => ({ ...prev, ...data }));
      touch();
    },
    [touch]
  );

  /* ---------------- Pomodoro ---------------- */
  const [pomodoro, setPomodoro] = useState<PomodoroState>(initialPomodoro);
  const [, forceTick] = useState(0);
  const isRunning = pomodoro.endAt !== null;
  const timeLeft = isRunning ? Math.max(0, Math.ceil((pomodoro.endAt! - Date.now()) / 1000)) : pomodoro.remaining;

  useEffect(() => saveJson(LS.pomodoro, pomodoro), [pomodoro]);

  const finishPomodoro = useCallback(() => {
    setPomodoro((p) => {
      const wasFocus = p.phase === "Foco";
      const done = p.doneCount + (wasFocus ? 1 : 0);
      const next: PomodoroPhase = wasFocus ? (done % 4 === 0 ? "Descanso Largo" : "Descanso Corto") : "Foco";
      return { ...p, phase: next, duration: PHASE_SECONDS[next], remaining: PHASE_SECONDS[next], endAt: null, doneCount: done, doneDate: todayKey() };
    });
    playAlarmSound();
    pauseSpotify().catch(() => {});
    triggerCelebration();
    try {
      if ("Notification" in window && Notification.permission === "granted" && document.hidden)
        new Notification("Portal Sophia 🌸", { body: "¡Tu bloque terminó! Es hora de cambiar de fase." });
    } catch {}
  }, [triggerCelebration]);

  // Solo vigila cuándo termina (sin volver a dibujar todo el portal cada segundo): los relojes del
  // Pomodoro cuentan solos con usePomodoroTiempo().
  useEffect(() => {
    if (!isRunning || pomodoro.endAt === null) return;
    const t = window.setTimeout(() => {
      forceTick((n) => n + 1);
      finishPomodoro();
    }, Math.max(0, pomodoro.endAt - Date.now()) + 50);
    return () => clearTimeout(t);
  }, [isRunning, pomodoro.endAt, finishPomodoro]);

  // Al volver a la pestaña después de un rato, comprueba si ya terminó
  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden && pomodoro.endAt !== null && pomodoro.endAt - Date.now() <= 0) finishPomodoro();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [pomodoro.endAt, finishPomodoro]);

  const startPomodoro = useCallback(() => {
    try {
      if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
    } catch {}
    setPomodoro((p) => {
      const remaining = p.remaining > 0 ? p.remaining : p.duration;
      return { ...p, remaining, endAt: Date.now() + remaining * 1000 };
    });
  }, []);
  const pausePomodoro = useCallback(() => {
    setPomodoro((p) => (p.endAt === null ? p : { ...p, remaining: Math.max(1, Math.ceil((p.endAt - Date.now()) / 1000)), endAt: null }));
  }, []);
  const resetPomodoro = useCallback((minutes = 25) => {
    setPomodoro((p) => ({ ...p, endAt: null, duration: minutes * 60, remaining: minutes * 60 }));
  }, []);
  const skipPomodoro = useCallback(() => {
    setPomodoro((p) => {
      const next: PomodoroPhase = p.phase === "Foco" ? "Descanso Corto" : "Foco";
      return { ...p, phase: next, duration: PHASE_SECONDS[next], remaining: PHASE_SECONDS[next], endAt: null };
    });
  }, []);
  const adjustPomodoroMinutes = useCallback((delta: number) => {
    setPomodoro((p) => {
      const current = p.endAt !== null ? Math.max(0, Math.ceil((p.endAt - Date.now()) / 1000)) : p.remaining;
      const seconds = Math.max(1, Math.min(120, Math.floor(current / 60) + delta)) * 60;
      return { ...p, duration: seconds, remaining: seconds, endAt: p.endAt !== null ? Date.now() + seconds * 1000 : null };
    });
  }, []);
  const setPomodoroSubject = useCallback((subject: string) => setPomodoro((p) => ({ ...p, subject })), []);

  /* ---------------- Inspiración y cartas sorpresa ---------------- */
  const getRandomInspiration = useCallback(() => {
    setCurrentInspiration(DAILY_INSPIRATIONS[Math.floor(Math.random() * DAILY_INSPIRATIONS.length)]);
    setIsInspirationOpen(true);
  }, []);

  useEffect(() => {
    let lastOpened = "";
    const unsubscribe = subscribeToLetters((letters: any[]) => {
      setSurpriseMessages(letters);
      const today = todayKey();
      const found = letters.find((l) => isLetterActive(l, today)) || letters.find((l) => (l.startDate || l.targetDate || "") <= today && !l.read);
      if (found) {
        setActiveSurpriseMessage(found);
        // Se abre al cargar y también cuando llega una carta nueva mientras la página está abierta
        if (found.id !== lastOpened && (!lastOpened || !found.read)) {
          lastOpened = found.id;
          setTimeout(() => setIsSurpriseModalOpen(true), 600);
        }
      } else setActiveSurpriseMessage(null);
    });
    return () => unsubscribe();
  }, []);

  const openSurpriseMessage = useCallback((message: any) => {
    setActiveSurpriseMessage(message);
    setIsSurpriseModalOpen(true);
  }, []);

  /* ---------------- Actividad compartida (activada por defecto, visible y apagable) ---------------- */
  const setSharePresence = useCallback((enabled: boolean) => {
    setSharePresenceState(enabled);
    try {
      localStorage.setItem(LS.sharePresence, enabled ? "1" : "0");
    } catch {}
  }, []);

  // Aviso la primera vez: nadie debe ser vigilada sin saberlo.
  useEffect(() => {
    if (!sharePresence) return;
    try {
      if (localStorage.getItem("sophia_presence_notice_v1")) return;
      localStorage.setItem("sophia_presence_notice_v1", "1");
    } catch {
      return;
    }
    toast.info("💚 Ale puede ver tu actividad en el portal (en qué pestaña estás, tu dispositivo y cuándo te conectaste). No incluye apuntes ni notas. Puedes apagarlo cuando quieras en Mi Perfil → Compartir actividad.", 15000);
  }, [sharePresence]);

  useEffect(() => {
    if (!sharePresence) return;
    trackDevice(activeTab);
    const interval = setInterval(() => trackDevice(activeTab), 45000);
    return () => clearInterval(interval);
  }, [activeTab, sharePresence]);

  /* ---------------- Atajos del panel secreto ---------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "s") || (e.ctrlKey && e.altKey && e.key.toLowerCase() === "m")) {
        e.preventDefault();
        setIsSecretAdminOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    const w = window as any;
    w.novio = () => setIsSecretAdminOpen(true);
    w.abrirPanelSecreto = () => setIsSecretAdminOpen(true);
    w.mensajes = () => setIsSecretAdminOpen(true);
    w.adminCartas = () => setIsSecretAdminOpen(true);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---------------- Valor del contexto ---------------- */
  const value = useMemo<AppContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      appSlug,
      openApp,
      user,
      profile,
      updateProfile,
      subjects,
      addSubject,
      updateSubject,
      deleteSubject,
      addEvaluationToSubject,
      updateEvaluationScore,
      deleteEvaluation,
      schedule,
      addScheduleEvent,
      updateScheduleEvent,
      deleteScheduleEvent,
      replaceSchedule,
      spaceCode,
      setSpaceCode,
      calendarNotes,
      addCalendarNote,
      deleteCalendarNote,
      toggleCalendarNote,
      refreshFromCloudSpace,
      notes,
      addNote,
      updateNote,
      deleteNote,
      toggleStarNote,
      library,
      addLibraryResource,
      deleteLibraryResource,
      studySessions,
      activeSessionId,
      setActiveSessionId,
      saveStudySession,
      createStudySession,
      deleteStudySession,
      pomodoroMinutes: Math.floor(timeLeft / 60),
      pomodoroSeconds: timeLeft % 60,
      pomodoroTimeLeft: timeLeft,
      pomodoroDuration: pomodoro.duration,
      pomodoroEndAt: pomodoro.endAt,
      pomodoroRemaining: pomodoro.remaining,
      adjustPomodoroMinutes,
      pomodoroIsRunning: isRunning,
      pomodoroPhase: pomodoro.phase,
      pomodoroSubject: pomodoro.subject,
      setPomodoroSubject,
      startPomodoro,
      pausePomodoro,
      resetPomodoro,
      skipPomodoro,
      completedPomodoros: pomodoro.doneCount,
      isPomodoroModalOpen,
      setIsPomodoroModalOpen,
      googleTasks,
      isTasksConnected,
      connectGoogleTasks,
      syncAllTasksWithGoogle,
      addNewGoogleTask,
      toggleGoogleTask,
      deleteGoogleTask,
      syncExamToTasks,
      isTasksLoading,
      isInspirationOpen,
      setIsInspirationOpen,
      currentInspiration,
      getRandomInspiration,
      surpriseMessages,
      activeSurpriseMessage,
      isSurpriseModalOpen,
      setIsSurpriseModalOpen,
      isSecretAdminOpen,
      setIsSecretAdminOpen,
      openSurpriseMessage,
      sharePresence,
      setSharePresence,
      loginWithGoogle,
      logout,
      triggerCelebration,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      activeTab, appSlug, user, profile, subjects, schedule, spaceCode, calendarNotes, notes, library, studySessions, activeSessionId, pomodoro, isRunning,
      isPomodoroModalOpen, googleTasks, isTasksConnected, isTasksLoading, isInspirationOpen, currentInspiration, surpriseMessages, activeSurpriseMessage,
      isSurpriseModalOpen, isSecretAdminOpen, sharePresence,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = (): AppContextValue => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe usarse dentro de <AppProvider>");
  return ctx;
};

/** Tiempo del Pomodoro que se actualiza solo una vez por segundo y solo en quien lo muestra. */
export function usePomodoroTiempo() {
  const { pomodoroEndAt, pomodoroRemaining } = useApp() as any;
  const [, tic] = useState(0);
  useEffect(() => {
    if (pomodoroEndAt == null) return;
    let id: number;
    const siguiente = () => {
      tic((n) => n + 1);
      id = window.setTimeout(siguiente, 1000 - (Date.now() % 1000) + 5);
    };
    id = window.setTimeout(siguiente, 1000 - (Date.now() % 1000) + 5);
    return () => clearTimeout(id);
  }, [pomodoroEndAt]);
  const left = pomodoroEndAt != null ? Math.max(0, Math.ceil((pomodoroEndAt - Date.now()) / 1000)) : pomodoroRemaining ?? 0;
  return { pomodoroTimeLeft: left, pomodoroMinutes: Math.floor(left / 60), pomodoroSeconds: left % 60 };
}
