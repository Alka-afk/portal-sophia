// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */

export const SPACE_FIREBASE_CONFIG = {
  apiKey: "AIzaSyArspGM7-LaHsXi1QtWDMw2UksANsLm_g4",
  authDomain: "horario-dc8c8.firebaseapp.com",
  projectId: "horario-dc8c8",
  storageBucket: "horario-dc8c8.firebasestorage.app",
  messagingSenderId: "258228596299",
  appId: "1:258228596299:web:0a39d4eef1dcec26a1a7ce",
};

export const COLOR_PALETTE = [
  { name: "Azul Cielo", val: "#7ec8e3", border: "#38bdf8", text: "#0369a1" },
  { name: "Rosa Pastel", val: "#ffb8d9", border: "#f472b6", text: "#be185d" },
  { name: "Lavanda", val: "#c9b8e8", border: "#c084fc", text: "#6b21a8" },
  { name: "Menta", val: "#b7e8d3", border: "#86efac", text: "#15803d" },
  { name: "Amarillo C\xE1lido", val: "#ffe7a3", border: "#fde047", text: "#854d0e" },
  { name: "Coral", val: "#ff9e8a", border: "#fb923c", text: "#9a3412" },
  { name: "Teal", val: "#7fd6c0", border: "#2dd4bf", text: "#0f766e" },
  { name: "Rosa Intenso", val: "#f4a6c6", border: "#fb7185", text: "#9f1239" },
  { name: "Berd\xEDn / Periwinkle", val: "#a8b4f0", border: "#818cf8", text: "#3730a3" },
  { name: "Melocot\xF3n", val: "#ffcba4", border: "#fdba74", text: "#c2410c" },
];

export const ICON_OPTIONS = [
  { key: "none", label: "Sin \xEDcono", symbol: "schedule" },
  { key: "stetho", label: "Estetoscopio", symbol: "stethoscope" },
  { key: "pill", label: "P\xEDldora / Farmacolog\xEDa", symbol: "medication" },
  { key: "dna", label: "ADN / Molecular", symbol: "biotech" },
  { key: "heart", label: "Cardiolog\xEDa / Coraz\xF3n", symbol: "favorite" },
  { key: "microscope", label: "Microscopio / Lab", symbol: "science" },
  { key: "syringe", label: "Jeringa / Vacuna", symbol: "vaccines" },
  { key: "brain", label: "Neurolog\xEDa / Cerebro", symbol: "psychology" },
  { key: "book", label: "Libro / Teor\xEDa", symbol: "menu_book" },
];

