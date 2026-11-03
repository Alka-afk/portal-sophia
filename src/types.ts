export interface Evaluation {
  id: string;
  name: string;
  weight: number; // percentage e.g. 20
  score?: number; // grade on 0.0 - 5.0 scale
  requiredMin?: number; // for upcoming exams e.g. 3.0
  isCompleted: boolean;
  date?: string;
}

export interface Subject {
  id: string;
  name: string;
  code?: string;
  color: string;
  badge: string; // e.g. "Aprobando Seguro 🌟", "En Riesgo Moderado 🌙"
  badgeStatus: "safe" | "warning" | "danger";
  icon: string; // Material symbol or Lucide icon
  currentAverage: number;
  accumulatedWeight: number; // e.g. 60
  evaluations: Evaluation[];
  semester?: string;
  notes?: string;
}

export interface ScheduleEvent {
  id: string;
  title: string;
  type: "class" | "lab" | "exam" | "study" | "hospital";
  subject: string;
  startTime: string; // "08:00"
  endTime: string; // "10:00"
  location: string; // "Hospital Sala 2B"
  dayOfWeek: number; // 0: Sunday, 1: Monday, ..., 6: Saturday, 7: Sunday
  date?: string; // "2026-11-22"
  isExam?: boolean;
  isCompleted?: boolean;
  color?: string;
  icon?: string;
}

export interface MedicalNote {
  id: string;
  title: string;
  subject: "Farmacología" | "Anatomía" | "Fisiología" | "Patología" | "Clínica Médica" | "Pediatría" | string;
  tags: string[];
  updatedAt: string;
  content: string;
  isStarred?: boolean;
  mnemonicTitle?: string;
  mnemonicItems?: { letter: string; word: string }[];
  comparisonTable?: {
    headers: string[];
    rows: string[][];
  };
}

export interface LibraryResource {
  id: string;
  title: string;
  category: "Anatomía" | "Farmacología" | "Patología" | "Clínica Médica" | "Pediatría";
  type: "pdf" | "doc" | "slides" | "video" | "link";
  fileSize: string;
  viewedAt: string;
  url?: string;
  description?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  thinkingMode?: boolean;
  flashcards?: {
    id: string;
    question: string;
    answer: string;
    mnemonic?: string;
    tag?: string;
  }[];
  quiz?: {
    id: string;
    vignette?: string;
    question: string;
    options: string[];
    correctIndex?: number;
    correctAnswerIndex?: number;
    explanation: string;
  }[];
}

export interface StudySession {
  id: string;
  topic: string;
  date: string;
  messages: ChatMessage[];
}

export interface UserProfile {
  name: string;
  title: string;
  career: string;
  semester: string;
  university: string;
  hospital: string;
  avatarUrl: string;
  bio: string;
  email: string;
  phone: string;
  values: {
    title: string;
    description: string;
    icon: string;
    color: string;
  }[];
  timeline: {
    title: string;
    period: string;
    institution: string;
    description: string;
    badgeColor: string;
  }[];
}

export interface GoogleTask {
  id: string;
  title: string;
  notes?: string;
  status: "needsAction" | "completed";
  due?: string;
  updated?: string;
}

export interface CalendarNote {
  id: string;
  text: string;
  time?: string;
  repeat?: string;
  remind?: boolean;
  isCompleted?: boolean;
}

export type ActiveTab =
  | "hub"
  | "horario"
  | "calculadora"
  | "apuntes"
  | "biblioteca"
  | "perfil"
  | "cinnabot";
