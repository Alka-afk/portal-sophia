// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */

export const DEFAULT_PROFILE = {
  name: "Sophia Ruiz",
  title: "Sophia Ruiz",
  career: "Estudiante MS2",
  semester: "Semestre 4 / Pre-Cl\xEDnico Pedi\xE1trico",
  university: "Facultad de Medicina, Universidad Nacional",
  hospital: "Hospital Infantil Universitario",
  avatarUrl: "/cinna.gif",
  bio: "La sanaci\xF3n comienza con una sonrisa y la dedicaci\xF3n para aprender.",
  email: "sophiarmarinn@gmail.com",
  phone: "+57 320 990 5804",
  values: [
    {
      title: "Empat\xEDa",
      description: "Conectando con los pacientes y sus familias a un nivel humano, entendiendo sus miedos y necesidades.",
      icon: "volunteer_activism",
      color: "bg-[#fdd0ea] text-[#f472b6]",
    },
    {
      title: "\xC9tica",
      description: "Manteniendo los m\xE1s altos est\xE1ndares de integridad profesional y respeto m\xE9dico.",
      icon: "gavel",
      color: "bg-[#e0f2fe] text-[#0369a1]",
    },
    {
      title: "Excelencia",
      description:
        "B\xFAsqueda constante del conocimiento m\xE9dico actualizado y el perfeccionamiento continuo de las habilidades cl\xEDnicas.",
      icon: "military_tech",
      color: "bg-[#ffddb5] text-[#835500]",
    },
  ],
  timeline: [
    {
      title: "MS2 Ciclo B\xE1sico-Cl\xEDnico",
      period: "2024 - Presente",
      institution: "Facultad de Medicina",
      description: "Estudio integrado de Semiolog\xEDa, Farmacolog\xEDa, Biolog\xEDa Molecular y Fisiolog\xEDa Humana.",
      badgeColor: "bg-[#fdf2f8] text-[#f472b6]",
    },
    {
      title: "MS1 Ciencias Biom\xE9dicas",
      period: "2023 - 2024",
      institution: "Facultad de Medicina",
      description: "Anatom\xEDa descriptiva, Histolog\xEDa, Embriolog\xEDa y Bioqu\xEDmica con honores.",
      badgeColor: "bg-[#e0f2fe] text-[#0369a1]",
    },
  ],
};

export const DEFAULT_SUBJECTS = [
  {
    id: "sub-semiologia",
    name: "Semiolog\xEDa M\xE9dica",
    code: "MED-201",
    color: "#0284c7",
    icon: "stethoscope",
    badge: "Sobresaliente \u{1F31F}",
    badgeStatus: "safe",
    currentAverage: 4.6,
    accumulatedWeight: 65,
    evaluations: [
      { id: "ev-sem-1", name: "Primer Parcial Te\xF3rico", weight: 30, score: 4.7, isCompleted: true, date: "2026-09-03" },
      { id: "ev-sem-2", name: "Pr\xE1ctica Cl\xEDnica Hospitalaria", weight: 35, score: 4.5, isCompleted: true },
      { id: "ev-sem-3", name: "Segundo Parcial & ECOE", weight: 35, isCompleted: false, requiredMin: 3 },
    ],
  },
  {
    id: "sub-farmaco",
    name: "Farmacolog\xEDa General",
    code: "MED-204",
    color: "#f472b6",
    icon: "medication",
    badge: "Aprobando Seguro \u{1F338}",
    badgeStatus: "safe",
    currentAverage: 4.3,
    accumulatedWeight: 50,
    evaluations: [
      { id: "ev-far-1", name: "1er Parcial Farmacocin\xE9tica", weight: 25, score: 4.2, isCompleted: true, date: "2026-08-19" },
      { id: "ev-far-2", name: "Taller Casos Cl\xEDnicos LADME", weight: 25, score: 4.4, isCompleted: true },
      { id: "ev-far-3", name: "2do Parcial Farmacodinamia", weight: 25, isCompleted: false, requiredMin: 3, date: "2026-09-21" },
      { id: "ev-far-4", name: "Examen Final Integrativo", weight: 25, isCompleted: false, requiredMin: 3 },
    ],
  },
  {
    id: "sub-fisio",
    name: "Fisiolog\xEDa Humana",
    code: "MED-202",
    color: "#0d9488",
    icon: "cardiology",
    badge: "Aprobando Seguro \u{1F338}",
    badgeStatus: "safe",
    currentAverage: 4.2,
    accumulatedWeight: 50,
    evaluations: [
      { id: "ev-fis-1", name: "1er Parcial Cardio-Renal", weight: 30, score: 4, isCompleted: true },
      { id: "ev-fis-2", name: "Laboratorios de Simulaci\xF3n", weight: 20, score: 4.5, isCompleted: true },
      {
        id: "ev-fis-3",
        name: "2do Parcial Hemato-Endocrino",
        weight: 30,
        isCompleted: false,
        requiredMin: 3,
        date: "2026-08-28",
      },
      { id: "ev-fis-4", name: "Taller Integrativo", weight: 20, isCompleted: false, requiredMin: 3, date: "2026-08-24" },
    ],
  },
  {
    id: "sub-biomol",
    name: "Biolog\xEDa Molecular y Gen\xE9tica",
    code: "MED-203",
    color: "#8b5cf6",
    icon: "biotech",
    badge: "Aprobando Seguro \u{1F338}",
    badgeStatus: "safe",
    currentAverage: 4.5,
    accumulatedWeight: 35,
    evaluations: [
      {
        id: "ev-bio-1",
        name: "1er Parcial Replicaci\xF3n/Expresi\xF3n",
        weight: 35,
        score: 4.5,
        isCompleted: true,
        date: "2026-08-31",
      },
      { id: "ev-bio-2", name: "Pr\xE1ctica de Laboratorio PCR", weight: 35, isCompleted: false, requiredMin: 3 },
      { id: "ev-bio-3", name: "Seminario de Gen\xF3mica M\xE9dica", weight: 30, isCompleted: false, requiredMin: 3 },
    ],
  },
];

