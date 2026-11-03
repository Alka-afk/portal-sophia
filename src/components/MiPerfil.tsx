// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import React from "react";
import { AnimatePresence } from "motion/react";
import { motion } from "motion/react";
import { useApp } from "../context/AppContext";
import { callGemini, getGeminiKey, setGeminiKey } from "../lib/geminiClient";
import { AiSettingsCard } from "./AiSettingsCard";
import { PresenceCard } from "./PresenceCard";

export const CUe = [
  { name: "favorite", label: "Coraz\xF3n" },
  { name: "volunteer_activism", label: "Cuidado" },
  { name: "local_hospital", label: "Hospital" },
  { name: "psychology", label: "Mente / Raz\xF3n" },
  { name: "school", label: "Acad\xE9mico" },
  { name: "star", label: "Excelencia" },
  { name: "health_and_safety", label: "Seguridad" },
  { name: "vital_signs", label: "Signos Vitales" },
  { name: "medical_services", label: "Servicios" },
  { name: "auto_awesome", label: "Brillo" },
];

export const Aq = [
  { label: "Rosa Pastel", class: "bg-[color:var(--b-xfdd0ea)] text-[color:var(--t-xf472b6)]", badge: "bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xf472b6)]" },
  { label: "Azul Cielo", class: "bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)]", badge: "bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)]" },
  { label: "\xC1mbar Dorado", class: "bg-[color:var(--b-xffddb5)] text-[color:var(--t-x835500)]", badge: "bg-[color:var(--b-xfffbeb)] text-[color:var(--t-x835500)]" },
  { label: "Verde Menta", class: "bg-[color:var(--b-xdcfce7)] text-[color:var(--t-x15803d)]", badge: "bg-[color:var(--b-xf0fdf4)] text-[color:var(--t-x15803d)]" },
  { label: "Lavanda", class: "bg-[color:var(--b-xf3e8ff)] text-[color:var(--t-x9333ea)]", badge: "bg-[color:var(--b-xfaf5ff)] text-[color:var(--t-x9333ea)]" },
];