export const SOPHIA_DEFAULT_SCHEDULE = [
  {
    id: "soph-1",
    title: "Semiolog\xEDa Pr\xE1ctica",
    subject: "Semiolog\xEDa",
    dayOfWeek: 1,
    startTime: "06:00",
    endTime: "08:00",
    color: "#7ec8e3",
    icon: "stetho",
    location: "Hospital Infantil Sala 2B",
    type: "hospital",
  },
  {
    id: "soph-2",
    title: "Semiolog\xEDa Pr\xE1ctica",
    subject: "Semiolog\xEDa",
    dayOfWeek: 3,
    startTime: "06:00",
    endTime: "08:00",
    color: "#7ec8e3",
    icon: "stetho",
    location: "Hospital Infantil Sala 2B",
    type: "hospital",
  },
  {
    id: "soph-3",
    title: "Semiolog\xEDa Pr\xE1ctica",
    subject: "Semiolog\xEDa",
    dayOfWeek: 4,
    startTime: "06:00",
    endTime: "08:00",
    color: "#7ec8e3",
    icon: "stetho",
    location: "Hospital Infantil Sala 2B",
    type: "hospital",
  },
  {
    id: "soph-4",
    title: "Semiolog\xEDa Pr\xE1ctica",
    subject: "Semiolog\xEDa",
    dayOfWeek: 5,
    startTime: "06:00",
    endTime: "08:00",
    color: "#7ec8e3",
    icon: "stetho",
    location: "Hospital Infantil Sala 2B",
    type: "hospital",
  },
  {
    id: "soph-5",
    title: "Farmacolog\xEDa Teor\xEDa",
    subject: "Farmacolog\xEDa",
    dayOfWeek: 1,
    startTime: "09:00",
    endTime: "11:00",
    color: "#ffb8d9",
    icon: "pill",
    location: "Aula Magna 3",
    type: "class",
  },
  {
    id: "soph-6",
    title: "Farmacolog\xEDa Teor\xEDa",
    subject: "Farmacolog\xEDa",
    dayOfWeek: 3,
    startTime: "09:00",
    endTime: "11:00",
    color: "#ffb8d9",
    icon: "pill",
    location: "Aula Magna 3",
    type: "class",
  },
  {
    id: "soph-7",
    title: "Biolog\xEDa Molecular",
    subject: "Biolog\xEDa Molecular",
    dayOfWeek: 1,
    startTime: "11:00",
    endTime: "13:00",
    color: "#c9b8e8",
    icon: "dna",
    location: "Aula 201",
    type: "class",
  },
  {
    id: "soph-8",
    title: "Biolog\xEDa Molecular Laboratorio",
    subject: "Biolog\xEDa Molecular",
    dayOfWeek: 2,
    startTime: "07:00",
    endTime: "09:00",
    color: "#c9b8e8",
    icon: "microscope",
    location: "Laboratorio Biom\xE9dico 4",
    type: "lab",
  },
  {
    id: "soph-9",
    title: "Biolog\xEDa Molecular",
    subject: "Biolog\xEDa Molecular",
    dayOfWeek: 5,
    startTime: "10:00",
    endTime: "12:00",
    color: "#c9b8e8",
    icon: "dna",
    location: "Aula 201",
    type: "class",
  },
  {
    id: "soph-10",
    title: "Fisiolog\xEDa Teor\xEDa",
    subject: "Fisiolog\xEDa",
    dayOfWeek: 1,
    startTime: "14:00",
    endTime: "18:00",
    color: "#b7e8d3",
    icon: "heart",
    location: "Aula 104",
    type: "class",
  },
  {
    id: "soph-11",
    title: "Fisiolog\xEDa Teor\xEDa 2",
    subject: "Fisiolog\xEDa",
    dayOfWeek: 2,
    startTime: "13:00",
    endTime: "18:00",
    color: "#b7e8d3",
    icon: "heart",
    location: "Aula 104",
    type: "class",
  },
  {
    id: "soph-12",
    title: "Fisiolog\xEDa Teor\xEDa",
    subject: "Fisiolog\xEDa",
    dayOfWeek: 3,
    startTime: "14:00",
    endTime: "18:00",
    color: "#b7e8d3",
    icon: "heart",
    location: "Aula 104",
    type: "class",
  },
  {
    id: "soph-13",
    title: "Fisiolog\xEDa Pr\xE1ctica",
    subject: "Fisiolog\xEDa",
    dayOfWeek: 4,
    startTime: "14:00",
    endTime: "16:00",
    color: "#ffe7a3",
    icon: "heart",
    location: "Laboratorio Fisiolog\xEDa 2",
    type: "lab",
  },
  {
    id: "soph-14",
    title: "Fisiolog\xEDa Teor\xEDa",
    subject: "Fisiolog\xEDa",
    dayOfWeek: 5,
    startTime: "14:00",
    endTime: "18:00",
    color: "#b7e8d3",
    icon: "heart",
    location: "Aula 104",
    type: "class",
  },
];

export const SWEET_GREETING_TOASTS = [
  "\xA1Te amo! \u{1F338}",
  "\xA1Buen d\xEDa, Dra. Sophia! \u{1FA7A}\u2728",
  "\xA1Mucho \xE9xito en la unii! \u{1F496}",
  "\xA1Te adorooo! \u{1F43E}",
  "\xA1Cu\xEDdate muchoo hoy! \u{1F338}\u{1F4AB}",
  "\xA1Orgulloso de ti y tu dedicaci\xF3n m\xE9dica! \u{1F31F}",
];