export const DEFAULT_SCHEDULE = [
  {
    id: "sch-semiologia-lun",
    title: "Semiolog\xEDa Pr\xE1ctica",
    subject: "Semiolog\xEDa",
    type: "hospital",
    startTime: "06:00",
    endTime: "08:00",
    location: "Hospital Sala 2B",
    dayOfWeek: 1,
  },
  {
    id: "sch-farma-lun",
    title: "Farmacolog\xEDa Teor\xEDa",
    subject: "Farmacolog\xEDa",
    type: "class",
    startTime: "09:00",
    endTime: "11:00",
    location: "Aula Magna 3",
    dayOfWeek: 1,
  },
  {
    id: "sch-biomol-lun",
    title: "Biolog\xEDa Molecular",
    subject: "Biolog\xEDa Molecular",
    type: "class",
    startTime: "11:00",
    endTime: "13:00",
    location: "Aula 201",
    dayOfWeek: 1,
  },
  {
    id: "sch-fisio-lun",
    title: "Fisiolog\xEDa Teor\xEDa",
    subject: "Fisiolog\xEDa",
    type: "class",
    startTime: "14:00",
    endTime: "18:00",
    location: "Aula 104",
    dayOfWeek: 1,
  },
  {
    id: "sch-biomol-mar",
    title: "Biolog\xEDa Molecular Laboratorio",
    subject: "Biolog\xEDa Molecular",
    type: "lab",
    startTime: "07:00",
    endTime: "09:00",
    location: "Laboratorio Central Biom\xE9dico",
    dayOfWeek: 2,
  },
  {
    id: "sch-fisio-mar",
    title: "Fisiolog\xEDa Teor\xEDa 2",
    subject: "Fisiolog\xEDa",
    type: "class",
    startTime: "13:00",
    endTime: "18:00",
    location: "Aula 104",
    dayOfWeek: 2,
  },
  {
    id: "sch-semiologia-mie",
    title: "Semiolog\xEDa Pr\xE1ctica",
    subject: "Semiolog\xEDa",
    type: "hospital",
    startTime: "06:00",
    endTime: "08:00",
    location: "Hospital Sala 2B",
    dayOfWeek: 3,
  },
  {
    id: "sch-farma-mie",
    title: "Farmacolog\xEDa Teor\xEDa",
    subject: "Farmacolog\xEDa",
    type: "class",
    startTime: "09:00",
    endTime: "11:00",
    location: "Aula Magna 3",
    dayOfWeek: 3,
  },
  {
    id: "sch-fisio-mie",
    title: "Fisiolog\xEDa Teor\xEDa",
    subject: "Fisiolog\xEDa",
    type: "class",
    startTime: "14:00",
    endTime: "18:00",
    location: "Aula 104",
    dayOfWeek: 3,
  },
  {
    id: "sch-semiologia-jue",
    title: "Semiolog\xEDa Pr\xE1ctica",
    subject: "Semiolog\xEDa",
    type: "hospital",
    startTime: "06:00",
    endTime: "08:00",
    location: "Hospital Sala 2B",
    dayOfWeek: 4,
  },
  {
    id: "sch-fisio-jue",
    title: "Fisiolog\xEDa Pr\xE1ctica",
    subject: "Fisiolog\xEDa",
    type: "lab",
    startTime: "14:00",
    endTime: "16:00",
    location: "Lab Fisiolog\xEDa 2",
    dayOfWeek: 4,
  },
  {
    id: "sch-semiologia-vie",
    title: "Semiolog\xEDa Pr\xE1ctica",
    subject: "Semiolog\xEDa",
    type: "hospital",
    startTime: "06:00",
    endTime: "08:00",
    location: "Hospital Sala 2B",
    dayOfWeek: 5,
  },
  {
    id: "sch-biomol-vie",
    title: "Biolog\xEDa Molecular",
    subject: "Biolog\xEDa Molecular",
    type: "class",
    startTime: "10:00",
    endTime: "12:00",
    location: "Aula 201",
    dayOfWeek: 5,
  },
  {
    id: "sch-fisio-vie",
    title: "Fisiolog\xEDa Teor\xEDa",
    subject: "Fisiolog\xEDa",
    type: "class",
    startTime: "14:00",
    endTime: "18:00",
    location: "Aula 104",
    dayOfWeek: 5,
  },
];

