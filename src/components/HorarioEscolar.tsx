// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import React from "react";
import { AnimatePresence } from "motion/react";
import { motion } from "motion/react";
import { HorarioHtmlView } from "./HorarioHtmlView";
import { useApp } from "../context/AppContext";
import { notify } from "../lib/toast";
import {
  COLOR_PALETTE,
  ICON_OPTIONS,
  SOPHIA_DEFAULT_SCHEDULE,
  SWEET_GREETING_TOASTS,
  downloadICSFile,
  generateScheduleICS,
  parseUploadedHorarioFile,
  saveToFirestoreSpace,
} from "../lib/firebaseSpaceSync";

export const Rp = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const Qb = [
  { id: 1, name: "Lunes", short: "Lun" },
  { id: 2, name: "Martes", short: "Mar" },
  { id: 3, name: "Mi\xE9rcoles", short: "Mi\xE9" },
  { id: 4, name: "Jueves", short: "Jue" },
  { id: 5, name: "Viernes", short: "Vie" },
  { id: 6, name: "S\xE1bado", short: "S\xE1b" },
];

export const NL = 6;

export const ube = 20;

export const Id = 64;

export const HorarioEscolar = () => {
  const {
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
      googleTasks,
      addNewGoogleTask,
      toggleGoogleTask,
      deleteGoogleTask,
      profile,
      triggerCelebration,
    } = useApp(),
    [w, T] = React.useState(false),
    [k, A] = React.useState(false),
    [N, _] = React.useState(null),
    [S, I] = React.useState(false),
    [R, H] = React.useState(false),
    [L, U] = React.useState(false),
    [O, W] = React.useState(false),
    [j, X] = React.useState(""),
    [te, ne] = React.useState(""),
    [q, P] = React.useState("none"),
    [Z, $] = React.useState(true),
    [pe, Ce] = React.useState(() => /* @__PURE__ */ new Date());
  React.useEffect(() => {
    const Ue = setInterval(() => {
      Ce(/* @__PURE__ */ new Date());
    }, 1e3);
    return () => clearInterval(Ue);
  }, []);
  const xe = React.useMemo(
      () =>
        new Intl.DateTimeFormat("es-CO", {
          timeZone: "America/Bogota",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        }).format(pe),
      [pe],
    ),
    Se = React.useMemo(
      () =>
        new Intl.DateTimeFormat("es-CO", {
          timeZone: "America/Bogota",
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(pe),
      [pe],
    ),
    [Ve, Ie] = React.useState(() => /* @__PURE__ */ new Date()),
    [Pe, nt] = React.useState(() => /* @__PURE__ */ new Date().getDate()),
    [xt, kt] = React.useState(""),
    [V, he] = React.useState(false),
    [de, ye] = React.useState(null),
    [ce, Ee] = React.useState(spaceCode),
    [$e, st] = React.useState(false),
    [Ae, ae] = React.useState(null),
    Te = React.useRef(null),
    [Fe, Be] = React.useState(""),
    [He, F] = React.useState("Semiolog\xEDa"),
    [me, ke] = React.useState("08:00"),
    [Ge, fe] = React.useState("10:00"),
    [se, K] = React.useState(1),
    [we, Me] = React.useState("Facultad de Medicina"),
    [je, Je] = React.useState("class"),
    [ht, Xe] = React.useState(COLOR_PALETTE[0].val),
    [Bt, bt] = React.useState("stetho"),
    [et, It] = React.useState(""),
    Xt = React.useMemo(() => {
      const Ue = [];
      for (let $t = NL; $t < ube; $t++) Ue.push(`${$t.toString().padStart(2, "0")}:00`);
      return Ue;
    }, []),
    xn = (Ue) => {
      if (!Ue) return 0;
      const $t = Ue.split(":"),
        Fn = parseInt($t[0], 10) || 0,
        Dn = parseInt($t[1], 10) || 0;
      return Fn + Dn / 60;
    },
    tr = (Ue) => {
      if (Ue.color) return { backgroundColor: Ue.color, borderColor: "rgba(0, 0, 0, 0.14)", color: "#1e293b" };
      const $t = (Ue.title + " " + Ue.subject).toLowerCase();
      return $t.includes("semiolog\xEDa")
        ? { backgroundColor: "#7dd3fc", borderColor: "#38bdf8", color: "#0369a1" }
        : $t.includes("molecular") || $t.includes("biolog\xEDa")
          ? { backgroundColor: "#d8b4fe", borderColor: "#c084fc", color: "#6b21a8" }
          : $t.includes("farmacolog\xEDa") || $t.includes("farma")
            ? { backgroundColor: "#fbcfe8", borderColor: "#f472b6", color: "#be185d" }
            : $t.includes("fisiolog\xEDa pr\xE1ctica")
              ? { backgroundColor: "#fef08a", borderColor: "#fde047", color: "#854d0e" }
              : $t.includes("fisiolog\xEDa")
                ? { backgroundColor: "#bbf7d0", borderColor: "#86efac", color: "#15803d" }
                : { backgroundColor: "#fed7aa", borderColor: "#fb923c", color: "#9a3412" };
    },
    ue = (Ue) => {
      const $t = ICON_OPTIONS.find((Fn) => Fn.key === Ue);
      return $t ? $t.symbol : "schedule";
    },
    J = React.useMemo(() => {
      var qt, nn, pn, ar;
      const $t = new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Bogota",
          hour12: false,
          weekday: "short",
          hour: "numeric",
          minute: "numeric",
        }).formatToParts(pe),
        Fn = parseInt(((qt = $t.find((kn) => kn.type === "hour")) == null ? void 0 : qt.value) || "0", 10),
        Dn = parseInt(((nn = $t.find((kn) => kn.type === "minute")) == null ? void 0 : nn.value) || "0", 10),
        Or = ((pn = $t.find((kn) => kn.type === "weekday")) == null ? void 0 : pn.value) || "Fri",
        Zn = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[Or] || 5,
        In = Fn + Dn / 60,
        Et = schedule.filter((kn) => kn.dayOfWeek === Zn).sort((kn, Sr) => xn(kn.startTime) - xn(Sr.startTime));
      let De = null,
        Ke = null;
      for (const kn of Et) {
        const Sr = xn(kn.startTime),
          Fr = xn(kn.endTime);
        if (In >= Sr && In < Fr) {
          const mi = (Fr - Sr) * 60,
            ei = (In - Sr) * 60,
            Xr = Math.max(1, Math.round((Fr - In) * 60)),
            Do = Math.min(100, Math.max(5, Math.round((ei / mi) * 100)));
          De = { event: kn, remainingMinutes: Xr, progressPercent: Do, endsAt: kn.endTime };
          break;
        } else if (Sr > In && !Ke) {
          const mi = Math.max(1, Math.round((Sr - In) * 60));
          Ke = { event: kn, minutesUntil: mi, startsAt: kn.startTime };
        }
      }
      let Mt = null;
      if (!De && !Ke)
        for (let kn = 1; kn <= 7; kn++) {
          const Sr = ((Zn - 1 + kn) % 7) + 1,
            Fr = schedule.filter((mi) => mi.dayOfWeek === Sr).sort((mi, ei) => xn(mi.startTime) - xn(ei.startTime));
          if (Fr.length > 0) {
            const mi = ((ar = Qb.find((ei) => ei.id === Sr)) == null ? void 0 : ar.name) || "Lunes";
            Mt = { event: Fr[0], dayName: mi };
            break;
          }
        }
      return {
        currentDayOfWeek: Zn,
        currentDec: In,
        todayClassesCount: Et.length,
        activeClass: De,
        upcomingClass: Ke,
        nextScheduledEventAcrossWeek: Mt,
      };
    }, [pe, schedule]),
    Ne = (Ue) => {
      (_(Ue),
        Be(Ue.title),
        F(Ue.subject),
        ke(Ue.startTime),
        fe(Ue.endTime),
        K(Ue.dayOfWeek),
        Me(Ue.location || "Facultad de Medicina"),
        Je(Ue.type || "class"),
        Xe(Ue.color || COLOR_PALETTE[0].val),
        bt(Ue.icon || "none"));
    },
    it = (Ue, $t) => {
      (_(null), Be(""), F("Semiolog\xEDa"), ke($t || "08:00"));
      const Fn = $t ? (parseInt($t, 10) + 2).toString().padStart(2, "0") + ":00" : "10:00";
      (fe(Fn), K(Ue || 1), Me("Facultad de Medicina"), Je("class"), Xe(COLOR_PALETTE[0].val), bt("stetho"), A(true));
    },
    At = (Ue) => {
      (Ue.preventDefault(),
        Fe.trim() &&
          (N
            ? (updateScheduleEvent(N.id, {
                title: Fe.trim(),
                subject: He,
                startTime: me,
                endTime: Ge,
                dayOfWeek: Number(se),
                location: we,
                type: je,
                color: ht,
                icon: Bt,
              }),
              _(null))
            : (addScheduleEvent({
                title: Fe.trim(),
                subject: He,
                startTime: me,
                endTime: Ge,
                dayOfWeek: Number(se),
                location: we || "Facultad de Medicina",
                type: je,
                color: ht,
                icon: Bt,
              }),
              A(false))));
    },
    Kt = (Ue) => {
      (deleteScheduleEvent(Ue), _(null), triggerCelebration());
    },
    Ot = (Ue) => {
      (Ue.preventDefault(), et.trim() && (addNewGoogleTask(et.trim()), It(""), H(false)));
    },
    Qn = () => {
      const Ue = SWEET_GREETING_TOASTS[Math.floor(Math.random() * SWEET_GREETING_TOASTS.length)];
      (ye(Ue), triggerCelebration(), setTimeout(() => ye(null), 3500));
    },
    Rr = () => {
      window.confirm(
        "\xBFDeseas restablecer el horario al predeterminado de Sophia (14 asignaturas completas con Fisiolog\xEDa 14:00 - 18:00)?",
      ) && (replaceSchedule(SOPHIA_DEFAULT_SCHEDULE), triggerCelebration());
    },
    Er = () => {
      const Ue = generateScheduleICS(schedule);
      (downloadICSFile(Ue, "horario_sophia_medicina_2026.ics"), triggerCelebration());
    },
    zr = (Ue) => {
      var Dn;
      const $t = (Dn = Ue.target.files) == null ? void 0 : Dn[0];
      if (!$t) return;
      const Fn = new FileReader();
      ((Fn.onload = (Or) => {
        var Zn;
        const Bi = (Zn = Or.target) == null ? void 0 : Zn.result;
        if (Bi) {
          const In = parseUploadedHorarioFile(Bi);
          In.schedule && In.schedule.length > 0
            ? (replaceSchedule(In.schedule),
              In.tasks && In.tasks.length > 0 && In.tasks.forEach((Et) => addNewGoogleTask(Et.title, Et.notes)),
              notify(`\xA1Se importaron con \xE9xito ${In.schedule.length} clases y notas de tu archivo! \u{1F338}\u2728`),
              triggerCelebration())
            : notify("No se pudieron extraer clases del archivo. Verifica que contenga el horario en HTML o JSON.");
        }
      }),
        Fn.readAsText($t),
        (Ue.target.value = ""));
    },
    Nr = async () => {
      if (ce.trim()) {
        (st(true), ae(null));
        try {
          const Ue = await refreshFromCloudSpace(ce.trim());
          Ue.success
            ? (setSpaceCode(ce.trim()),
              ae({
                type: "success",
                text: `\xA1Se sincronizaron ${Ue.classesCount} clases y ${Ue.notesCount} notas desde la nube con el c\xF3digo "${ce.trim()}"! \u{1F338}\u2728`,
              }),
              triggerCelebration())
            : ae({
                type: "error",
                text: `No se encontraron datos en la nube para el c\xF3digo "${ce.trim()}". Puedes subir tu horario actual para crearlo.`,
              });
        } catch {
          ae({ type: "error", text: "Error de conexi\xF3n al consultar la base de datos de Firebase." });
        } finally {
          st(false);
        }
      }
    },
    ir = async () => {
      if (ce.trim()) {
        (st(true), ae(null));
        try {
          (await saveToFirestoreSpace(ce.trim(), schedule, calendarNotes))
            ? (setSpaceCode(ce.trim()),
              ae({
                type: "success",
                text: `\xA1Horario y notas guardados exitosamente en la nube con el c\xF3digo "${ce.trim()}"! \u{1F338}\u2728`,
              }),
              triggerCelebration())
            : ae({ type: "error", text: "No se pudo guardar en la nube. Revisa la conexi\xF3n." });
        } catch {
          ae({ type: "error", text: "Error al guardar en Firebase." });
        } finally {
          st(false);
        }
      }
    },
    Hn = Ve.getFullYear(),
    cr = Ve.getMonth(),
    ur = () => {
      Ie(new Date(Hn, cr - 1, 1));
    },
    pi = () => {
      Ie(new Date(Hn, cr + 1, 1));
    },
    rt = React.useMemo(() => `${Hn}-${String(cr + 1).padStart(2, "0")}-${String(Pe).padStart(2, "0")}`, [Hn, cr, Pe]),
    ct = React.useMemo(() => calendarNotes[rt] || [], [calendarNotes, rt]),
    Ct = React.useMemo(() => googleTasks.filter((Ue) => (Ue.due ? Ue.due.startsWith(rt) : false)), [googleTasks, rt]),
    ie = (Ue) => {
      const $t = new Date(Ue.getFullYear(), Ue.getMonth(), Ue.getDate()),
        Fn = $t.getDay(),
        Dn = $t.getDate() - Fn + (Fn === 0 ? -6 : 1);
      return (
        $t.setDate(Dn),
        `${$t.getFullYear()}-${String($t.getMonth() + 1).padStart(2, "0")}-${String($t.getDate()).padStart(2, "0")}`
      );
    },
    We = React.useMemo(() => {
      const Ue = /* @__PURE__ */ new Date(),
        $t = `${Ue.getFullYear()}-${String(Ue.getMonth() + 1).padStart(2, "0")}-${String(Ue.getDate()).padStart(2, "0")}`;
      let Fn = 0;
      return (
        Object.entries(calendarNotes).forEach(([Dn, Or]) => {
          Dn >= $t &&
            Or.forEach((Bi) => {
              Bi.isCompleted || Fn++;
            });
        }),
        googleTasks.forEach((Dn) => {
          Dn.due && Dn.due >= $t && Dn.status !== "completed" && Fn++;
        }),
        Fn
      );
    }, [calendarNotes, googleTasks]),
    ot = React.useMemo(() => {
      const Ue = /* @__PURE__ */ new Date(),
        $t = `${Ue.getFullYear()}-${String(Ue.getMonth() + 1).padStart(2, "0")}-${String(Ue.getDate()).padStart(2, "0")}`,
        Fn = [],
        Dn = (In, Et) => {
          const De = In.split("-");
          if (De.length !== 3) return /* @__PURE__ */ new Date(NaN);
          const Ke = parseInt(De[0], 10),
            Mt = parseInt(De[1], 10) - 1,
            qt = parseInt(De[2], 10);
          let nn = 0,
            pn = 0;
          if (Et && Et.includes(":")) {
            const [ar, kn] = Et.split(":");
            ((nn = parseInt(ar, 10) || 0), (pn = parseInt(kn, 10) || 0));
          }
          return new Date(Ke, Mt, qt, nn, pn);
        };
      (Object.entries(calendarNotes).forEach(([In, Et]) => {
        In >= $t &&
          Et.forEach((De) => {
            const Ke = Dn(In, De.time);
            isNaN(Ke.getTime()) ||
              Fn.push({ id: De.id, dateKey: In, title: De.text, time: De.time, isCompleted: De.isCompleted, dateObj: Ke });
          });
      }),
        googleTasks.forEach((In) => {
          if (In.due && In.due >= $t && !Fn.some((Et) => Et.title.toLowerCase() === In.title.toLowerCase())) {
            const Et = Dn(In.due);
            isNaN(Et.getTime()) ||
              Fn.push({ id: In.id, dateKey: In.due, title: In.title, isCompleted: In.status === "completed", dateObj: Et });
          }
        }));
      const Or = Fn.filter((In) => !In.isCompleted).sort((In, Et) => In.dateObj.getTime() - Et.dateObj.getTime()),
        Bi = /* @__PURE__ */ new Set(),
        Zn = [];
      for (const In of Or) {
        const Et = ie(In.dateObj);
        Bi.has(Et) || (Bi.add(Et), Zn.push(In));
      }
      return Zn.slice(0, 3);
    }, [calendarNotes, googleTasks]),
    dt = React.useMemo(() => {
      const Ue = new Date(Hn, cr, Pe),
        $t = new Intl.DateTimeFormat("es-CO", { weekday: "long" }).format(Ue),
        Fn = new Intl.DateTimeFormat("es-CO", { month: "long" }).format(Ue),
        Dn = (Or) => Or.charAt(0).toUpperCase() + Or.slice(1);
      return `${Dn($t)}, ${Pe} De ${Dn(Fn)}`;
    }, [Hn, cr, Pe]),
    at = async (Ue) => {
      (Ue.preventDefault(),
        xt.trim() && (await addCalendarNote(rt, { text: xt.trim(), repeat: "none", remind: true }), kt(""), he(false)));
    },
    Cn = async (Ue) => {
      (Ue.preventDefault(),
        j.trim() &&
          (await addCalendarNote(rt, { text: j.trim(), time: te, repeat: q, remind: Z }), X(""), ne(""), P("none"), $(true)));
    },
    an = React.useMemo(() => {
      const Ue = (new Date(Hn, cr, 1).getDay() + 6) % 7,
        $t = new Date(Hn, cr + 1, 0).getDate(),
        Fn = new Date(Hn, cr, 0).getDate(),
        Dn = [];
      for (let Zn = Ue - 1; Zn >= 0; Zn--) Dn.push({ day: Fn - Zn, currentMonth: false });
      const Or = /* @__PURE__ */ new Date();
      for (let Zn = 1; Zn <= $t; Zn++) {
        const In = Hn === Or.getFullYear() && cr === Or.getMonth() && Zn === Or.getDate(),
          Et = `${Hn}-${String(cr + 1).padStart(2, "0")}-${String(Zn).padStart(2, "0")}`,
          De = !!(calendarNotes[Et] && calendarNotes[Et].length > 0),
          Ke = googleTasks.some((qt) => qt.due && qt.due.startsWith(Et)),
          Mt = De || Ke;
        Dn.push({ day: Zn, currentMonth: true, isToday: In, hasDot: Mt });
      }
      const Bi = 35 - Dn.length > 0 ? 35 - Dn.length : 42 - Dn.length;
      for (let Zn = 1; Zn <= Bi; Zn++) Dn.push({ day: Zn, currentMonth: false });
      return Dn;
    }, [Hn, cr, calendarNotes, googleTasks]),
    br = React.useMemo(() => new Date(Hn, cr, Pe), [Hn, cr, Pe]),
    $n = React.useMemo(() => ((br.getDay() + 6) % 7) + 1, [br]),
    Vr = React.useMemo(() => schedule.filter((Ue) => Ue.dayOfWeek === $n), [schedule, $n]),
    [En, yi] = React.useState(() => localStorage.getItem("sophia_semester_title") || "Semestre 2026-2"),
    [Ui, Ia] = React.useState(() => localStorage.getItem("sophia_semester_start_date") || "2026-08-10"),
    [lr, qr] = React.useState(() => localStorage.getItem("sophia_semester_end_date") || "2026-12-11"),
    [Lr, bi] = React.useState(false),
    [_a, Yn] = React.useState(En),
    [Ri, Ei] = React.useState(Ui),
    [ds, zi] = React.useState(lr),
    Jo = () => {
      (Yn(En), Ei(Ui), zi(lr), bi(true));
    },
    wc = (Ue) => {
      (Ue.preventDefault(),
        !(!Ri || !ds) &&
          (yi(_a.trim() || "Semestre 2026-2"),
          Ia(Ri),
          qr(ds),
          localStorage.setItem("sophia_semester_title", _a.trim() || "Semestre 2026-2"),
          localStorage.setItem("sophia_semester_start_date", Ri),
          localStorage.setItem("sophia_semester_end_date", ds),
          bi(false),
          triggerCelebration()));
    },
    Qs = (Ue) => {
      if (!Ue) return "";
      const $t = Ue.split("-").map(Number);
      if ($t.length !== 3 || !$t[0] || !$t[1] || !$t[2]) return Ue;
      const [Fn, Dn, Or] = $t,
        Bi = new Date(Fn, Dn - 1, Or),
        Zn = Rp[Bi.getMonth()].slice(0, 3);
      return `${Or} ${Zn} ${Fn}`;
    },
    Ga = React.useMemo(() => {
      try {
        const Ue = Ui.split("-").map(Number),
          $t = lr.split("-").map(Number);
        if (Ue.length !== 3 || $t.length !== 3)
          return { totalDays: 120, elapsedDays: 10, remainingDays: 110, percent: 8, statusText: null };
        const [Fn, Dn, Or] = Ue,
          [Bi, Zn, In] = $t,
          Et = new Date(Fn, Dn - 1, Or, 0, 0, 0).getTime(),
          De = new Date(Bi, Zn - 1, In, 23, 59, 59).getTime(),
          Ke = pe.getTime(),
          Mt = Math.max(1, De - Et),
          qt = Math.max(1, Math.round(Mt / (1e3 * 60 * 60 * 24)));
        if (Ke < Et)
          return { totalDays: qt, elapsedDays: 0, remainingDays: qt, percent: 0, statusText: "Pr\xF3ximo a iniciar \u23F3" };
        if (Ke > De)
          return {
            totalDays: qt,
            elapsedDays: qt,
            remainingDays: 0,
            percent: 100,
            statusText: "\xA1Semestre finalizado! \u{1F389}",
          };
        const nn = Math.max(0, Ke - Et),
          pn = Math.round(nn / (1e3 * 60 * 60 * 24)),
          ar = Math.max(0, Math.ceil((De - Ke) / (1e3 * 60 * 60 * 24))),
          kn = Math.min(100, Math.max(1, Math.round((nn / Mt) * 100)));
        return { totalDays: qt, elapsedDays: pn, remainingDays: ar, percent: kn, statusText: null };
      } catch {
        return { totalDays: 120, elapsedDays: 10, remainingDays: 110, percent: 8, statusText: null };
      }
    }, [Ui, lr, pe]);
  return w ? (
    <HorarioHtmlView onBack={() => T(false)} />
  ) : (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-7xl mx-auto relative"
    >
      <input type="file" ref={Te} onChange={zr} accept=".html,.htm,.json,.txt" className="hidden" />
      <AnimatePresence>
        {de && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-[color:var(--b-white)]/95 backdrop-blur-md border-2 border-[color:var(--o-xf472b6)] text-[color:var(--t-xbe185d)] font-black text-sm px-6 py-3 rounded-full shadow-2xl shadow-[#ec4899]/30 flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-lg text-[color:var(--t-xec4899)]">favorite</span>
            <span>{de}</span>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pt-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[color:var(--t-slate-700)] tracking-tight flex items-center gap-2">
              <span>{"Horario & Metas Semanales"}</span>
              <span className="text-[color:var(--t-xec4899)]">🌸</span>
            </h1>
            <button
              onClick={Qn}
              title="Mensaje cariñoso"
              className="w-8 h-8 rounded-full bg-[color:var(--b-white)]/80 border border-[color:var(--o-white)] text-[color:var(--t-xec4899)] hover:bg-[color:var(--b-pink-50)] flex items-center justify-center transition-transform hover:scale-110 shadow-2xs cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">favorite</span>
            </button>
          </div>
          <p className="text-xs sm:text-sm font-medium text-[color:var(--t-slate-400)] mt-1">
            Los bloques de clases se alargan según su duración exacta (ej: 14:00 a 18:00 ocupa 4 horas completas). ¡Haz clic en
            cualquier clase para editarla!
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start xl:self-auto xl:justify-end">
          <button
            onClick={() => T(true)}
            title="Cambiar la vista al horario.html original"
            className="px-4 py-2 rounded-full glass-pill-btn text-[color:var(--t-x0284c7)] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">calendar_month</span>
            <span>Ver horario.html 📅</span>
          </button>
          <button
            onClick={() => {
              (Ee(spaceCode), ae(null), I(true));
            }}
            className="px-4 py-2 rounded-full glass-pill-btn text-[color:var(--t-slate-600)] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm text-[color:var(--t-x0284c7)]">cloud_sync</span>
            <span>Código Nube</span>
          </button>
          <button
            onClick={() => {
              var Ue;
              return (Ue = Te.current) == null ? void 0 : Ue.click();
            }}
            className="px-4 py-2 rounded-full glass-pill-btn text-[color:var(--t-slate-600)] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm text-[color:var(--t-purple-500)]">upload_file</span>
            <span>Subir Horario (.html)</span>
          </button>
          <button
            onClick={Er}
            className="px-4 py-2 rounded-full glass-pill-btn text-[color:var(--t-slate-600)] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm text-[color:var(--t-slate-500)]">event</span>
            <span>Exportar .ICS</span>
          </button>
          <button
            onClick={() => it()}
            className="px-4 py-2 rounded-full bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white text-xs font-extrabold transition-all flex items-center gap-1.5 shadow-md shadow-sky-400/25 hover:scale-103 cursor-pointer border border-[color:var(--o-white)]/60"
          >
            <span className="material-symbols-outlined text-base">add</span>
            <span>+ Agregar Clase</span>
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 liquid-glass p-6 sm:p-7 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[color:var(--o-slate-200)]/60">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[var(--b-sky-100)]/90 to-[var(--b-pink-100)]/90 text-[color:var(--t-x0284c7)] flex items-center justify-center border border-[color:var(--o-white)] shadow-2xs">
                <span className="material-symbols-outlined text-2xl">calendar_view_week</span>
              </div>
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[color:var(--t-slate-700)] tracking-tight flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>Horario Semanal Sophia</span>
                  <span className="whitespace-nowrap px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[color:var(--b-pink-50)] text-[color:var(--t-xec4899)] border border-[color:var(--o-pink-200)]/80 shadow-2xs">
                    Semestre 2026-2 🌸
                  </span>
                </h2>
                <span className="text-[11px] font-semibold text-[color:var(--t-slate-400)]">
                  💡 Bloques proporcionales: Cada clase ocupa su franja horaria real de inicio a fin.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={Rr}
                className="text-[11px] font-bold text-[color:var(--t-sky-600)] hover:text-[color:var(--t-sky-800)] underline px-2 py-1 cursor-pointer whitespace-nowrap"
              >
                Restablecer a 14 clases
              </button>
            </div>
          </div>
          <div className="mt-5 overflow-x-auto no-scrollbar">
            <div className="min-w-[600px]">
              <div className="grid grid-cols-7 text-center text-xs font-bold text-[color:var(--t-slate-600)] pb-3 border-b border-[color:var(--o-slate-200)]/60">
                <div className="text-[11px] font-semibold text-[color:var(--t-slate-400)] flex items-center justify-center">Hora</div>
                {Qb.map((Ue) => {
                  const $t = Ue.id === J.currentDayOfWeek;
                  return (
                    <div
                      className={`text-xs font-black py-1.5 rounded-xl flex items-center justify-center gap-1 transition-all ${$t ? "bg-[color:var(--b-white)]/90 text-[color:var(--t-x0284c7)] border border-[color:var(--o-white)] shadow-2xs font-extrabold" : "text-[color:var(--t-slate-600)]"}`}
                      key={Ue.id}
                    >
                      <span>{Ue.name}</span>
                      {$t && (
                        <span className="text-[9px] bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] text-white px-1.5 py-0.2 rounded-full font-black">
                          HOY
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-7 relative">
                <div className="flex flex-col border-r border-[color:var(--o-slate-200)]/40">
                  {Xt.map((Ue) => (
                    <div
                      style={{ height: `${Id}px` }}
                      className="border-b border-[color:var(--o-slate-200)]/40 text-[11px] font-bold text-[color:var(--t-slate-400)] flex items-start justify-center pt-1.5"
                      key={Ue}
                    >
                      {Ue}
                    </div>
                  ))}
                </div>
                {Qb.map((Ue) => {
                  const $t = schedule.filter((Dn) => Dn.dayOfWeek === Ue.id),
                    Fn = Ue.id === J.currentDayOfWeek;
                  return (
                    <div
                      style={{ height: `${Xt.length * Id}px` }}
                      className={`relative border-r border-[color:var(--o-slate-200)]/40 ${Fn ? "bg-[color:var(--b-sky-50)]/20" : "hover:bg-[color:var(--b-white)]/30"}`}
                      key={Ue.id}
                    >
                      {Xt.map((Dn, Or) => (
                        <div
                          style={{ top: `${Or * Id}px`, height: `${Id}px` }}
                          onClick={() => it(Ue.id, Dn)}
                          title={`Hacer clic para agregar clase a las ${Dn}`}
                          className="absolute left-0 right-0 border-b border-[color:var(--o-slate-200)]/40 hover:bg-[color:var(--b-sky-100)]/30 transition-colors cursor-pointer"
                          key={Dn}
                        />
                      ))}
                      {$t.map((Dn) => {
                        const Or = xn(Dn.startTime),
                          Bi = xn(Dn.endTime),
                          Zn = Math.max(0.5, Bi - Or),
                          In = Math.max(0, (Or - NL) * Id + 2),
                          Et = Math.max(Id - 6, Zn * Id - 6),
                          De = Et >= 110;
                        return (
                          <div
                            onClick={(Ke) => {
                              (Ke.stopPropagation(), Ne(Dn));
                            }}
                            style={{
                              ...tr(Dn),
                              top: `${In}px`,
                              height: `${Et}px`,
                              position: "absolute",
                              left: "3px",
                              right: "3px",
                            }}
                            className="rounded-2xl p-2.5 border border-[color:var(--o-white)]/80 text-center transition-all duration-200 hover:scale-[1.02] hover:shadow-md cursor-pointer active:scale-98 z-10 overflow-hidden flex flex-col justify-between group backdrop-blur-sm"
                            key={Dn.id}
                          >
                            <div>
                              <div className="flex items-center justify-center gap-1">
                                {Dn.icon && Dn.icon !== "none" && (
                                  <span className="material-symbols-outlined text-[13px] opacity-90">{ue(Dn.icon)}</span>
                                )}
                                <p className="font-extrabold text-[11px] leading-tight line-clamp-2">{Dn.title}</p>
                              </div>
                              <div className="mt-1 flex items-center justify-center gap-1">
                                <span className="text-[10px] font-black bg-black/5 px-2 py-0.5 rounded-full inline-block">
                                  {Dn.startTime}
                                  {" - "}
                                  {Dn.endTime}
                                </span>
                              </div>
                            </div>
                            {De && (
                              <div className="mt-auto pt-1 border-t border-black/5 text-[9.5px] font-bold opacity-85 space-y-0.5">
                                <div className="truncate text-center">
                                  {"📍 "}
                                  {Dn.location || "Facultad"}
                                </div>
                                <div className="text-[9px] text-[color:var(--t-x0284c7)] font-extrabold">
                                  {Zn} {Zn === 1 ? "hora" : "horas"}
                                  {" de clase"}
                                </div>
                              </div>
                            )}
                            <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity bg-[color:var(--b-white)]/80 rounded-full w-5 h-5 flex items-center justify-center shadow-xs">
                              <span className="material-symbols-outlined text-[11px] text-[color:var(--t-x701a75)]">edit</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-[color:var(--o-slate-200)]/50 flex flex-wrap items-center justify-between text-xs text-[color:var(--t-slate-400)] font-semibold gap-2">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[color:var(--b-x7dd3fc)]" />
              <span>
                {"Total de asignaturas cargadas: "}
                <strong className="text-[color:var(--t-slate-600)]">
                  {schedule.length}
                  {" bloques"}
                </strong>
              </span>
            </span>
            <span className="text-[11px] text-[color:var(--t-xec4899)] font-bold">🇨🇴 Semestre 2026-2 • Medicina Pediátrica</span>
          </div>
        </div>
        <div className="lg:col-span-4 space-y-5 flex flex-col">
          <div className="liquid-glass p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[color:var(--o-slate-200)]/60 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[color:var(--b-xec4899)] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[color:var(--b-xec4899)]" />
                  </span>
                  <span className="text-[10px] font-black tracking-wider text-[color:var(--t-xec4899)] uppercase">Colombia (UTC-5)</span>
                </div>
                <h3 className="font-display text-2xl xl:text-3xl font-black text-[color:var(--t-slate-700)] tracking-tight mt-0.5 whitespace-nowrap tabular-nums">{xe}</h3>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-extrabold text-[color:var(--t-slate-400)] capitalize block">{Se.split(",")[0]}</span>
                <span className="text-[11px] font-bold text-[color:var(--t-slate-600)]">{Se.split(",")[1] || ""}</span>
              </div>
            </div>
            {J.activeClass ? (
              <div className="p-4 rounded-2xl bg-[color:var(--b-emerald-50)]/80 backdrop-blur-sm border border-[color:var(--o-emerald-200)]/70 text-[color:var(--t-emerald-900)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-[color:var(--b-emerald-600)] text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--b-white)] animate-pulse" />
                    En clase ahora
                  </span>
                  <span className="text-[11px] font-extrabold text-[color:var(--t-emerald-700)]">
                    {"Termina a las "}
                    {J.activeClass.endsAt}
                  </span>
                </div>
                <div>
                  <h4 className="text-sm font-black text-[color:var(--t-emerald-950)] leading-tight">{J.activeClass.event.title}</h4>
                  <p className="text-[11px] font-semibold text-[color:var(--t-emerald-800)] mt-0.5">
                    {"📍 "}
                    {J.activeClass.event.location || "Facultad"}
                    {" • Materia: "}
                    {J.activeClass.event.subject}
                  </p>
                </div>
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[10px] font-extrabold text-[color:var(--t-emerald-700)]">
                    <span>
                      {"Faltan "}
                      {Math.floor(J.activeClass.remainingMinutes / 60)}
                      {"h "}
                      {J.activeClass.remainingMinutes % 60}m
                    </span>
                    <span>{J.activeClass.progressPercent}% transcurrido</span>
                  </div>
                  <div className="w-full bg-[color:var(--b-white)]/80 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-[color:var(--b-emerald-500)] h-full rounded-full transition-all duration-500"
                      style={{ width: `${J.activeClass.progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : J.upcomingClass ? (
              <div className="p-4 rounded-2xl bg-[color:var(--b-sky-50)]/80 backdrop-blur-sm border border-[color:var(--o-sky-200)]/70 text-[color:var(--t-sky-900)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-[color:var(--b-x0284c7)] text-white text-[10px] font-black uppercase tracking-wider">
                    ⏳ Próxima clase hoy
                  </span>
                  <span className="text-[11px] font-black text-[color:var(--t-sky-700)]">
                    {"A las "}
                    {J.upcomingClass.startsAt}
                  </span>
                </div>
                <div>
                  <h4 className="text-sm font-black text-[color:var(--t-sky-950)] leading-tight">{J.upcomingClass.event.title}</h4>
                  <p className="text-[11px] font-semibold text-[color:var(--t-sky-700)] mt-0.5">
                    {"📍 "}
                    {J.upcomingClass.event.location || "Facultad"}
                    {" • Comienza en"}{" "}
                    <strong>
                      {Math.floor(J.upcomingClass.minutesUntil / 60) > 0
                        ? `${Math.floor(J.upcomingClass.minutesUntil / 60)}h `
                        : ""}
                      {J.upcomingClass.minutesUntil % 60}
                      {" min"}
                    </strong>
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[color:var(--b-pink-50)]/80 backdrop-blur-sm border border-[color:var(--o-pink-200)]/70 text-[color:var(--t-slate-700)] space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-black text-[color:var(--t-xec4899)]">
                  <span className="material-symbols-outlined text-base">task_alt</span>
                  <span>¡Clases de hoy finalizadas! 🌸✨</span>
                </div>
                <p className="text-[11px] font-semibold text-[color:var(--t-slate-500)]">
                  {J.nextScheduledEventAcrossWeek
                    ? `Pr\xF3xima clase: ${J.nextScheduledEventAcrossWeek.dayName} a las ${J.nextScheduledEventAcrossWeek.event.startTime} (${J.nextScheduledEventAcrossWeek.event.title})`
                    : "No hay m\xE1s clases registradas esta semana. \xA1Buen descanso!"}
                </p>
              </div>
            )}
            <div className="space-y-2 pt-1 border-t border-[color:var(--o-slate-200)]/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[color:var(--t-slate-700)] flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm text-[color:var(--t-xec4899)]">notifications_active</span>
                  <span>Próximos Recordatorios</span>
                  <span className="text-[9.5px] font-semibold text-[color:var(--t-slate-400)]">(1 por semana)</span>
                </span>
                <span className="text-[10px] font-bold text-[color:var(--t-xec4899)] bg-[color:var(--b-pink-50)]/80 px-2 py-0.5 rounded-full border border-[color:var(--o-pink-200)]/60">
                  {ot.length}
                  {" próximas semanas • "}
                  {We}
                  {" total"}
                </span>
              </div>
              <div className="space-y-1.5">
                {ot.length === 0 ? (
                  <p className="text-[11px] font-semibold text-[color:var(--t-slate-400)] italic text-center py-1">
                    No tienes recordatorios pendientes por ahora 🌸
                  </p>
                ) : (
                  ot.map((Ue) => (
                    <div
                      onClick={() => {
                        const $t = Ue.dateKey.split("-");
                        $t.length === 3 &&
                          (Ie(new Date(parseInt($t[0], 10), parseInt($t[1], 10) - 1, 1)), nt(parseInt($t[2], 10)), W(true));
                      }}
                      className="p-2.5 rounded-2xl bg-[color:var(--b-white)]/70 backdrop-blur-sm border border-[color:var(--o-white)] hover:border-[color:var(--o-xec4899)]/60 hover:bg-[color:var(--b-white)] transition-all flex items-center justify-between gap-2 cursor-pointer group shadow-2xs"
                      key={Ue.id}
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div className="w-4 h-4 rounded-full border-2 border-[color:var(--o-pink-300)] flex items-center justify-center flex-shrink-0 group-hover:bg-[color:var(--b-pink-50)]">
                          <span className="material-symbols-outlined text-[10px] text-[color:var(--t-xec4899)] opacity-0 group-hover:opacity-100">
                            event
                          </span>
                        </div>
                        <span className="text-xs font-bold text-[color:var(--t-slate-700)] truncate group-hover:text-[color:var(--t-xec4899)]">{Ue.title}</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {Ue.time && (
                          <span className="text-[9.5px] font-extrabold text-[color:var(--t-purple-700)] bg-[color:var(--b-purple-50)] px-1.5 py-0.5 rounded-md border border-[color:var(--o-purple-200)]/60">
                            {Ue.time}
                          </span>
                        )}
                        <span className="text-[9.5px] font-bold text-[color:var(--t-xec4899)] bg-[color:var(--b-pink-50)] px-2 py-0.5 rounded-md border border-[color:var(--o-pink-200)]/60">
                          {Ue.dateKey.slice(5)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
          <div className="liquid-glass p-6 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pb-3 border-b border-[color:var(--o-slate-200)]/60">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-xl text-[color:var(--t-xec4899)]">calendar_month</span>
                <h3 className="font-display text-lg font-bold text-[color:var(--t-slate-700)] tracking-tight whitespace-nowrap">Mi Calendario</h3>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-[color:var(--t-slate-600)]">
                <button
                  onClick={ur}
                  title="Mes anterior"
                  className="w-7 h-7 rounded-full bg-[color:var(--b-white)]/80 hover:bg-[color:var(--b-white)] text-[color:var(--t-slate-700)] flex items-center justify-center transition-all font-black cursor-pointer shadow-2xs border border-[color:var(--o-white)]"
                >
                  ‹
                </button>
                <span className="font-display text-sm font-black text-[color:var(--t-xec4899)] whitespace-nowrap capitalize">
                  {Rp[cr]} {Hn}
                </span>
                <button
                  onClick={pi}
                  title="Mes siguiente"
                  className="w-7 h-7 rounded-full bg-[color:var(--b-white)]/80 hover:bg-[color:var(--b-white)] text-[color:var(--t-slate-700)] flex items-center justify-center transition-all font-black cursor-pointer shadow-2xs border border-[color:var(--o-white)]"
                >
                  ›
                </button>
              </div>
            </div>
            <div className="mt-3">
              <div className="grid grid-cols-7 text-center text-[11px] font-extrabold text-[color:var(--t-slate-400)] pb-2">
                <span>L</span>
                <span>M</span>
                <span>M</span>
                <span>J</span>
                <span>V</span>
                <span>S</span>
                <span className="text-[color:var(--t-xec4899)]">D</span>
              </div>
              <div className="grid grid-cols-7 text-center text-xs gap-1.5">
                {an.map((Ue, $t) => {
                  const Fn = Ue.currentMonth && Ue.day === Pe;
                  return (
                    <div
                      onClick={() => {
                        Ue.currentMonth && (nt(Ue.day), he(false), W(true));
                      }}
                      className="flex flex-col items-center justify-center cursor-pointer py-0.5 group"
                      key={$t}
                    >
                      <div
                        className={`w-8 h-8 rounded-2xl flex items-center justify-center text-[11px] font-extrabold transition-all ${Ue.isToday ? "bg-gradient-to-br from-[var(--b-sky-400)] to-[var(--b-indigo-400)] text-white font-black shadow-md scale-105 border border-[color:var(--o-white)]" : Fn ? "bg-[color:var(--b-xec4899)] text-white shadow-sm ring-2 ring-[color:var(--o-pink-200)]" : Ue.currentMonth ? "text-[color:var(--t-slate-700)] bg-[color:var(--b-white)]/60 hover:bg-[color:var(--b-white)] group-hover:border-[color:var(--o-pink-300)] border border-[color:var(--o-white)]/80 shadow-2xs" : "text-[color:var(--t-slate-300)] opacity-30"}`}
                      >
                        {Ue.day}
                      </div>
                      {Ue.hasDot && Ue.currentMonth && !Ue.isToday && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--b-xec4899)] mt-1 shadow-xs" />
                      )}
                      {Ue.isToday && <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--b-white)] mt-1 shadow-xs" />}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="pt-3 text-center border-t border-[color:var(--o-slate-200)]/50 mt-3 flex items-center justify-between">
              <span className="text-[11px] font-bold text-[color:var(--t-slate-500)]">
                {Pe}
                {" de "}
                {Rp[cr]}
                {" ("}
                {ct.length + Ct.length} {ct.length + Ct.length === 1 ? "nota" : "notas"}
                {", "}
                {Vr.length} {Vr.length === 1 ? "clase" : "clases"})
              </span>
              <button
                onClick={() => W(true)}
                className="text-xs font-bold text-[color:var(--t-sky-600)] hover:text-[color:var(--t-xec4899)] transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Ver Notas</span>
                <span>→</span>
              </button>
            </div>
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              initial={{ opacity: 0, y: -10, height: "auto" }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="liquid-glass p-6 space-y-4"
              key={`${Hn}-${cr}-${Pe}`}
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-[color:var(--o-slate-200)]/60">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-[var(--b-sky-100)] to-[var(--b-pink-100)] border border-[color:var(--o-white)] text-[color:var(--t-xec4899)] flex items-center justify-center font-display font-black text-xs shadow-2xs">
                    {Pe}
                  </div>
                  <div>
                    <h4 className="font-display text-sm font-bold text-[color:var(--t-slate-700)]">{dt}</h4>
                    <p className="text-[10px] font-bold text-[color:var(--t-xec4899)]">
                      {Vr.length} {Vr.length === 1 ? "clase programada" : "clases programadas"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => W(true)}
                  className="px-3 py-1 rounded-full glass-pill-btn text-[color:var(--t-xec4899)] text-xs font-black transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <span>+</span>
                  <span>Nota</span>
                </button>
              </div>
              {ct.length > 0 || Ct.length > 0 ? (
                <div className="space-y-2">
                  <span className="text-[11px] font-extrabold text-[color:var(--t-slate-600)] block">📝 Recordatorios y notas de este día:</span>
                  <div className="space-y-2">
                    {ct.map((Ue) => (
                      <div
                        className={`p-3 rounded-2xl border transition-all flex items-start justify-between gap-2.5 ${Ue.isCompleted ? "bg-[color:var(--b-white)]/40 border-[color:var(--o-slate-200)]/60 opacity-60" : "bg-[color:var(--b-white)]/70 backdrop-blur-sm border-[color:var(--o-white)] shadow-2xs"}`}
                        key={Ue.id}
                      >
                        <div
                          onClick={() => toggleCalendarNote(rt, Ue.id)}
                          className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0"
                        >
                          <div
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 flex-shrink-0 ${Ue.isCompleted ? "bg-[color:var(--b-xec4899)] border-[color:var(--o-xec4899)] text-white" : "border-[color:var(--o-pink-300)] bg-[color:var(--b-white)]"}`}
                          >
                            {Ue.isCompleted && <span className="material-symbols-outlined text-xs font-black">check</span>}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {Ue.time && (
                                <span className="px-2 py-0.5 rounded-full bg-[color:var(--b-pink-50)] text-[color:var(--t-xec4899)] font-extrabold text-[10px] border border-[color:var(--o-pink-200)]/60">
                                  {Ue.time}
                                </span>
                              )}
                            </div>
                            <p
                              className={`text-xs font-semibold mt-0.5 ${Ue.isCompleted ? "line-through text-[color:var(--t-slate-400)]" : "text-[color:var(--t-slate-700)]"}`}
                            >
                              {Ue.text}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => deleteCalendarNote(rt, Ue.id)}
                          className="text-[color:var(--t-slate-300)] hover:text-[color:var(--t-red-500)] text-xs p-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-sm">close</span>
                        </button>
                      </div>
                    ))}
                    {Ct.map((Ue) => {
                      const $t = Ue.status === "completed";
                      return (
                        <div
                          className={`p-3 rounded-2xl border transition-all flex items-start justify-between gap-2.5 ${$t ? "bg-[color:var(--b-xf8fafc)] border-[color:var(--o-xe2e8f0)] opacity-60" : "bg-[color:var(--b-xfdf4ff)]/60 border-[color:var(--o-xf5d0fe)] shadow-2xs"}`}
                          key={Ue.id}
                        >
                          <div
                            onClick={() => toggleGoogleTask(Ue.id, Ue.status)}
                            className="flex items-start gap-2.5 cursor-pointer flex-1"
                          >
                            <div
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 flex-shrink-0 ${$t ? "bg-[color:var(--b-xec4899)] border-[color:var(--o-xec4899)] text-white" : "border-[color:var(--o-xf472b6)] bg-[color:var(--b-white)]"}`}
                            >
                              {$t && <span className="material-symbols-outlined text-xs font-black">check</span>}
                            </div>
                            <div>
                              <span
                                className={`text-xs font-bold block ${$t ? "line-through text-[color:var(--t-x94a3b8)]" : "text-[color:var(--t-x1e293b)]"}`}
                              >
                                {Ue.title}
                              </span>
                              {Ue.notes && (
                                <span className="text-[10px] font-semibold text-[color:var(--t-x64748b)] block mt-0.5">{Ue.notes}</span>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => deleteGoogleTask(Ue.id)}
                            className="text-[color:var(--t-xcbd5e1)] hover:text-[color:var(--t-xef4444)] text-xs p-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">close</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-4 text-center rounded-2xl bg-[color:var(--b-white)]/50 backdrop-blur-sm border border-dashed border-[color:var(--o-slate-200)] space-y-2">
                  <div className="w-8 h-8 rounded-full bg-[color:var(--b-pink-50)] text-[color:var(--t-xec4899)] mx-auto flex items-center justify-center shadow-2xs">
                    <span className="material-symbols-outlined text-base">event_note</span>
                  </div>
                  <p className="text-xs font-semibold text-[color:var(--t-slate-500)]">
                    {"No tienes notas registradas para el "}
                    {Pe}
                    {" de "}
                    {Rp[cr]}
                    {" 🌸"}
                  </p>
                  {!V && (
                    <button
                      onClick={() => he(true)}
                      className="px-4 py-2 rounded-full bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] text-white text-xs font-black shadow-md shadow-sky-400/25 hover:scale-103 transition-all inline-flex items-center gap-1.5 cursor-pointer border border-[color:var(--o-white)]/60"
                    >
                      <span>+ Agregar recordatorio este día</span>
                    </button>
                  )}
                </div>
              )}
              {V && (
                <form onSubmit={at} className="pt-2 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder={`Recordatorio para el ${Pe} de ${Rp[cr]}...`}
                      value={xt}
                      onChange={(Ue) => kt(Ue.target.value)}
                      className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl liquid-glass-input"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white text-xs font-black flex-shrink-0 shadow-xs cursor-pointer"
                    >
                      Guardar
                    </button>
                  </div>
                </form>
              )}
              {Vr.length > 0 && (
                <div className="pt-2 border-t border-[color:var(--o-slate-200)]/60 space-y-1.5">
                  <span className="text-[10px] font-black text-[color:var(--t-slate-400)] uppercase tracking-wider block">
                    Clases de este día de la semana:
                  </span>
                  <div className="space-y-1.5">
                    {Vr.map((Ue) => (
                      <div
                        style={tr(Ue)}
                        className="p-2 rounded-xl border border-[color:var(--o-white)]/80 text-xs font-extrabold flex items-center justify-between backdrop-blur-sm"
                        key={Ue.id}
                      >
                        <span className="truncate">{Ue.title}</span>
                        <span className="text-[10px] opacity-90 flex-shrink-0">
                          {Ue.startTime}
                          {" - "}
                          {Ue.endTime}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          <motion.div
            layout
            transition={{ duration: 0.3 }}
            className="liquid-glass p-5 sm:p-6 flex flex-col items-center text-center relative group/sem"
          >
            <div className="flex items-center justify-between w-full mb-2.5">
              <h3 className="font-display text-base sm:text-lg font-bold text-[color:var(--t-slate-700)] tracking-tight text-left">
                {"Progreso del "}
                {En}
              </h3>
              <button
                type="button"
                onClick={Jo}
                className="px-3 py-1 rounded-full glass-pill-btn text-[color:var(--t-xec4899)] hover:scale-105 cursor-pointer flex items-center gap-1 text-[11px] font-black shadow-2xs"
                title="Editar fechas de inicio y fin del semestre"
              >
                <span className="material-symbols-outlined text-xs">edit_calendar</span>
                <span>Editar</span>
              </button>
            </div>
            <div
              onClick={Jo}
              className="flex items-center justify-center gap-3 w-full mb-3 cursor-pointer group hover:opacity-90 transition-opacity"
              title="Haz clic para modificar las fechas del semestre"
            >
              <div className="text-center">
                <span className="text-[9px] font-semibold text-[color:var(--t-x94a3b8)] block">Inicio</span>
                <span className="px-2.5 py-0.5 bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] group-hover:bg-[color:var(--b-xfce7f3)] rounded-full text-[11px] font-bold border border-[color:var(--o-xfbcfe8)] inline-block mt-0.5 transition-colors">
                  {Qs(Ui)}
                </span>
              </div>
              <div className="w-5 h-[1.5px] bg-[color:var(--b-xe2e8f0)] mt-3" />
              <div className="text-center">
                <span className="text-[9px] font-semibold text-[color:var(--t-x94a3b8)] block">Fin</span>
                <span className="px-2.5 py-0.5 bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] group-hover:bg-[color:var(--b-xfce7f3)] rounded-full text-[11px] font-bold border border-[color:var(--o-xfbcfe8)] inline-block mt-0.5 transition-colors">
                  {Qs(lr)}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-around w-full mt-1">
              <div className="text-center">
                <span className="text-2xl sm:text-3xl font-black text-[color:var(--t-x701a75)]">{Ga.remainingDays}</span>
                <p className="text-[11px] font-semibold text-[color:var(--t-x94a3b8)]">{Ga.statusText || "D\xEDas restantes"}</p>
              </div>
              <div className="relative w-20 h-20 sm:w-22 sm:h-22 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="var(--ring-track)" strokeWidth="8" />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#a21caf"
                    strokeWidth="8"
                    strokeDasharray="238.7"
                    strokeDashoffset={238.7 - (238.7 * Ga.percent) / 100}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-xs font-black text-[color:var(--t-x701a75)]">{Ga.percent}%</span>
                  <span className="text-[8px] font-bold text-[color:var(--t-x94a3b8)]">Completado</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
      <div className="bg-[color:var(--b-white)]/95 backdrop-blur-sm rounded-[32px] p-6 sm:p-8 border border-[color:var(--o-xf3e8ff)] shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[color:var(--o-xf5d0fe)]/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">flag</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-2xl font-black text-[color:var(--t-x701a75)] tracking-tight">Esta Semana</h3>
                <span className="px-3 py-0.5 bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] text-xs font-bold rounded-full border border-[color:var(--o-xfbcfe8)]">
                  {googleTasks.filter((Ue) => Ue.status === "needsAction").length}
                  {" pendientes"}
                </span>
              </div>
              <p className="text-xs text-[color:var(--t-x701a75)]/80 font-medium mt-0.5">
                Metas académicas, repaso de flashcards y recordatorios clínicos para la Dra. Sophia.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => H(true)}
              className="bg-[color:var(--b-xec4899)] hover:bg-[color:var(--b-xdb2777)] text-white px-5 py-2.5 rounded-full text-xs font-bold shadow-md shadow-[#ec4899]/30 hover:scale-105 transition-all flex items-center gap-1.5"
            >
              <span className="text-base font-bold">+</span>
              <span>Agregar Nota / Tarea</span>
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {googleTasks.length === 0 ? (
            <div className="col-span-full p-8 text-center text-xs font-semibold text-[color:var(--t-x94a3b8)] bg-[color:var(--b-xfdf4ff)]/40 rounded-2xl border border-dashed border-[color:var(--o-xf5d0fe)]">
              No hay notas pendientes para esta semana. ¡Excelente progreso académico, Dra. Sophia! 🌸✨
            </div>
          ) : (
            googleTasks.map((Ue) => {
              const $t = Ue.status === "completed";
              return (
                <div
                  className={`p-4 rounded-2xl border-2 transition-all flex items-start justify-between gap-3 group ${$t ? "bg-[color:var(--b-xf8fafc)] border-[color:var(--o-xe2e8f0)] opacity-60" : "bg-[color:var(--b-white)] border-[color:var(--o-xfbcfe8)] hover:border-[color:var(--o-xf472b6)] shadow-xs"}`}
                  key={Ue.id}
                >
                  <div
                    onClick={() => toggleGoogleTask(Ue.id, Ue.status)}
                    className="flex items-start gap-3 cursor-pointer flex-1"
                  >
                    <div
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center mt-0.5 transition-all flex-shrink-0 ${$t ? "bg-[color:var(--b-xec4899)] border-[color:var(--o-xec4899)] text-white" : "border-[color:var(--o-xf472b6)] bg-[color:var(--b-white)] hover:border-[color:var(--o-xec4899)]"}`}
                    >
                      {$t && <span className="material-symbols-outlined text-sm font-black">check</span>}
                    </div>
                    <div>
                      <span
                        className={`text-xs font-semibold block leading-snug transition-all ${$t ? "line-through text-[color:var(--t-x94a3b8)]" : "text-[color:var(--t-x181c1f)] group-hover:text-[color:var(--t-x701a75)]"}`}
                      >
                        {Ue.title}
                      </span>
                      {Ue.notes && (
                        <span className="text-[10px] font-medium text-[color:var(--t-x64748b)] block mt-0.5 line-clamp-1">{Ue.notes}</span>
                      )}
                      <span className="text-[10px] font-bold text-[color:var(--t-xdb2777)] mt-1 block">
                        {$t ? "Completado \u2728" : Ue.due ? `Fecha: ${Ue.due}` : "Prioridad Semanal \u{1F338}"}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => deleteGoogleTask(Ue.id)}
                    className="opacity-0 group-hover:opacity-100 text-[color:var(--t-xcbd5e1)] hover:text-[color:var(--t-xef4444)] text-xs transition-opacity p-1"
                  >
                    <span className="material-symbols-outlined text-base">close</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
        <div className="pt-3 border-t border-[color:var(--o-xf5d0fe)]/30 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[color:var(--t-x701a75)] text-[11px]">Sugerencias rápidas:</span>
          {[
            "Terminar Anki de Patolog\xEDa Renal",
            "Revisar Preguntas de Pr\xE1ctica Bloque 4",
            "Ficha LADME de Furosemida e Hidroclorotiazida",
            "Pr\xE1ctica de Soplos Sist\xF3licos en Pediatr\xEDa",
          ].map((Ue, $t) => (
            <button
              onClick={() => {
                (addNewGoogleTask(Ue), triggerCelebration());
              }}
              className="px-3 py-1 bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] rounded-full border border-[color:var(--o-xfbcfe8)] hover:bg-[color:var(--b-xfce7f3)] transition-colors text-[11px] font-semibold"
              key={$t}
            >
              {"+ "}
              {Ue}
            </button>
          ))}
        </div>
      </div>
      <AnimatePresence>
        {(k || N !== null) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[32px] max-w-lg w-full p-6 sm:p-7 border-4 border-[color:var(--o-xf5d0fe)] shadow-2xl space-y-5 my-8"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xf5d0fe)] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] flex items-center justify-center">
                    <span className="material-symbols-outlined text-xl">{N ? "edit" : "add_circle"}</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-[color:var(--t-x701a75)]">
                      {N ? "Editar Materia / Clase" : "Agregar Nueva Clase al Horario"}
                    </h3>
                    <p className="text-[11px] font-semibold text-[color:var(--t-x94a3b8)]">
                      {N
                        ? "Modifica los detalles, horario o color de esta materia."
                        : "Ingresa los datos para registrar un nuevo bloque horario."}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    (A(false), _(null));
                  }}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-xfdf4ff)] text-[color:var(--t-x701a75)] flex items-center justify-center hover:bg-[color:var(--b-xf5d0fe)]"
                >
                  ×
                </button>
              </div>
              <form onSubmit={At} className="space-y-4 text-xs font-semibold">
                <div>
                  <label className="block text-[color:var(--t-x701a75)] mb-1 font-bold">Nombre del Ramo / Asignatura</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Semiología Práctica, Farmacología Teoría, Fisiología..."
                    value={Fe}
                    onChange={(Ue) => Be(Ue.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[color:var(--o-xf5d0fe)] focus:outline-[color:var(--o-xdb2777)] text-xs font-bold text-[color:var(--t-x181c1f)]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[color:var(--t-x701a75)] mb-1 font-bold">Materia Base</label>
                    <select
                      value={He}
                      onChange={(Ue) => F(Ue.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border-2 border-[color:var(--o-xf5d0fe)] text-xs font-bold bg-[color:var(--b-xfdf4ff)]/30 text-[color:var(--t-x181c1f)]"
                    >
                      <option value="Semiología">Semiología</option>
                      <option value="Farmacología">Farmacología</option>
                      <option value="Biología Molecular">Biología Molecular</option>
                      <option value="Fisiología">Fisiología</option>
                      <option value="Pediatría">Pediatría</option>
                      <option value="Patología">Patología</option>
                      <option value="Otra">Otra</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[color:var(--t-x701a75)] mb-1 font-bold">Día de la Semana</label>
                    <select
                      value={se}
                      onChange={(Ue) => K(Number(Ue.target.value))}
                      className="w-full px-3 py-2.5 rounded-xl border-2 border-[color:var(--o-xf5d0fe)] text-xs font-bold bg-[color:var(--b-xfdf4ff)]/30 text-[color:var(--t-x181c1f)]"
                    >
                      {Qb.map((Ue) => (
                        <option value={Ue.id} key={Ue.id}>
                          {Ue.name}
                        </option>
                      ))}
                      <option value={7}>Domingo</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[color:var(--t-x701a75)] mb-1 font-bold">Hora Inicio (HH:MM)</label>
                    <input
                      type="time"
                      required
                      value={me}
                      onChange={(Ue) => ke(Ue.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border-2 border-[color:var(--o-xf5d0fe)] text-xs font-bold bg-[color:var(--b-xfdf4ff)]/30 text-[color:var(--t-x181c1f)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[color:var(--t-x701a75)] mb-1 font-bold">Hora Fin (HH:MM)</label>
                    <input
                      type="time"
                      required
                      value={Ge}
                      onChange={(Ue) => fe(Ue.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border-2 border-[color:var(--o-xf5d0fe)] text-xs font-bold bg-[color:var(--b-xfdf4ff)]/30 text-[color:var(--t-x181c1f)]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[color:var(--t-x701a75)] mb-1 font-bold">Ubicación / Aula</label>
                    <input
                      type="text"
                      placeholder="Ej: Aula 104, Lab Central..."
                      value={we}
                      onChange={(Ue) => Me(Ue.target.value)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-[color:var(--o-xf5d0fe)] text-xs font-bold bg-[color:var(--b-xfdf4ff)]/30 text-[color:var(--t-x181c1f)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[color:var(--t-x701a75)] mb-1 font-bold">Modalidad / Tipo</label>
                    <select
                      value={je}
                      onChange={(Ue) => Je(Ue.target.value)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-[color:var(--o-xf5d0fe)] text-xs font-bold bg-[color:var(--b-xfdf4ff)]/30 text-[color:var(--t-x181c1f)]"
                    >
                      <option value="class">Clase Magistral</option>
                      <option value="lab">Laboratorio</option>
                      <option value="hospital">Práctica Clínica / Hospital</option>
                      <option value="study">Sesión de Estudio</option>
                      <option value="exam">Examen / Evaluación</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[color:var(--t-x701a75)] mb-1.5 font-bold">Color del Bloque</label>
                  <div className="flex flex-wrap gap-2">
                    {COLOR_PALETTE.map((Ue) => (
                      <button
                        type="button"
                        onClick={() => Xe(Ue.val)}
                        style={{ backgroundColor: Ue.val }}
                        className={`w-7 h-7 rounded-full border-2 transition-all flex items-center justify-center ${ht === Ue.val ? "border-[color:var(--o-x701a75)] scale-110 shadow-md ring-2 ring-[color:var(--o-xf5d0fe)]" : "border-[color:var(--o-white)]/80 hover:scale-105"}`}
                        title={Ue.name}
                        key={Ue.val}
                      >
                        {ht === Ue.val && (
                          <span className="material-symbols-outlined text-xs text-[color:var(--t-x1e293b)] font-black">check</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[color:var(--t-x701a75)] mb-1.5 font-bold">Ícono Representativo</label>
                  <div className="grid grid-cols-4 gap-2">
                    {ICON_OPTIONS.map((Ue) => {
                      const $t = Bt === Ue.key;
                      return (
                        <button
                          type="button"
                          onClick={() => bt(Ue.key)}
                          className={`p-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${$t ? "bg-[color:var(--b-x701a75)] text-white border-[color:var(--o-x701a75)] shadow-xs" : "bg-[color:var(--b-xfdf4ff)] text-[color:var(--t-x701a75)] border-[color:var(--o-xf5d0fe)] hover:bg-[color:var(--b-xfce7f3)]"}`}
                          key={Ue.key}
                        >
                          <span className="material-symbols-outlined text-sm">{Ue.symbol}</span>
                          <span>{Ue.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[color:var(--o-xf5d0fe)]">
                  {N ? (
                    <button
                      type="button"
                      onClick={() => Kt(N.id)}
                      className="px-4 py-2 rounded-full bg-[color:var(--b-red-50)] hover:bg-[color:var(--b-red-100)] text-[color:var(--t-red-600)] font-bold text-xs flex items-center gap-1.5 transition-colors"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                      <span>Eliminar Clase</span>
                    </button>
                  ) : (
                    <div />
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        (A(false), _(null));
                      }}
                      className="px-4 py-2 rounded-full border-2 border-[color:var(--o-xf5d0fe)] text-[color:var(--t-x701a75)] hover:bg-[color:var(--b-xfdf4ff)] text-xs font-bold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[var(--b-xec4899)] to-[var(--b-xdb2777)] hover:from-[var(--b-xdb2777)] hover:to-[var(--b-xbe185d)] text-white font-extrabold text-xs shadow-md shadow-[#ec4899]/30 transition-all flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-sm">save</span>
                      <span>{N ? "Guardar Cambios" : "A\xF1adir al Horario"}</span>
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {S && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[32px] max-w-md w-full p-6 sm:p-7 border-4 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xbae6fd)] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] flex items-center justify-center">
                    <span className="material-symbols-outlined text-xl">cloud_sync</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-[color:var(--t-x0369a1)]">Sincronización Nube (Firebase) ☁️</h3>
                    <p className="text-[11px] font-semibold text-[color:var(--t-x64748b)]">
                      Conéctate al mismo código en tu celular, tablet o compu.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => I(false)}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] flex items-center justify-center"
                >
                  ×
                </button>
              </div>
              <div className="space-y-3 text-xs font-semibold text-[color:var(--t-x334155)]">
                <p>
                  {"Ingresa tu "}
                  <strong>código de sincronización personal</strong>
                  {" para compartir o respaldar tu horario y notas en la base de datos de Firebase:"}
                </p>
                <div>
                  <label className="block text-[color:var(--t-x0369a1)] font-bold mb-1">Código de Espacio Personal</label>
                  <input
                    type="text"
                    placeholder="Ej: soph-horario-2026"
                    value={ce}
                    onChange={(Ue) => Ee(Ue.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-[color:var(--o-xbae6fd)] focus:outline-[color:var(--o-x0284c7)] font-bold text-xs text-[color:var(--t-x0f172a)]"
                  />
                </div>
                {Ae && (
                  <div
                    className={`p-3 rounded-xl text-xs font-bold ${Ae.type === "success" ? "bg-[color:var(--b-xecfdf5)] text-[color:var(--t-x059669)] border border-[color:var(--o-xa7f3d0)]" : "bg-[color:var(--b-xfef2f2)] text-[color:var(--t-xdc2626)] border border-[color:var(--o-xfecaca)]"}`}
                  >
                    {Ae.text}
                  </div>
                )}
                <div className="pt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={$e || !ce.trim()}
                    onClick={Nr}
                    className="w-full py-2.5 rounded-full bg-[color:var(--b-x0284c7)] hover:bg-[color:var(--b-x0369a1)] text-white font-extrabold text-xs shadow-md shadow-[#0284c7]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-base">cloud_download</span>
                    <span>{$e ? "Consultando..." : "Descargar e Importar desde la Nube"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={$e || !ce.trim()}
                    onClick={ir}
                    className="w-full py-2.5 rounded-full bg-gradient-to-r from-[var(--b-xec4899)] to-[var(--b-xdb2777)] hover:from-[var(--b-xdb2777)] hover:to-[var(--b-xbe185d)] text-white font-extrabold text-xs shadow-md shadow-[#ec4899]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-base">cloud_upload</span>
                    <span>{$e ? "Guardando..." : "Subir y Guardar Horario Actual en la Nube"}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {R && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[28px] max-w-md w-full p-6 border-2 border-[color:var(--o-xfbcfe8)] shadow-xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xfce7f3)] pb-3">
                <h3 className="text-base font-bold text-[color:var(--t-xdb2777)]">Nueva Nota para Esta Semana 📝</h3>
                <button
                  onClick={() => H(false)}
                  className="w-7 h-7 rounded-full bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] flex items-center justify-center"
                >
                  ×
                </button>
              </div>
              <form onSubmit={Ot} className="space-y-4">
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Ej: Repasar preguntas de práctica (Bloque 4)..."
                  value={et}
                  onChange={(Ue) => It(Ue.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-[color:var(--o-xfbcfe8)] text-xs font-semibold focus:outline-[color:var(--o-xdb2777)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => H(false)}
                    className="px-4 py-2 rounded-full text-xs font-bold text-[color:var(--t-x64748b)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-[color:var(--b-xec4899)] hover:bg-[color:var(--b-xdb2777)] text-white text-xs font-bold shadow-xs"
                  >
                    Guardar Nota
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {L && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[28px] max-w-2xl w-full p-6 sm:p-7 border-2 border-[color:var(--o-xf3e8ff)] shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xf3e8ff)] pb-3">
                <h3 className="text-lg font-bold text-[color:var(--t-x701a75)] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[color:var(--t-x9333ea)]">event_note</span>
                  <span>
                    {"Detalle de Actividades: "}
                    {Pe}
                    {" de "}
                    {Rp[cr]} {Hn}
                    {" 🇨🇴"}
                  </span>
                </h3>
                <button
                  onClick={() => U(false)}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-xfdf4ff)] text-[color:var(--t-x701a75)] flex items-center justify-center"
                >
                  ×
                </button>
              </div>
              <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto pr-1">
                {Vr.length === 0 ? (
                  <div className="p-6 text-center text-xs font-semibold text-[color:var(--t-x94a3b8)] bg-[color:var(--b-xfaf5ff)] rounded-2xl border border-dashed border-[color:var(--o-xf5d0fe)]">
                    No hay clases programadas para este día de la semana. ¡Día de estudio personal y descanso! 🌸✨
                  </div>
                ) : (
                  Vr.map((Ue) => (
                    <div
                      style={tr(Ue)}
                      className="p-4 rounded-2xl border flex items-center justify-between shadow-2xs"
                      key={Ue.id}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          {Ue.icon && <span className="material-symbols-outlined text-sm">{ue(Ue.icon)}</span>}
                          <h4 className="font-extrabold text-xs">{Ue.title}</h4>
                        </div>
                        <p className="text-[11px] font-semibold opacity-90 mt-1">
                          {"⏰ "}
                          {Ue.startTime}
                          {" - "}
                          {Ue.endTime}
                          {" • 📍 "}
                          {Ue.location}
                        </p>
                      </div>
                      <span className="px-3 py-1 bg-[color:var(--b-white)]/70 backdrop-blur-xs text-xs font-black rounded-full border border-black/5">
                        {Ue.type === "hospital" ? "Hospitalario" : Ue.type === "lab" ? "Laboratorio" : "C\xE1tedra"}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="flex justify-end pt-2">
                <button
                  onClick={() => U(false)}
                  className="px-5 py-2 rounded-full bg-[color:var(--b-x9333ea)] text-white text-xs font-bold shadow-xs hover:bg-[color:var(--b-x7e22ce)]"
                >
                  Cerrar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {O && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 10 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="bg-[color:var(--b-white)]/95 backdrop-blur-md rounded-[32px] max-w-md w-full p-6 sm:p-7 border-2 border-[color:var(--o-xfbcfe8)] shadow-2xl space-y-5 text-[color:var(--t-x1e293b)]"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xfce7f3)] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] flex items-center justify-center border border-[color:var(--o-xfbcfe8)]">
                    <span className="material-symbols-outlined text-lg">calendar_month</span>
                  </div>
                  <div>
                    <h3 className="text-base font-black text-[color:var(--t-x701a75)] capitalize">{dt}</h3>
                    <p className="text-[10px] font-bold text-[color:var(--t-xdb2777)]">
                      {ct.length + Ct.length} {ct.length + Ct.length === 1 ? "nota o recordatorio" : "notas o recordatorios"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => W(false)}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] hover:bg-[color:var(--b-xfce7f3)] flex items-center justify-center font-bold text-lg transition-colors cursor-pointer"
                >
                  ×
                </button>
              </div>
              {ct.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-extrabold text-[color:var(--t-x701a75)] block">Notas guardadas:</span>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {ct.map((Ue) => (
                      <div
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 transition-all ${Ue.isCompleted ? "bg-[color:var(--b-xf8fafc)] border-[color:var(--o-slate-200)] opacity-60" : "bg-[color:var(--b-xfff7ed)]/70 border-[color:var(--o-xfed7aa)] shadow-2xs"}`}
                        key={Ue.id}
                      >
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          {Ue.time && (
                            <span className="px-2.5 py-1 rounded-full bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] text-[10.5px] font-black border border-[color:var(--o-xfbcfe8)] flex-shrink-0">
                              {Ue.time}
                            </span>
                          )}
                          <span
                            className={`text-xs font-bold truncate ${Ue.isCompleted ? "line-through text-[color:var(--t-slate-400)]" : "text-[color:var(--t-x1e293b)]"}`}
                          >
                            {Ue.text}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleCalendarNote(rt, Ue.id)}
                            className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors cursor-pointer ${Ue.isCompleted ? "bg-[color:var(--b-xa855f7)] text-white" : "bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0284c7)] hover:bg-[color:var(--b-xbae6fd)]"}`}
                            title="Marcar completada"
                          >
                            <span className="material-symbols-outlined text-[13px] font-black">check</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCalendarNote(rt, Ue.id)}
                            className="w-6 h-6 rounded-full bg-[color:var(--b-xfce7f3)] text-[color:var(--t-xdb2777)] hover:bg-[color:var(--b-xfbcfe8)] flex items-center justify-center transition-colors cursor-pointer"
                            title="Eliminar nota"
                          >
                            <span className="material-symbols-outlined text-[13px] font-black">close</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <form onSubmit={Cn} className="space-y-3.5">
                <div>
                  <textarea
                    rows={2}
                    required
                    placeholder="Escribe una nota o recordatorio..."
                    value={j}
                    onChange={(Ue) => X(Ue.target.value)}
                    className="w-full px-4 py-3 rounded-2xl border-2 border-[color:var(--o-xfbcfe8)] focus:border-[color:var(--o-xdb2777)] focus:outline-none text-xs font-semibold placeholder:text-[color:var(--t-slate-400)] resize-none text-[color:var(--t-x1e293b)]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 border-[color:var(--o-xfbcfe8)] bg-[color:var(--b-xfdf4ff)]/40 text-xs font-bold text-[color:var(--t-x701a75)]">
                    <span className="material-symbols-outlined text-sm text-[color:var(--t-xdb2777)]">schedule</span>
                    <input
                      type="time"
                      value={te}
                      onChange={(Ue) => ne(Ue.target.value)}
                      className="bg-transparent text-xs font-bold focus:outline-none w-full text-[color:var(--t-x701a75)]"
                    />
                  </div>
                  <select
                    value={q}
                    onChange={(Ue) => P(Ue.target.value)}
                    className="px-3 py-2 rounded-xl border-2 border-[color:var(--o-xfbcfe8)] bg-[color:var(--b-xfdf4ff)]/40 text-xs font-bold text-[color:var(--t-x701a75)] focus:outline-none"
                  >
                    <option value="none">No se repite</option>
                    <option value="daily">Diario</option>
                    <option value="weekly">Semanal</option>
                    <option value="monthly">Mensual</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-[color:var(--t-x701a75)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Z}
                    onChange={(Ue) => $(Ue.target.checked)}
                    className="rounded text-[color:var(--t-xdb2777)] focus:ring-[color:var(--o-xfbcfe8)] accent-[color:var(--t-xdb2777)] w-4 h-4 cursor-pointer"
                  />
                  <span>Recordarme en esta pestaña</span>
                </label>
                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[var(--b-xd946ef)] to-[var(--b-xec4899)] hover:from-[var(--b-xc026d3)] hover:to-[var(--b-xdb2777)] text-white font-black text-xs shadow-md shadow-[#ec4899]/30 hover:scale-[1.01] active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="text-sm font-bold">+</span>
                  <span>Agregar nota</span>
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {Lr && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-[color:var(--b-white)] rounded-[32px] p-6 sm:p-7 max-w-md w-full border-2 border-[color:var(--o-xfbcfe8)] shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[color:var(--o-xfce7f3)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[var(--b-xffd0ea)] to-[var(--b-xfbcfe8)] text-[color:var(--t-xdb2777)] flex items-center justify-center shadow-xs">
                    <span className="material-symbols-outlined text-xl">calendar_month</span>
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-[color:var(--t-x701a75)]">Configurar Semestre 🌸</h3>
                    <p className="text-[11px] font-semibold text-[color:var(--t-x94a3b8)]">Elige el período, inicio y fin de tus clases</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => bi(false)}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] hover:bg-[color:var(--b-xfce7f3)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              </div>
              <form onSubmit={wc} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-[color:var(--t-x701a75)] flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-[color:var(--t-xdb2777)]">label</span>
                    <span>Nombre del Semestre / Período:</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="ej: Semestre 2026-2"
                    value={_a}
                    onChange={(Ue) => Yn(Ue.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl border-2 border-[color:var(--o-xfbcfe8)] focus:border-[color:var(--o-xdb2777)] focus:outline-none text-xs font-bold text-[color:var(--t-x181c1f)] bg-[color:var(--b-xfdf4ff)]/30"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-[color:var(--t-x701a75)] flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm text-[color:var(--t-x0284c7)]">event</span>
                      <span>Fecha de Inicio:</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={Ri}
                      onChange={(Ue) => Ei(Ue.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl border-2 border-[color:var(--o-xbae6fd)] focus:border-[color:var(--o-x0284c7)] focus:outline-none text-xs font-bold text-[color:var(--t-x0369a1)] bg-[color:var(--b-xf0f9ff)]/40 cursor-pointer"
                    />
                    <span className="text-[10px] font-bold text-[color:var(--t-x0369a1)] block px-1">{Qs(Ri)}</span>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-[color:var(--t-x701a75)] flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm text-[color:var(--t-xdb2777)]">event_available</span>
                      <span>Fecha de Fin:</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={ds}
                      onChange={(Ue) => zi(Ue.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl border-2 border-[color:var(--o-xfbcfe8)] focus:border-[color:var(--o-xdb2777)] focus:outline-none text-xs font-bold text-[color:var(--t-xdb2777)] bg-[color:var(--b-xfdf2f8)]/40 cursor-pointer"
                    />
                    <span className="text-[10px] font-bold text-[color:var(--t-xdb2777)] block px-1">{Qs(ds)}</span>
                  </div>
                </div>
                <div className="p-3 bg-[color:var(--b-xfdf2f8)] rounded-2xl border border-[color:var(--o-xfbcfe8)] text-[11px] font-semibold text-[color:var(--t-x701a75)] flex items-center gap-2">
                  <span className="text-base">💡</span>
                  <span>El progreso, porcentaje y los días restantes se recalcularán automáticamente en tiempo real.</span>
                </div>
                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => bi(false)}
                    className="flex-1 py-2.5 rounded-2xl bg-[color:var(--b-xf1f5f9)] hover:bg-[color:var(--b-xe2e8f0)] text-[color:var(--t-x64748b)] font-black text-xs transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-[var(--b-xec4899)] to-[var(--b-xdb2777)] hover:from-[var(--b-xdb2777)] hover:to-[var(--b-xbe185d)] text-white font-black text-xs shadow-md shadow-[#ec4899]/30 hover:scale-[1.02] active:scale-98 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">save</span>
                    <span>Guardar Fechas</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