export async function fetchFromFirestoreSpace(t14) {
  var e, n, r, i;
  try {
    const a = `https://firestore.googleapis.com/v1/projects/${SPACE_FIREBASE_CONFIG.projectId}/databases/(default)/documents/spaces/${encodeURIComponent(t14.trim())}?key=${SPACE_FIREBASE_CONFIG.apiKey}`,
      s = await fetch(a);
    if (!s.ok) return (console.warn("Firestore space not found or status:", s.status), null);
    const l = (await s.json()).fields || {};
    let c = [],
      h = {};
    if ((e = l["schedule-v1"]) != null && e.stringValue)
      try {
        c = JSON.parse(l["schedule-v1"].stringValue);
      } catch (b) {
        console.warn("Error parsing schedule-v1:", b);
      }
    if ((n = l["notes-v1"]) != null && n.stringValue)
      try {
        h = JSON.parse(l["notes-v1"].stringValue);
      } catch (b) {
        console.warn("Error parsing notes-v1:", b);
      }
    let d = [];
    if ((r = l["sessions-v1"]) != null && r.stringValue)
      try {
        d = JSON.parse(l["sessions-v1"].stringValue);
      } catch (b) {
        console.warn("Error parsing sessions-v1:", b);
      }
    let p = [];
    if ((i = l["medical-notes-v1"]) != null && i.stringValue)
      try {
        p = JSON.parse(l["medical-notes-v1"].stringValue);
      } catch (b) {
        console.warn("Error parsing medical-notes-v1:", b);
      }
    const g = c.map((b, C) => {
        const B = b.subject || b.title || "Clase M\xE9dica",
          w = B.toLowerCase().includes("lab") || B.toLowerCase().includes("pr\xE1ctica"),
          T = B.toLowerCase().includes("semiolog\xEDa") || B.toLowerCase().includes("hospital");
        return {
          id: b.id || `space-sch-${C}-${Date.now()}`,
          title: B,
          subject: b.subject || B,
          startTime: b.start || "08:00",
          endTime: b.end || "10:00",
          dayOfWeek: Number(b.day || 1),
          location: b.location || (T ? "Hospital Infantil" : w ? "Laboratorio" : "Aula Universitaria"),
          type: T ? "hospital" : w ? "lab" : "class",
          color: b.color || "#7ec8e3",
          icon: b.icon || "none",
        };
      }),
      y = [];
    return (
      Object.entries(h).forEach(([b, C]) => {
        Array.isArray(C) &&
          C.forEach((B) => {
            y.push({
              id: B.id || `task-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
              title: B.text || "Nota de Calendario",
              notes: `Fecha: ${b}${B.time ? ` \u2022 Hora: ${B.time}` : ""}${B.repeat ? ` \u2022 Repite: ${B.repeat}` : ""}`,
              status: B.isCompleted ? "completed" : "needsAction",
              due: b,
              updated: /* @__PURE__ */ new Date().toISOString(),
            });
          });
      }),
      // restoredAt: fecha de la última restauración desde un respaldo (los dispositivos la respetan)
      { schedule: g, notesMap: h, tasks: y, studySessions: d, medicalNotes: p, restoredAt: (l["restauradoEn"] && l["restauradoEn"].stringValue) || "" }
    );
  } catch (a) {
    return (console.error("Error in fetchFromFirestoreSpace:", a), null);
  }
}

export async function saveToFirestoreSpace(t14, e, n, r, i) {
  var a;
  try {
    const s = e.map((p) => ({
      id: p.id,
      subject: p.title,
      day: p.dayOfWeek,
      start: p.startTime,
      end: p.endTime,
      color: p.color || "#7ec8e3",
      icon: p.icon || "none",
    }));
    let o = "updateMask.fieldPaths=%60schedule-v1%60&updateMask.fieldPaths=%60notes-v1%60";
    const l = { "schedule-v1": { stringValue: JSON.stringify(s) }, "notes-v1": { stringValue: JSON.stringify(n) } };
    if (r && Array.isArray(r)) {
      o += "&updateMask.fieldPaths=%60sessions-v1%60";
      const p = r.map((g) => ({
        ...g,
        messages: (g.messages || []).map((y) => {
          const { imageBase64, ...C } = y;
          return C;
        }),
      }));
      l["sessions-v1"] = { stringValue: JSON.stringify(p) };
    }
    if (i && Array.isArray(i)) {
      o += "&updateMask.fieldPaths=%60medical-notes-v1%60";
      const p = i.map((g) => {
        const y = Array.isArray(g.images)
          ? g.images
              .slice(0, 3)
              .map((b) =>
                typeof b == "string" && b.length > 8e4
                  ? b.startsWith("data:application/pdf") || b.includes(";base64,JVBERi0")
                    ? "data:application/pdf;placeholder=true;base64,"
                    : ""
                  : b,
              )
              .filter(Boolean)
          : void 0;
        return { ...g, images: y };
      });
      l["medical-notes-v1"] = { stringValue: JSON.stringify(p) };
    }
    const c = `https://firestore.googleapis.com/v1/projects/${SPACE_FIREBASE_CONFIG.projectId}/databases/(default)/documents/spaces/${encodeURIComponent(t14.trim())}?key=${SPACE_FIREBASE_CONFIG.apiKey}&${o}`,
      d = await fetch(c, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: l }),
      });
    if (!d.ok) {
      const p = await d.json().catch(() => null);
      console.warn("Firestore save warning:", ((a = p == null ? void 0 : p.error) == null ? void 0 : a.message) || d.statusText);
    }
    return d.ok;
  } catch (s) {
    return (console.error("Error in saveToFirestoreSpace:", s), false);
  }
}

export function parseUploadedHorarioFile(t14) {
  let e = [],
    n = {};
  try {
    const a = JSON.parse(t14);
    Array.isArray(a)
      ? (e = a)
      : (a.schedule || a["schedule-v1"]) &&
        ((e = a.schedule || JSON.parse(a["schedule-v1"])),
        (a.notes || a["notes-v1"]) && (n = typeof a.notes == "object" ? a.notes : JSON.parse(a["notes-v1"])));
  } catch {
    const a = t14.match(/schedule\s*=\s*(\[[^;]+\]);/);
    if (a && a[1])
      try {
        const l = a[1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"');
        e = JSON.parse(l);
      } catch {}
    const s = t14.match(/seedScheduleIfEmpty\(\)\s*\{[\s\S]*?schedule\s*=\s*(\[[^;]+\]);/);
    if ((!e || e.length === 0) && s && s[1])
      try {
        const l = s[1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"');
        e = JSON.parse(l);
      } catch {}
    const o = t14.match(/notesData\s*=\s*(\{[^;]+\});/);
    if (o && o[1])
      try {
        n = JSON.parse(o[1]);
      } catch {}
  }
  if (!e || e.length === 0) return { schedule: SOPHIA_DEFAULT_SCHEDULE, notesMap: {}, tasks: [] };
  const r = e.map((a, s) => {
      const o = a.subject || a.title || "Clase M\xE9dica",
        l = o.toLowerCase().includes("lab") || o.toLowerCase().includes("pr\xE1ctica"),
        c = o.toLowerCase().includes("semiolog\xEDa") || o.toLowerCase().includes("hospital");
      return {
        id: a.id || `up-sch-${s}-${Date.now()}`,
        title: o,
        subject: a.subject || o,
        startTime: a.start || a.startTime || "08:00",
        endTime: a.end || a.endTime || "10:00",
        dayOfWeek: Number(a.day || a.dayOfWeek || 1),
        location: a.location || (c ? "Hospital Infantil" : l ? "Laboratorio" : "Facultad de Medicina"),
        type: c ? "hospital" : l ? "lab" : "class",
        color: a.color || "#7ec8e3",
        icon: a.icon || "none",
      };
    }),
    i = [];
  return (
    Object.entries(n).forEach(([a, s]) => {
      Array.isArray(s) &&
        s.forEach((o) => {
          i.push({
            id: o.id || `task-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            title: o.text || "Nota de Calendario",
            notes: `Fecha: ${a}${o.time ? ` \u2022 Hora: ${o.time}` : ""}`,
            status: o.isCompleted ? "completed" : "needsAction",
            due: a,
            updated: /* @__PURE__ */ new Date().toISOString(),
          });
        });
    }),
    { schedule: r, notesMap: n, tasks: i }
  );
}

/**
 * Exporta el horario como calendario .ics (RFC 5545).
 * Las horas se guardan "flotantes" (sin zona): cada calendario las muestra en TU hora local,
 * así no se corren si viajas ni dependen de una zona horaria fija (antes estaba fija en UTC-5).
 */
export function generateScheduleICS(schedule) {
  const pad = (n) => String(n).padStart(2, "0");
  const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  const esc = (v) =>
    String(v ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/([,;])/g, "\\$1");
  // Los renglones de más de 75 caracteres se "doblan" como exige el estándar
  const fold = (line) => {
    const out = [];
    let rest = line;
    while (rest.length > 74) {
      out.push(rest.slice(0, 74));
      rest = " " + rest.slice(74);
    }
    out.push(rest);
    return out.join("\r\n");
  };
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Portal Medico Sophia Ruiz//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Horario Sophia"];

  (schedule || []).forEach((c) => {
    const [sh, sm] = (c.startTime || "08:00").split(":").map(Number);
    const [eh, em] = (c.endTime || "10:00").split(":").map(Number);
    const targetDay = c.dayOfWeek === 7 ? 0 : Number(c.dayOfWeek) || 1; // 0 = domingo
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + ((targetDay - date.getDay() + 7) % 7)); // próxima vez que toca esa clase
    const ymd = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:class-${c.id}@sophiamedportal`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${ymd}T${pad(sh || 0)}${pad(sm || 0)}00`,
      `DTEND:${ymd}T${pad(eh || 0)}${pad(em || 0)}00`,
      `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[targetDay]}`,
      `SUMMARY:${esc(c.title)}`,
      `LOCATION:${esc(c.location || "Facultad de Medicina")}`,
      `DESCRIPTION:${esc(`Materia: ${c.subject || c.title} - Portal de Medicina Sophia Ruiz`)}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT15M",
      "ACTION:DISPLAY",
      "DESCRIPTION:Recordatorio de clase",
      "END:VALARM",
      "END:VEVENT"
    );
  });
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadICSFile(t14, e = "horario_sophia.ics") {
  const n = new Blob([t14], { type: "text/calendar;charset=utf-8" }),
    r = URL.createObjectURL(n),
    i = document.createElement("a");
  ((i.href = r), (i.download = e), document.body.appendChild(i), i.click(), document.body.removeChild(i), URL.revokeObjectURL(r));
}