export const DEFAULT_CALENDAR_NOTES = {
  "2026-08-28": [
    { id: "1786313783689", text: "segundo parcial fisiologia, emato y endocrino", time: "14:00", repeat: "none", remind: false },
  ],
  "2026-08-31": [{ id: "1786314146785", text: "1 parcial biomol", time: "09:00", repeat: "none", remind: false }],
  "2026-09-03": [
    { id: "1787347619866", text: "Lab de simulaci\xF3n fisio cardio 1", time: "", repeat: "none", remind: false },
    { id: "1787348029877", text: "Primer parcial semio", time: "", repeat: "none", remind: false },
  ],
  "2026-09-07": [{ id: "1787347636450", text: "Examen lab hemato fisio", time: "", repeat: "none", remind: false }],
  "2026-09-10": [{ id: "1787347678521", text: "Lab de simulaci\xF3n fisio cardio 2", time: "", repeat: "none", remind: false }],
  "2026-09-17": [{ id: "1787347736552", text: "Lab de simulaci\xF3n fisio renal", time: "", repeat: "none", remind: false }],
  "2026-09-21": [{ id: "1787347905215", text: "Segundo parcial farmaco", time: "", repeat: "none", remind: false }],
  "2026-10-05": [{ id: "1787347802235", text: "Tercer parcial fisio cardiorenal", time: "", repeat: "none", remind: false }],
};

export const DEFAULT_WEEKLY_TASKS = [
  {
    id: "task-fisio-28",
    title: "segundo parcial fisiologia, emato y endocrino",
    status: "needsAction",
    due: "2026-08-28",
    notes: "Hora: 14:00 \u2022 Examen evaluativo",
  },
  {
    id: "task-biomol-31",
    title: "1 parcial biomol",
    status: "needsAction",
    due: "2026-08-31",
    notes: "Hora: 09:00 \u2022 Biolog\xEDa molecular",
  },
  {
    id: "task-semio-03",
    title: "Primer parcial semio & Lab fisio cardio",
    status: "needsAction",
    due: "2026-09-03",
    notes: "Evaluaci\xF3n cl\xEDnica y simulaci\xF3n",
  },
];