export const MiPerfil = () => {
  var $e, st, Ae;
  const { profile, updateProfile, triggerCelebration } = useApp(),
    [r, i] = React.useState(false),
    [a, s] = React.useState(false),
    [o, l] = React.useState(false),
    [c, h] = React.useState(false),
    [d, p] = React.useState(null),
    [g, y] = React.useState({ title: "", description: "", icon: "favorite", color: "bg-[color:var(--b-xfdd0ea)] text-[color:var(--t-xf472b6)]" }),
    [b, C] = React.useState(false),
    [B, w] = React.useState(null),
    [T, k] = React.useState({
      title: "",
      period: "",
      institution: "",
      description: "",
      badgeColor: "bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xf472b6)]",
    }),
    [A, N] = React.useState(profile.name),
    [_, S] = React.useState(profile.title),
    [I, R] = React.useState(profile.career),
    [H, L] = React.useState(profile.semester),
    [U, O] = React.useState(profile.hospital),
    [W, j] = React.useState(profile.bio),
    [X, te] = React.useState(profile.email),
    [ne, q] = React.useState(profile.phone),
    [P, Z] = React.useState(profile.avatarUrl),
    [$, pe] = React.useState(() => getGeminiKey()),
    [Ce, xe] = React.useState(false),
    [Se, Ve] = React.useState(null),
    Ie = async (ae) => {
      (ae.preventDefault(), setGeminiKey($.trim()), xe(true), Ve(null));
      try {
        (await callGemini({ contents: [{ role: "user", parts: [{ text: "Responde 'OK'" }] }] }),
          Ve({ success: true, message: "\xA1API Key v\xE1lida y conectada a Gemini correctamente! \u2728\u{1F338}" }),
          triggerCelebration());
      } catch (Te) {
        Ve({
          success: false,
          message: `Aviso: ${(Te == null ? void 0 : Te.message) || "No se pudo verificar la API key. Verifica que sea correcta en Google AI Studio."}`,
        });
      } finally {
        xe(false);
      }
    },
    Pe = (ae) => {
      (ae.preventDefault(),
        updateProfile({ name: A, title: _, career: I, semester: H, hospital: U, bio: W, email: X, phone: ne, avatarUrl: P }),
        i(false),
        triggerCelebration());
    },
    nt = () => {
      (p(null), y({ title: "", description: "", icon: "favorite", color: "bg-[color:var(--b-xfdd0ea)] text-[color:var(--t-xf472b6)]" }), h(true));
    },
    xt = (ae) => {
      (p(ae),
        y(profile.values[ae] || { title: "", description: "", icon: "favorite", color: "bg-[color:var(--b-xfdd0ea)] text-[color:var(--t-xf472b6)]" }),
        h(true));
    },
    kt = (ae) => {
      if ((ae.preventDefault(), !g.title.trim())) return;
      const Te = [...(profile.values || [])];
      (d !== null ? (Te[d] = g) : Te.push(g), updateProfile({ values: Te }), h(false), triggerCelebration());
    },
    V = (ae) => {
      const Te = (profile.values || []).filter((Fe, Be) => Be !== ae);
      (updateProfile({ values: Te }), triggerCelebration());
    },
    he = () => {
      (w(null),
        k({
          title: "",
          period: "",
          institution: profile.university || "Facultad de Medicina",
          description: "",
          badgeColor: "bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xf472b6)]",
        }),
        C(true));
    },
    de = (ae) => {
      (w(ae),
        k(
          profile.timeline[ae] || {
            title: "",
            period: "",
            institution: "",
            description: "",
            badgeColor: "bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xf472b6)]",
          },
        ),
        C(true));
    },
    ye = (ae) => {
      if ((ae.preventDefault(), !T.title.trim())) return;
      const Te = [...(profile.timeline || [])];
      (B !== null ? (Te[B] = T) : Te.push(T), updateProfile({ timeline: Te }), C(false), triggerCelebration());
    },
    ce = (ae) => {
      const Te = (profile.timeline || []).filter((Fe, Be) => Be !== ae);
      (updateProfile({ timeline: Te }), triggerCelebration());
    },
    Ee = () => {
      window.print();
    };
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="space-y-8 max-w-5xl mx-auto"
    >
      <div className="liquid-glass p-6 sm:p-10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-[var(--b-sky-200)]/40 via-[var(--b-pink-200)]/40 to-transparent rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
          <div className="relative group flex-shrink-0">
            <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-[color:var(--b-white)]/80 p-2 border-2 border-[color:var(--o-white)] shadow-xl float-animation flex items-center justify-center backdrop-blur-md">
              <img
                src={
                  ($e = profile.avatarUrl) != null && $e.startsWith("http") && !profile.avatarUrl.includes("unsplash")
                    ? profile.avatarUrl
                    : "/cinna.gif"
                }
                alt={profile.name}
                className="w-full h-full object-contain rounded-full"
                onError={(ae) => {
                  ae.target.src = "/cinna.gif";
                }}
              />
            </div>
            <button
              onClick={() => i(true)}
              className="absolute bottom-1 right-1 bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] text-white p-2 rounded-full shadow-md hover:scale-110 transition-transform cursor-pointer border border-[color:var(--o-white)]"
              title="Cambiar Foto / Editar"
            >
              <span className="material-symbols-outlined text-base">photo_camera</span>
            </button>
          </div>
          <div className="flex-1 text-center md:text-left space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[color:var(--b-sky-50)] text-[color:var(--t-sky-700)] rounded-full text-xs font-black border border-[color:var(--o-sky-200)]/60 shadow-2xs">
              <span className="material-symbols-outlined text-sm text-[color:var(--t-xec4899)]">local_hospital</span>
              <span>{profile.hospital}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[color:var(--t-slate-700)] tracking-tight">{profile.name}</h1>
            <p className="text-base font-extrabold text-[color:var(--t-xec4899)]">
              {profile.title}
              {" • "}
              {profile.semester}
            </p>
            <p className="text-sm font-semibold text-[color:var(--t-slate-400)] max-w-2xl leading-relaxed">{profile.bio}</p>
            <div className="pt-2 flex flex-wrap gap-3 justify-center md:justify-start no-print">
              <button
                onClick={() => s(true)}
                className="bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white font-extrabold text-xs sm:text-sm px-6 py-2.5 rounded-full shadow-md shadow-sky-400/25 hover:scale-103 transition-all flex items-center gap-2 cursor-pointer border border-[color:var(--o-white)]/60"
              >
                <span className="material-symbols-outlined text-base">mail</span>
                <span>Contacto Profesional</span>
              </button>
              <button
                onClick={Ee}
                className="glass-pill-btn text-[color:var(--t-slate-700)] font-extrabold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-xs hover:scale-103 transition-all flex items-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">download</span>
                <span>Descargar CV Médico</span>
              </button>
              <button
                onClick={() => i(true)}
                className="glass-pill-btn text-[color:var(--t-xec4899)] font-extrabold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-xs hover:scale-103 transition-all flex items-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">edit</span>
                <span>Editar Datos</span>
              </button>
              <button
                onClick={() => l(!o)}
                className={`text-xs sm:text-sm px-4 py-2.5 rounded-full font-bold transition-all flex items-center gap-1.5 cursor-pointer ${o ? "bg-gradient-to-r from-[var(--b-pink-400)] to-[var(--b-rose-400)] text-white shadow-md shadow-pink-400/25 border border-[color:var(--o-white)]/60" : "glass-pill-btn text-[color:var(--t-slate-600)] hover:text-[color:var(--t-slate-800)]"}`}
                title="Activar o desactivar botones para agregar, editar y eliminar valores y trayectoria"
              >
                <span className="material-symbols-outlined text-base">{o ? "check_circle" : "tune"}</span>
                <span>{o ? "Listo / Guardar" : "Personalizar Secciones"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[color:var(--t-xf472b6)]">favorite</span>
            <h2 className="text-lg font-black text-[color:var(--t-x0369a1)] uppercase tracking-wider">Mis Valores y Principios</h2>
            <span className="text-xs font-bold text-[color:var(--t-x6f787e)] bg-[color:var(--b-white)] px-2 py-0.5 rounded-full border border-[color:var(--o-xbae6fd)]">
              {((st = profile.values) == null ? void 0 : st.length) || 0}
            </span>
          </div>
          {o && (
            <button
              onClick={nt}
              className="bg-[color:var(--b-xfdf2f8)] hover:bg-[color:var(--b-xfce7f3)] text-[color:var(--t-xdb2777)] border border-[color:var(--o-xfbcfe8)] text-xs font-black px-4 py-2 rounded-full shadow-2xs hover:scale-105 transition-all flex items-center gap-1.5 cursor-pointer no-print animate-pulse"
            >
              <span className="material-symbols-outlined text-base">add_circle</span>
              <span>+ Agregar Valor</span>
            </button>
          )}
        </div>
        {!profile.values || profile.values.length === 0 ? (
          <div className="bg-[color:var(--b-white)] materia-card p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xf472b6)] flex items-center justify-center mx-auto text-xl">
              🌸
            </div>
            <p className="text-sm font-bold text-[color:var(--t-x0369a1)]">Aún no has agregado tus valores personales o médicos</p>
            <p className="text-xs text-[color:var(--t-x6f787e)] max-w-md mx-auto">
              Define los principios que guían tu vocación médica y personal para personalizar tu perfil.
            </p>
            <button
              onClick={nt}
              className="bg-[color:var(--b-x0369a1)] text-white text-xs font-black px-5 py-2.5 rounded-full hover:bg-[color:var(--b-x0284c7)] transition-all no-print cursor-pointer"
            >
              + Agregar Mi Primer Valor
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {profile.values.map((ae, Te) => (
              <div
                className="bg-[color:var(--b-white)] materia-card p-6 flex flex-col justify-between relative group hover:border-[color:var(--o-xbae6fd)] transition-all"
                key={Te}
              >
                {o && (
                  <div className="absolute top-4 right-4 flex items-center gap-1.5 no-print bg-[color:var(--b-white)]/95 p-1 rounded-full border border-[color:var(--o-xbae6fd)] shadow-xs">
                    <button
                      onClick={() => xt(Te)}
                      className="w-7 h-7 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xbae6fd)] flex items-center justify-center transition-colors cursor-pointer"
                      title="Editar valor"
                    >
                      <span className="material-symbols-outlined text-sm">edit</span>
                    </button>
                    <button
                      onClick={() => V(Te)}
                      className="w-7 h-7 rounded-full bg-[color:var(--b-xfef2f2)] text-[color:var(--t-xef4444)] hover:bg-[color:var(--b-xfee2e2)] flex items-center justify-center transition-colors cursor-pointer"
                      title="Eliminar valor"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                    </button>
                  </div>
                )}
                <div>
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 ${ae.color || "bg-[color:var(--b-xfdd0ea)] text-[color:var(--t-xf472b6)]"}`}
                  >
                    <span className="material-symbols-outlined text-2xl">{ae.icon || "favorite"}</span>
                  </div>
                  <h3 className="text-lg font-black text-[color:var(--t-x181c1f)] mb-2 pr-10">{ae.title}</h3>
                  <p className="text-xs text-[color:var(--t-x6f787e)] font-semibold leading-relaxed">{ae.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[color:var(--o-xbae6fd)]/30 text-[11px] font-black text-[color:var(--t-x0369a1)] flex items-center justify-between">
                  <span>
                    Valor #{Te + 1}
                    {" 🌸"}
                  </span>
                  {o && (
                    <button
                      onClick={() => xt(Te)}
                      className="text-[color:var(--t-xf472b6)] hover:underline text-[10px] font-bold no-print cursor-pointer"
                    >
                      Editar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="bg-[color:var(--b-white)] materia-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between border-b border-[color:var(--o-xbae6fd)]/40 pb-4 mb-6 gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[color:var(--t-x0369a1)]">timeline</span>
            <h2 className="text-lg font-black text-[color:var(--t-x0369a1)] uppercase tracking-wider">Trayectoria Académica y Clínica</h2>
            <span className="text-xs font-bold text-[color:var(--t-x6f787e)] bg-[color:var(--b-xf0f9ff)] px-2 py-0.5 rounded-full border border-[color:var(--o-xbae6fd)]">
              {((Ae = profile.timeline) == null ? void 0 : Ae.length) || 0}
              {" Etapas"}
            </span>
          </div>
          {o && (
            <button
              onClick={he}
              className="bg-[color:var(--b-xe0f2fe)] hover:bg-[color:var(--b-xbae6fd)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] text-xs font-black px-4 py-2 rounded-full shadow-2xs hover:scale-105 transition-all flex items-center gap-1.5 cursor-pointer no-print animate-pulse"
            >
              <span className="material-symbols-outlined text-base">add_circle</span>
              <span>+ Agregar Etapa</span>
            </button>
          )}
        </div>
        {!profile.timeline || profile.timeline.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] flex items-center justify-center mx-auto text-xl">
              🩺
            </div>
            <p className="text-sm font-bold text-[color:var(--t-x0369a1)]">No tienes etapas registradas en tu trayectoria</p>
            <p className="text-xs text-[color:var(--t-x6f787e)] max-w-md mx-auto">
              Añade tus semestres, rotaciones de internado, cursos o logros médicos para que aparezcan en tu línea de tiempo.
            </p>
            <button
              onClick={he}
              className="bg-[color:var(--b-x0369a1)] text-white text-xs font-black px-5 py-2.5 rounded-full hover:bg-[color:var(--b-x0284c7)] transition-all no-print cursor-pointer"
            >
              + Agregar Primera Etapa
            </button>
          </div>
        ) : (
          <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[color:var(--b-xbae6fd)]">
            {profile.timeline.map((ae, Te) => (
              <div className="relative group" key={Te}>
                <div className="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-[color:var(--b-white)] border-4 border-[color:var(--o-x0369a1)] shadow-xs group-hover:scale-125 transition-transform" />
                <div className="bg-[color:var(--b-xf7fafd)] p-5 rounded-2xl border border-[color:var(--o-xbae6fd)] hover:border-[color:var(--o-x7dd3fc)] transition-all relative">
                  {o && (
                    <div className="absolute top-4 right-4 flex items-center gap-1.5 no-print bg-[color:var(--b-white)]/95 p-1 rounded-full border border-[color:var(--o-xbae6fd)] shadow-xs">
                      <button
                        onClick={() => de(Te)}
                        className="w-7 h-7 rounded-full bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] hover:bg-[color:var(--b-xe0f2fe)] flex items-center justify-center transition-colors cursor-pointer"
                        title="Editar etapa"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                      </button>
                      <button
                        onClick={() => ce(Te)}
                        className="w-7 h-7 rounded-full bg-[color:var(--b-white)] text-[color:var(--t-xef4444)] border border-[color:var(--o-xfca5a5)] hover:bg-[color:var(--b-xfee2e2)] flex items-center justify-center transition-colors cursor-pointer"
                        title="Eliminar etapa"
                      >
                        <span className="material-symbols-outlined text-sm">delete</span>
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 mb-1 pr-12">
                    <h4 className="text-base font-black text-[color:var(--t-x181c1f)]">{ae.title}</h4>
                    <span
                      className={`text-xs font-black px-2.5 py-0.5 rounded-full ${ae.badgeColor || "bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xf472b6)]"}`}
                    >
                      {ae.period}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[color:var(--t-x0369a1)] mb-2">{ae.institution}</p>
                  <p className="text-xs text-[color:var(--t-x6f787e)] font-semibold leading-relaxed">{ae.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <AiSettingsCard />
      <PresenceCard />
      <AnimatePresence>
        {c && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[30px] p-6 sm:p-8 max-w-md w-full border-4 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-black text-[color:var(--t-x0369a1)] flex items-center gap-2">
                  <span>{d !== null ? "Editar Valor" : "Agregar Nuevo Valor"}</span>
                  <span>🌸</span>
                </h3>
                <button onClick={() => h(false)} className="p-1 rounded-full text-[color:var(--t-x6f787e)] hover:bg-[color:var(--b-gray-100)]">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <form onSubmit={kt} className="space-y-4">
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">
                    Título del Valor (ej: Vocación, Empatía, Rigor Científico)
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={g.title}
                    onChange={(ae) => y({ ...g, title: ae.target.value })}
                    placeholder="Ej: Empatía Médica"
                    className="w-full input-soft px-3.5 py-2.5 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Descripción / Significado Personal</label>
                  <textarea
                    rows={3}
                    required
                    value={g.description}
                    onChange={(ae) => y({ ...g, description: ae.target.value })}
                    placeholder="Explica qué significa este valor en tu práctica médica y vida..."
                    className="w-full input-soft px-3.5 py-2.5 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1.5">Selecciona un Ícono</label>
                  <div className="grid grid-cols-5 gap-2">
                    {CUe.map((ae) => (
                      <button
                        type="button"
                        onClick={() => y({ ...g, icon: ae.name })}
                        className={`p-2.5 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${g.icon === ae.name ? "bg-[color:var(--b-x0369a1)] text-white border-[color:var(--o-x0369a1)] shadow-xs scale-105" : "bg-[color:var(--b-xf8fafc)] text-[color:var(--t-x6f787e)] border-[color:var(--o-xe2e8f0)] hover:bg-[color:var(--b-xe0f2fe)]"}`}
                        title={ae.label}
                        key={ae.name}
                      >
                        <span className="material-symbols-outlined text-xl">{ae.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1.5">Color de la Tarjeta</label>
                  <div className="flex flex-wrap gap-2">
                    {Aq.map((ae, Te) => (
                      <button
                        type="button"
                        onClick={() => y({ ...g, color: ae.class })}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${ae.class} ${g.color === ae.class ? "ring-2 ring-[color:var(--o-x0369a1)] ring-offset-1 font-black" : "opacity-80 hover:opacity-100"}`}
                        key={Te}
                      >
                        {ae.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => h(false)}
                    className="w-1/2 py-2.5 rounded-full border-2 border-[color:var(--o-xbae6fd)] text-xs font-bold text-[color:var(--t-x6f787e)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="w-1/2 py-2.5 rounded-full bg-[color:var(--b-x0369a1)] text-white text-xs font-black shadow-md hover:bg-[color:var(--b-x0284c7)]"
                  >
                    Guardar Valor
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {b && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[30px] p-6 sm:p-8 max-w-md w-full border-4 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-black text-[color:var(--t-x0369a1)] flex items-center gap-2">
                  <span>{B !== null ? "Editar Etapa de Trayectoria" : "Agregar Etapa"}</span>
                  <span>🩺</span>
                </h3>
                <button onClick={() => C(false)} className="p-1 rounded-full text-[color:var(--t-x6f787e)] hover:bg-[color:var(--b-gray-100)]">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <form onSubmit={ye} className="space-y-4">
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Título de la Etapa / Cargo</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={T.title}
                    onChange={(ae) => k({ ...T, title: ae.target.value })}
                    placeholder="Ej: MS2 Ciclo Básico-Clínico"
                    className="w-full input-soft px-3.5 py-2.5 rounded-xl text-xs font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Período / Año</label>
                    <input
                      type="text"
                      required
                      value={T.period}
                      onChange={(ae) => k({ ...T, period: ae.target.value })}
                      placeholder="Ej: 2024 - Presente"
                      className="w-full input-soft px-3.5 py-2.5 rounded-xl text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Institución / Hospital</label>
                    <input
                      type="text"
                      required
                      value={T.institution}
                      onChange={(ae) => k({ ...T, institution: ae.target.value })}
                      placeholder="Ej: Hospital Infantil"
                      className="w-full input-soft px-3.5 py-2.5 rounded-xl text-xs font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Descripción / Logros y Responsabilidades</label>
                  <textarea
                    rows={3}
                    required
                    value={T.description}
                    onChange={(ae) => k({ ...T, description: ae.target.value })}
                    placeholder="Detalles sobre las materias, prácticas, investigación o servicio realizado..."
                    className="w-full input-soft px-3.5 py-2.5 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1.5">Estilo de la Etiqueta</label>
                  <div className="flex flex-wrap gap-2">
                    {Aq.map((ae, Te) => (
                      <button
                        type="button"
                        onClick={() => k({ ...T, badgeColor: ae.badge })}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${ae.badge} ${T.badgeColor === ae.badge ? "ring-2 ring-[color:var(--o-x0369a1)] ring-offset-1 font-black" : "opacity-80 hover:opacity-100"}`}
                        key={Te}
                      >
                        {ae.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => C(false)}
                    className="w-1/2 py-2.5 rounded-full border-2 border-[color:var(--o-xbae6fd)] text-xs font-bold text-[color:var(--t-x6f787e)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="w-1/2 py-2.5 rounded-full bg-[color:var(--b-x0369a1)] text-white text-xs font-black shadow-md hover:bg-[color:var(--b-x0284c7)]"
                  >
                    Guardar Etapa
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {a && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[30px] p-6 sm:p-8 max-w-md w-full border-4 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-5"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-black text-[color:var(--t-x0369a1)]">Contacto Profesional</h3>
                <button onClick={() => s(false)} className="p-1 rounded-full text-[color:var(--t-x6f787e)]">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-[color:var(--b-xf0f9ff)] border border-[color:var(--o-xbae6fd)] flex items-center gap-3">
                  <span className="material-symbols-outlined text-[color:var(--t-x0369a1)]">email</span>
                  <div>
                    <span className="text-[11px] font-bold text-[color:var(--t-x6f787e)]">Correo Electrónico</span>
                    <p className="text-sm font-black text-[color:var(--t-x181c1f)]">{profile.email}</p>
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[color:var(--b-xf0f9ff)] border border-[color:var(--o-xbae6fd)] flex items-center gap-3">
                  <span className="material-symbols-outlined text-[color:var(--t-x0369a1)]">call</span>
                  <div>
                    <span className="text-[11px] font-bold text-[color:var(--t-x6f787e)]">Teléfono / WhatsApp</span>
                    <p className="text-sm font-black text-[color:var(--t-x181c1f)]">{profile.phone}</p>
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-[color:var(--b-xfdf2f8)] border border-[color:var(--o-xfbcfe8)] flex items-center gap-3">
                  <span className="material-symbols-outlined text-[color:var(--t-xf472b6)]">local_hospital</span>
                  <div>
                    <span className="text-[11px] font-bold text-[color:var(--t-x6f787e)]">Sede Hospitalaria</span>
                    <p className="text-sm font-black text-[color:var(--t-x181c1f)]">{profile.hospital}</p>
                  </div>
                </div>
              </div>
              <button onClick={() => s(false)} className="w-full bg-[color:var(--b-x0369a1)] text-white font-black text-sm py-2.5 rounded-full">
                Cerrar
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {r && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[30px] p-6 sm:p-8 max-w-lg w-full border-4 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-black text-[color:var(--t-x0369a1)]">Editar Perfil Médico</h3>
                <button onClick={() => i(false)} className="p-1 text-[color:var(--t-x6f787e)]">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <form onSubmit={Pe} className="space-y-3">
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Nombre Completo</label>
                  <input
                    type="text"
                    value={A}
                    onChange={(ae) => N(ae.target.value)}
                    className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">
                      Nivel / Subtítulo Sidebar (ej: Estudiante MS2)
                    </label>
                    <input
                      type="text"
                      value={I}
                      onChange={(ae) => R(ae.target.value)}
                      placeholder="Estudiante MS2"
                      className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Semestre</label>
                    <input
                      type="text"
                      value={H}
                      onChange={(ae) => L(ae.target.value)}
                      className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Hospital / Sede</label>
                  <input
                    type="text"
                    value={U}
                    onChange={(ae) => O(ae.target.value)}
                    className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Biografía / Presentación</label>
                  <textarea
                    rows={3}
                    value={W}
                    onChange={(ae) => j(ae.target.value)}
                    className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Email</label>
                    <input
                      type="email"
                      value={X}
                      onChange={(ae) => te(ae.target.value)}
                      className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Teléfono</label>
                    <input
                      type="text"
                      value={ne}
                      onChange={(ae) => q(ae.target.value)}
                      className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Foto de Perfil (GIFs Cinnamoroll)</label>
                  <div className="flex items-center gap-3 mb-2">
                    <button
                      type="button"
                      onClick={() => Z("/cinna.gif")}
                      className={`flex-1 p-2 rounded-2xl border-2 flex items-center justify-center gap-2 transition-all cursor-pointer ${P === "/cinna.gif" ? "border-[color:var(--o-xf472b6)] bg-[color:var(--b-xfdf2f8)] shadow-sm font-black text-[color:var(--t-xdb2777)]" : "border-[color:var(--o-xbae6fd)] bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] font-bold hover:border-[color:var(--o-x7dd3fc)]"}`}
                    >
                      <img src="/cinna.gif" alt="Cinna 1" className="w-8 h-8 rounded-full object-contain" />
                      <span className="text-xs">cinna.gif 🌸</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => Z("/cinna2.gif")}
                      className={`flex-1 p-2 rounded-2xl border-2 flex items-center justify-center gap-2 transition-all cursor-pointer ${P === "/cinna2.gif" ? "border-[color:var(--o-xf472b6)] bg-[color:var(--b-xfdf2f8)] shadow-sm font-black text-[color:var(--t-xdb2777)]" : "border-[color:var(--o-xbae6fd)] bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] font-bold hover:border-[color:var(--o-x7dd3fc)]"}`}
                    >
                      <img src="/cinna2.gif" alt="Cinna 2" className="w-8 h-8 rounded-full object-contain" />
                      <span className="text-xs">cinna2.gif ✨</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="/cinna.gif o URL personalizada"
                    value={P}
                    onChange={(ae) => Z(ae.target.value)}
                    className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                  />
                </div>
                <div className="pt-3 flex gap-3">
                  <button
                    type="button"
                    onClick={() => i(false)}
                    className="w-1/2 py-2 rounded-full border-2 border-[color:var(--o-xbae6fd)] text-xs font-bold"
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="w-1/2 py-2 rounded-full bg-[color:var(--b-x0369a1)] text-white text-xs font-black shadow-md">
                    Guardar Cambios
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