export const DEFAULT_NOTES = [
  {
    id: "note-1",
    title: "Mecanismo LADME y Farmacocin\xE9tica",
    subject: "Farmacolog\xEDa",
    tags: ["Farmacocin\xE9tica", "LADME", "Bioequivalencia"],
    updatedAt: "Hoy, 10:30 AM",
    isStarred: true,
    content: `### LADME: El viaje del f\xE1rmaco en el organismo \u{1F48A}
El modelo LADME describe de forma secuencial y simult\xE1nea el tr\xE1nsito de una sustancia activa:
1. **Liberaci\xF3n**: Desintegraci\xF3n, disgregaci\xF3n y disoluci\xF3n de la forma farmac\xE9utica.
2. **Absorci\xF3n**: Paso del principio activo desde el sitio de administraci\xF3n hacia la circulaci\xF3n sist\xE9mica.
3. **Distribuci\xF3n**: Transporte del f\xE1rmaco en sangre y reparto hacia tejidos diana y reservorios.
4. **Metabolismo**: Biotransformaci\xF3n (Fase I: Citocromo P450; Fase II: Conjugaci\xF3n glucur\xF3nida/sulfato).
5. **Excreci\xF3n**: Eliminaci\xF3n final (Renal, Biliar, Pulmonar).`,
    mnemonicTitle: "Mnemotecnia LADME",
    mnemonicItems: [
      { letter: "L", word: "Liberaci\xF3n (Disoluci\xF3n del principio activo)" },
      { letter: "A", word: "Absorci\xF3n (Biodisponibilidad sist\xE9mica)" },
      { letter: "D", word: "Distribuci\xF3n (Uni\xF3n a prote\xEDnas plasm\xE1ticas)" },
      { letter: "M", word: "Metabolismo (Biotransformaci\xF3n hep\xE1tica CYP450)" },
      { letter: "E", word: "Excreci\xF3n (Aclaramiento renal / biliar)" },
    ],
  },
  {
    id: "note-2",
    title: "Semiolog\xEDa Pedi\xE1trica: Tri\xE1ngulo de Evaluaci\xF3n Pedi\xE1trica (TEP)",
    subject: "Pediatr\xEDa",
    tags: ["Semiolog\xEDa", "Urgencias", "TEP", "Cl\xEDnica"],
    updatedAt: "Ayer, 04:15 PM",
    isStarred: true,
    content: `### Tri\xE1ngulo de Evaluaci\xF3n Pedi\xE1trica (TEP) \u{1F476}\u{1FA7A}
Herramienta visual y r\xE1pida de evaluaci\xF3n inicial (sin tocar al paciente en los primeros 30 segundos):
1. **Apariencia**: Tono, reactividad, consolabilidad, mirada y llanto (TICLS).
2. **Trabajo Respiratorio**: Tirajes, aleteo nasal, quejido, estridor o sibilancias audibles.
3. **Circulaci\xF3n Cut\xE1nea**: Palidez, livedo reticularis, cianosis.`,
    mnemonicTitle: "Mnemotecnia TICLS (Apariencia)",
    mnemonicItems: [
      { letter: "T", word: "Tono muscular (activo, fl\xE1cido)" },
      { letter: "I", word: "Interactividad (atento al entorno)" },
      { letter: "C", word: "Consolabilidad (se calma con los padres)" },
      { letter: "L", word: "Look / Mirada (contacto visual fijado)" },
      { letter: "S", word: "Speech / Llanto (fuerte vs d\xE9bil)" },
    ],
  },
];

export const DEFAULT_LIBRARY = [
  {
    id: "lib-1",
    title: "Gu\xEDa de Semiolog\xEDa Cl\xEDnica y Proped\xE9utica M\xE9dica",
    category: "Cl\xEDnica M\xE9dica",
    type: "pdf",
    fileSize: "14.2 MB",
    viewedAt: "Hace 2 horas",
    description: "Manual pr\xE1ctico para examen f\xEDsico pedi\xE1trico y del adulto.",
  },
  {
    id: "lib-2",
    title: "Farmacolog\xEDa B\xE1sica y Cl\xEDnica - Katzung & Goodman",
    category: "Farmacolog\xEDa",
    type: "pdf",
    fileSize: "28.5 MB",
    viewedAt: "Ayer",
    description: "Mecanismos moleculares de acci\xF3n, dosificaci\xF3n y toxicolog\xEDa.",
  },
  {
    id: "lib-3",
    title: "Atlas de Histolog\xEDa y Fisiolog\xEDa Celular",
    category: "Anatom\xEDa",
    type: "pdf",
    fileSize: "45.0 MB",
    viewedAt: "Hace 3 d\xEDas",
    description: "Cortes histol\xF3gicos, tinci\xF3n H&E y correlaci\xF3n morfofisiol\xF3gica.",
  },
];

export const DEFAULT_STUDY_SESSIONS = [
  {
    id: "session-1",
    topic: "Semiolog\xEDa y Farmacolog\xEDa Cl\xEDnica",
    date: "Hoy",
    messages: [
      {
        id: "msg-init-1",
        role: "assistant",
        content: `\xA1Hola, Dra. Sophia! \u{1F338}\u{1F43E} Soy Cinnabot, tu tutor m\xE9dico personal.

Estoy aqu\xED para ayudarte a dominar tus materias de medicina con m\xE1xima claridad pedag\xF3gica:
- \u{1FA7A} **Semiolog\xEDa y Casos Cl\xEDnicos** (examen f\xEDsico, signos patognom\xF3nicos, TEP).
- \u{1F48A} **Farmacolog\xEDa** (mecanismos LADME, receptores, dosificaci\xF3n pedi\xE1trica).
- \u{1F9EC} **Biolog\xEDa Molecular & Fisiolog\xEDa**.

\xBFQu\xE9 tema deseas repasar hoy? Puedes pedirme explicaciones, **Flashcards**, o un **Quiz interactivo**. \xA1T\xFA puedes con todo! \u2728`,
        timestamp: "08:00 AM",
      },
    ],
  },
];

export const DAILY_INSPIRATIONS = [
  "\xABTE QUIEROOO.\xBB  \u{1FA7A}",
  "\xABME ENCANTASS\xBB \u{1F476}\u2728",
  "\xABTE ADOROO\xBB \u{1F43E}\u{1F496}",
  "\xABTE AMOO.\xBB \u{1F338}",
];

export const use = () => {};
