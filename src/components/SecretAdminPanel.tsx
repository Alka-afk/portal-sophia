// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import React from "react";
import { AnimatePresence } from "motion/react";
import { doc } from "firebase/firestore";
import { motion } from "motion/react";
import { setDoc } from "firebase/firestore";
import { useApp } from "../context/AppContext";
import { deleteLetter, isLetterActive, saveLetter, setLetterRead, todayKey } from "../lib/cartas";
import { describeLastSeen, subscribeToDevices } from "../lib/devices";
import { celebrateWithHearts } from "../lib/effects";
import { db } from "../lib/firebase";
import { notify } from "../lib/toast";

/**
 * El PIN ya no está escrito en el código: solo se guarda su huella (SHA-256).
 * Para cambiarlo, calcula el SHA-256 de tu nuevo PIN y ponlo en la variable VITE_ADMIN_PIN_HASH.
 * IMPORTANTE: esto solo evita que se lea a simple vista. La protección real de las cartas debe hacerse
 * con reglas de seguridad de Firestore (ver LEEME), porque cualquier PIN del navegador puede saltarse.
 */
const PIN_HASH = (import.meta as any).env?.VITE_ADMIN_PIN_HASH || "73016c0b7329f7196f60263bdc1ed2cdd9b50f8d7e96e30499be3334d060a045";
async function sha256Hex(text: string) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const AppPublisher = React.lazy(() => import("./AppPublisher"));
const BackupPanel = React.lazy(() => import("./BackupPanel"));
const ErroresPanel = React.lazy(() => import("./ErroresPanel"));
const MenuPanel = React.lazy(() => import("./MenuPanel"));

export const SecretAdminPanel = ({ isOpen, onClose, messages }) => {
  const { openSurpriseMessage } = useApp(),
    i = React.useRef(null),
    [a, s] = React.useState(false),
    [o, l] = React.useState(""),
    [c, h] = React.useState(false),
    [d, p] = React.useState("dispositivos"),
    [g, y] = React.useState([]),
    [b, C] = React.useState(null),
    [B, w] = React.useState(todayKey()),
    [T, k] = React.useState(todayKey()),
    [A, N] = React.useState(""),
    [_, S] = React.useState(""),
    [I, R] = React.useState("Ale \u2764\uFE0F"),
    [H, L] = React.useState("\u{1F48C}"),
    [U, O] = React.useState("hearts"),
    [W, j] = React.useState(false),
    [X, te] = React.useState(null),
    ne = todayKey(),
    [, tick] = React.useState(0);
  // Refresca los "hace X min" mientras el panel está abierto en Actividad
  React.useEffect(() => {
    if (!isOpen || !a) return;
    const iv = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(iv);
  }, [isOpen, a]);
  React.useEffect(() => {
    if (isOpen && a) {
      const xe = subscribeToDevices((Se) => {
        y(Se);
      });
      return () => xe();
    }
  }, [isOpen, a]);
  const q = (xe) => {
      (xe.preventDefault(), sha256Hex(o.trim()).then((hex) => (hex === PIN_HASH ? (s(true), h(false)) : h(true))));
    },
    P = (xe) => {
      var Ie;
      C(xe.id);
      const Se = xe.startDate || xe.targetDate || todayKey(),
        Ve = xe.endDate || Se;
      (w(Se),
        k(Ve),
        N(xe.title),
        S(xe.message),
        R(xe.author || "Ale \u2764\uFE0F"),
        L(xe.emoji || "\u{1F48C}"),
        O(xe.celebrationType || "hearts"),
        (Ie = i.current) == null || Ie.scrollIntoView({ behavior: "smooth" }));
    },
    Z = () => {
      (C(null), w(todayKey()), k(todayKey()), N(""), S(""), R("Ale \u2764\uFE0F"), L("\u{1F48C}"), O("hearts"));
    },
    $ = async (xe) => {
      if ((xe.preventDefault(), !(!A.trim() || !_.trim() || !B))) {
        j(true);
        try {
          const Se = b ? messages.find((Ie) => Ie.id === b) : null;
          (await saveLetter({
            id: b || void 0,
            startDate: B,
            endDate: T && T >= B ? T : B,
            targetDate: B,
            title: A.trim(),
            message: _.trim(),
            author: I.trim() || "Ale \u2764\uFE0F",
            emoji: H,
            celebrationType: U,
            read: Se ? Se.read : false,
            createdAt: Se ? Se.createdAt : Date.now(),
          }),
            celebrateWithHearts(U));
          const Ve = !!b;
          (Z(),
            te(Ve ? "\xA1Carta actualizada con \xE9xito!" : "\xA1Carta guardada con \xE9xito en la nube!"),
            setTimeout(() => te(null), 3e3));
        } catch (Se) {
          (console.error("Error guardando mensaje secreto:", Se), notify("Error al guardar el mensaje en Firebase"));
        } finally {
          j(false);
        }
      }
    },
    pe = async (xe) => {
      if (window.confirm("\xBFSeguro que deseas eliminar esta carta programada?"))
        try {
          b === xe && Z();
          const ok = await deleteLetter(xe);
          te(ok ? "Carta eliminada 🗑️" : "Carta eliminada en este navegador (la nube se actualizará al reconectar)");
          setTimeout(() => te(null), 3e3);
        } catch (Se) {
          console.error("Error eliminando mensaje:", Se);
        }
    },
    Ce = async (xe) => {
      try {
        await setLetterRead(xe.id, !xe.read);
      } catch (Ie) {
        console.warn("Error alternando estado:", Ie);
      }
    };
  return isOpen ? (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className={`liquid-glass ${d === "apps" ? "max-w-4xl" : "max-w-2xl"} transition-[max-width] duration-300 w-full p-6 sm:p-8 space-y-6 text-left relative rounded-[36px] bg-[color:var(--b-white)]/95 backdrop-blur-3xl shadow-2xl border-2 border-[color:var(--o-indigo-200)] my-8 max-h-[90vh] overflow-y-auto`}
        >
          <button
            onClick={onClose}
            className="absolute top-5 right-5 w-8 h-8 rounded-full bg-[color:var(--b-white)]/80 text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-800)] hover:bg-[color:var(--b-white)] flex items-center justify-center transition-all cursor-pointer shadow-2xs border border-[color:var(--o-white)]"
          >
            <span className="material-symbols-outlined text-sm font-bold">close</span>
          </button>
          {a ? (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[color:var(--o-slate-200)]/80 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[var(--b-pink-300)] to-[var(--b-rose-200)] flex items-center justify-center text-2xl shadow-sm border border-[color:var(--o-white)]">
                    💌
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-[color:var(--t-slate-800)]">Panel Secreto de Novio</h2>
                    <p className="text-xs font-semibold text-[color:var(--t-slate-400)]">Actividad en vivo de Sophia y cartas sorpresa en la nube</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[color:var(--b-slate-100)] rounded-2xl border border-[color:var(--o-slate-200)]/60">
                  <button
                    type="button"
                    onClick={() => p("dispositivos")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1 ${d === "dispositivos" ? "bg-[color:var(--b-white)] text-[color:var(--t-x0284c7)] shadow-xs" : "text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-800)]"}`}
                  >
                    <span>📡 Actividad</span>
                    <span className="bg-[color:var(--b-sky-100)] text-[color:var(--t-x0284c7)] px-1.5 py-0.2 rounded-full text-[10px]">{g.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => p("cartas")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1 ${d === "cartas" ? "bg-[color:var(--b-white)] text-[color:var(--t-xec4899)] shadow-xs" : "text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-800)]"}`}
                  >
                    <span>💌 Cartas</span>
                    <span className="bg-[color:var(--b-pink-100)] text-[color:var(--t-xec4899)] px-1.5 py-0.2 rounded-full text-[10px]">{messages.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => p("apps")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1 ${d === "apps" ? "bg-[color:var(--b-white)] text-[color:var(--t-x9333ea)] shadow-xs" : "text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-800)]"}`}
                  >
                    <span>🧩 Apps</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => p("respaldos")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1 ${d === "respaldos" ? "bg-[color:var(--b-white)] text-[color:var(--t-x0284c7)] shadow-xs" : "text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-700)]"}`}
                  >
                    <span>🛟 Respaldos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => p("errores")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1 ${d === "errores" ? "bg-[color:var(--b-white)] text-[color:var(--t-rose-500)] shadow-xs" : "text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-700)]"}`}
                  >
                    <span>🐞 Errores</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => p("menu")}
                    data-admin-menu
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1 ${d === "menu" ? "bg-[color:var(--b-white)] text-[color:var(--t-x9333ea)] shadow-xs" : "text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-700)]"}`}
                  >
                    <span>🧭 Menú</span>
                  </button>
                </div>
              </div>
              {d === "cartas" && (
                <div className="space-y-5">
                  {X && (
                    <div className="p-3 bg-[color:var(--b-emerald-50)] border border-[color:var(--o-emerald-200)] rounded-2xl text-xs font-bold text-[color:var(--t-emerald-700)] flex items-center gap-2 animate-fadeIn">
                      <span className="material-symbols-outlined text-sm">check_circle</span>
                      <span>{X}</span>
                    </div>
                  )}
                  <form
                    ref={i}
                    onSubmit={$}
                    className={`space-y-4 p-4 sm:p-5 rounded-3xl border transition-all ${b ? "bg-[color:var(--b-amber-50)]/50 border-[color:var(--o-amber-200)] shadow-md" : "bg-[color:var(--b-white)]/70 border-[color:var(--o-white)] shadow-2xs"}`}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-bold text-[color:var(--t-slate-700)] flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-base text-[color:var(--t-xec4899)]">{b ? "edit" : "edit_note"}</span>
                        <span>{b ? "Editando Carta Guardada" : "Escribir Nueva Carta Sorpresa"}</span>
                      </h3>
                      {b && (
                        <button
                          type="button"
                          onClick={Z}
                          className="text-xs font-bold text-[color:var(--t-slate-400)] hover:text-[color:var(--t-slate-600)] px-2 py-1 rounded-lg bg-[color:var(--b-white)] border border-[color:var(--o-slate-200)] cursor-pointer"
                        >
                          Cancelar Edición ✖
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-[color:var(--t-slate-500)] block mb-1">📅 Fecha de Inicio</label>
                        <input
                          type="date"
                          required
                          value={B}
                          onChange={(xe) => {
                            (w(xe.target.value), T < xe.target.value && k(xe.target.value));
                          }}
                          className="w-full liquid-glass-input px-3 py-2 rounded-xl text-xs font-bold text-[color:var(--t-slate-700)]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[color:var(--t-slate-500)] block mb-1">
                          📅 Fecha de Fin (opcional / varios días)
                        </label>
                        <input
                          type="date"
                          required
                          min={B}
                          value={T}
                          onChange={(xe) => k(xe.target.value)}
                          className="w-full liquid-glass-input px-3 py-2 rounded-xl text-xs font-bold text-[color:var(--t-slate-700)]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-bold text-[color:var(--t-slate-500)] block mb-1">🏷️ Título de la Carta</label>
                        <input
                          type="text"
                          required
                          value={A}
                          onChange={(xe) => N(xe.target.value)}
                          placeholder="Ej: ¡Muchos éxitos en tu semana de parciales! 🩺🌸"
                          className="w-full liquid-glass-input px-3 py-2 rounded-xl text-xs font-bold text-[color:var(--t-slate-700)]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[color:var(--t-slate-500)] block mb-1">✍️ Firma / Autor</label>
                        <input
                          type="text"
                          value={I}
                          onChange={(xe) => R(xe.target.value)}
                          placeholder="Ale ❤️"
                          className="w-full liquid-glass-input px-3 py-2 rounded-xl text-xs font-bold text-[color:var(--t-slate-700)]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-[color:var(--t-slate-500)] block mb-1">💌 Contenido del Mensaje</label>
                      <textarea
                        required
                        rows={4}
                        value={_}
                        onChange={(xe) => S(xe.target.value)}
                        placeholder="Escribe todo lo que quieras decirle a Sophia aquí..."
                        className="w-full liquid-glass-input p-3 rounded-2xl text-xs font-medium text-[color:var(--t-slate-700)] resize-none leading-relaxed"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-[color:var(--t-slate-500)] block mb-1">🌸 Ícono Principal</label>
                        <select
                          value={H}
                          onChange={(xe) => L(xe.target.value)}
                          className="w-full liquid-glass-input px-3 py-2 rounded-xl text-xs font-bold text-[color:var(--t-slate-700)]"
                        >
                          <option value="💌">💌 Carta de Amor</option>
                          <option value="🌸">🌸 Flor / Cariño</option>
                          <option value="🩺">🩺 Medicina / Examen</option>
                          <option value="🎂">🎂 Cumpleaños</option>
                          <option value="💖">💖 Corazón Brillante</option>
                          <option value="✨">✨ Motivación Mágica</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[color:var(--t-slate-500)] block mb-1">🎉 Efecto de Animación</label>
                        <select
                          value={U}
                          onChange={(xe) => O(xe.target.value)}
                          className="w-full liquid-glass-input px-3 py-2 rounded-xl text-xs font-bold text-[color:var(--t-slate-700)]"
                        >
                          <option value="hearts">💖 Lluvia Suave de Corazones</option>
                          <option value="flowers">🌸 Flores Pastel</option>
                          <option value="stars">✨ Estrellas Doradas</option>
                          <option value="confetti">🎉 Confeti Multicolor</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={W}
                        className={`w-full py-3 rounded-full text-white font-black text-xs shadow-md cursor-pointer hover:scale-102 transition-all flex items-center justify-center gap-2 border border-[color:var(--o-white)]/60 disabled:opacity-50 ${b ? "bg-gradient-to-r from-[var(--b-amber-400)] via-[var(--b-orange-400)] to-[var(--b-pink-500)] hover:from-[var(--b-amber-500)] hover:to-[var(--b-pink-600)] shadow-orange-400/25" : "bg-gradient-to-r from-[var(--b-pink-400)] via-[var(--b-rose-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-pink-500)] hover:to-[var(--b-indigo-500)] shadow-pink-400/25"}`}
                      >
                        <span className="material-symbols-outlined text-sm">{b ? "save" : "cloud_upload"}</span>
                        <span>
                          {W
                            ? "Guardando cambios..."
                            : b
                              ? "Actualizar Carta \u{1F4BE}"
                              : "Guardar Carta en la Nube \u2601\uFE0F"}
                        </span>
                      </button>
                      {b && (
                        <button
                          type="button"
                          onClick={Z}
                          className="px-4 py-3 rounded-full bg-[color:var(--b-slate-100)] hover:bg-[color:var(--b-slate-200)] text-[color:var(--t-slate-600)] font-bold text-xs cursor-pointer border border-[color:var(--o-slate-200)]"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </form>
                  <div className="space-y-3">
                    <h3 className="font-display text-sm font-bold text-[color:var(--t-slate-700)] flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-base text-[color:var(--t-x0284c7)]">mark_email_read</span>
                        <span>Tus Cartas Guardadas ({messages.length})</span>
                      </span>
                      <span className="text-[11px] font-semibold text-[color:var(--t-slate-400)]">
                        {"Fecha Hoy: "}
                        {ne}
                      </span>
                    </h3>
                    {messages.length === 0 ? (
                      <div className="text-center py-6 bg-[color:var(--b-white)]/50 rounded-2xl border border-[color:var(--o-white)] text-xs font-semibold text-[color:var(--t-slate-400)]">
                        No tienes cartas programadas aún. ¡Escribe la primera arriba! 🌸
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-60 overflow-y-auto no-scrollbar">
                        {messages.map((xe) => {
                          const Se = isLetterActive(xe, ne),
                            Ve = xe.startDate || xe.targetDate || "",
                            Ie = xe.endDate || Ve,
                            Pe = Ve > ne,
                            nt = Ve !== Ie;
                          return (
                            <div
                              className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${b === xe.id ? "bg-[color:var(--b-amber-50)]/70 border-[color:var(--o-amber-300)] ring-2 ring-[color:var(--o-amber-300)] shadow-md" : "bg-[color:var(--b-white)]/80 border-[color:var(--o-white)] shadow-2xs"}`}
                              key={xe.id}
                            >
                              <div className="flex items-center gap-3 overflow-hidden">
                                <span className="text-2xl flex-shrink-0">{xe.emoji}</span>
                                <div className="truncate">
                                  <div className="font-bold text-[color:var(--t-slate-800)] truncate">{xe.title}</div>
                                  <div className="text-[10px] font-semibold text-[color:var(--t-slate-400)] flex items-center gap-2 mt-0.5">
                                    <span>
                                      {"📅 "}
                                      {nt ? `${Ve} \u2794 ${Ie}` : Ve}
                                    </span>
                                    <span>•</span>
                                    <span>
                                      {"De: "}
                                      {xe.author}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
                                {xe.read ? (
                                  <button
                                    type="button"
                                    onClick={() => Ce(xe)}
                                    className="px-2.5 py-1 rounded-full bg-[color:var(--b-emerald-50)] text-[color:var(--t-emerald-600)] font-extrabold text-[10px] border border-[color:var(--o-emerald-200)] flex items-center gap-1 shadow-2xs cursor-pointer hover:bg-[color:var(--b-emerald-100)]"
                                    title={`Le\xEDdo el ${xe.readAt ? new Date(xe.readAt).toLocaleString() : ""}. Clic para alternar.`}
                                  >
                                    <span className="material-symbols-outlined text-xs">done_all</span>
                                    <span>Leído ✅</span>
                                  </button>
                                ) : Se ? (
                                  <span className="px-2.5 py-1 rounded-full bg-[color:var(--b-pink-50)] text-[color:var(--t-xec4899)] font-extrabold text-[10px] border border-[color:var(--o-pink-200)] animate-pulse">
                                    📬 Activo Hoy
                                  </span>
                                ) : Pe ? (
                                  <span className="px-2.5 py-1 rounded-full bg-[color:var(--b-sky-50)] text-[color:var(--t-sky-600)] font-extrabold text-[10px] border border-[color:var(--o-sky-200)]">
                                    ⏳ Programado
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-full bg-[color:var(--b-slate-100)] text-[color:var(--t-slate-500)] font-bold text-[10px]">
                                    📁 Pasado
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => P(xe)}
                                  className="w-7 h-7 rounded-full bg-[color:var(--b-amber-50)] hover:bg-[color:var(--b-amber-100)] text-[color:var(--t-amber-600)] flex items-center justify-center transition-colors cursor-pointer border border-[color:var(--o-amber-200)]"
                                  title="Editar carta"
                                >
                                  <span className="material-symbols-outlined text-xs font-bold">edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    (openSurpriseMessage(xe), onClose());
                                  }}
                                  className="w-7 h-7 rounded-full bg-[color:var(--b-sky-50)] hover:bg-[color:var(--b-sky-100)] text-[color:var(--t-x0284c7)] flex items-center justify-center transition-colors cursor-pointer border border-[color:var(--o-sky-200)]"
                                  title="Previsualizar carta en vivo"
                                >
                                  <span className="material-symbols-outlined text-xs font-bold">visibility</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => pe(xe.id)}
                                  className="w-7 h-7 rounded-full bg-[color:var(--b-rose-50)] hover:bg-[color:var(--b-rose-100)] text-[color:var(--t-rose-500)] flex items-center justify-center transition-colors cursor-pointer border border-[color:var(--o-rose-200)]"
                                  title="Eliminar carta"
                                >
                                  <span className="material-symbols-outlined text-xs font-bold">delete</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
              {d === "respaldos" && (
                <React.Suspense fallback={<p className="text-sm font-semibold text-[color:var(--t-slate-500)]">Cargando…</p>}>
                  <BackupPanel />
                </React.Suspense>
              )}
              {d === "menu" && (
                <React.Suspense fallback={<p className="text-sm font-semibold text-[color:var(--t-slate-500)]">Cargando…</p>}>
                  <MenuPanel />
                </React.Suspense>
              )}
              {d === "errores" && (
                <React.Suspense fallback={<p className="text-sm font-semibold text-[color:var(--t-slate-500)]">Cargando…</p>}>
                  <ErroresPanel pin={o} />
                </React.Suspense>
              )}
              {d === "apps" && (
                <React.Suspense fallback={<p className="text-sm font-semibold text-[color:var(--t-slate-500)]">Cargando…</p>}>
                  <AppPublisher onClose={onClose} />
                </React.Suspense>
              )}
              {d === "dispositivos" && (
                <div className="space-y-4">
                  {(() => {
                    const online = g.filter((x) => describeLastSeen(x.lastSeen).isOnline).length;
                    const last = g.reduce((m, x) => Math.max(m, x.lastSeen || 0), 0);
                    const TAB_NAMES = { hub: "Hub Central", horario: "Horario", calculadora: "Calculadora de notas", cinnabot: "Cinnabot", biblioteca: "Biblioteca", apuntes: "Apuntes", perfil: "Mi Perfil" };
                    const current = g.find((x) => describeLastSeen(x.lastSeen).isOnline);
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className={`rounded-2xl p-3.5 border ${online ? "bg-emerald-400/15 border-emerald-400/40" : "bg-slate-400/10 border-slate-400/25"}`}>
                          <p className="text-[10px] font-black uppercase tracking-wider opacity-60">Estado</p>
                          <p className="text-sm font-extrabold flex items-center gap-1.5 mt-0.5">
                            <span className={`h-2 w-2 rounded-full ${online ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
                            {online ? "En línea ahora" : "Sin conexión"}
                          </p>
                        </div>
                        <div className="rounded-2xl p-3.5 border bg-sky-400/10 border-sky-400/30">
                          <p className="text-[10px] font-black uppercase tracking-wider opacity-60">{current ? "Está en" : "Última actividad"}</p>
                          <p className="text-sm font-extrabold mt-0.5 truncate">{current ? TAB_NAMES[current.currentTab] || current.currentTab : last ? describeLastSeen(last).text : "—"}</p>
                        </div>
                        <div className="rounded-2xl p-3.5 border bg-pink-400/10 border-pink-400/30">
                          <p className="text-[10px] font-black uppercase tracking-wider opacity-60">Dispositivos</p>
                          <p className="text-sm font-extrabold mt-0.5">{g.length} {g.length === 1 ? "registrado" : "registrados"}</p>
                        </div>
                      </div>
                    );
                  })()}
                  <p className="text-[11px] font-semibold text-[color:var(--t-slate-500)] px-1">
                    Se actualiza en vivo. Sophia ve un indicador verde «Actividad compartida» mientras esto está activo y puede apagarlo en su perfil.
                  </p>
                  {g.length === 0 ? (
                    <div className="text-center py-8 bg-[color:var(--b-white)]/50 rounded-2xl border border-[color:var(--o-white)] text-xs font-semibold text-[color:var(--t-slate-400)]">
                      Aún no hay actividad. Aparecerá en cuanto Sophia abra el portal con la actividad compartida activada (puede que la haya apagado en su perfil).
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-80 overflow-y-auto no-scrollbar">
                      {g.map((xe) => {
                        const { text, isOnline } = describeLastSeen(xe.lastSeen);
                        return (
                          <div
                            className={`p-4 rounded-2xl border transition-all text-xs space-y-2 ${isOnline ? "bg-[color:var(--b-emerald-50)]/50 border-[color:var(--o-emerald-200)] shadow-sm" : "bg-[color:var(--b-white)]/80 border-[color:var(--o-white)] shadow-2xs"}`}
                            key={xe.deviceId}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-lg">{xe.deviceType === "mobile" ? "\u{1F4F1}" : "\u{1F4BB}"}</span>
                                <div>
                                  <div className="font-bold text-[color:var(--t-slate-800)]">{xe.deviceName}</div>
                                  <div className="text-[10px] font-semibold text-[color:var(--t-slate-400)]">
                                    {"Pantalla: "}
                                    {xe.screenSize}
                                    {" • Zona: "}
                                    {xe.timezone}
                                  </div>
                                </div>
                              </div>
                              <div className="text-right">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-black text-[10px] ${isOnline ? "bg-[color:var(--b-emerald-100)] text-[color:var(--t-emerald-700)] animate-pulse border border-[color:var(--o-emerald-300)]" : "bg-[color:var(--b-slate-100)] text-[color:var(--t-slate-600)]"}`}
                                >
                                  {text}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[color:var(--o-slate-100)] text-[color:var(--t-slate-500)]">
                              <span>
                                {"📑 Sección: "}
                                <b>{String(xe.currentTab || "").toUpperCase()}</b>
                              </span>
                              <span>
                                {"🔢 Visitas totales: "}
                                <b>{xe.visitsCount}</b>
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              <div className="p-3 rounded-2xl bg-[color:var(--b-indigo-50)]/60 border border-[color:var(--o-indigo-100)] text-[11px] font-semibold text-[color:var(--t-indigo-700)] text-center">
                {"💡 "}
                <b>Accesos rápidos para abrir este panel:</b>
                {" Presiona "}
                <kbd className="px-1.5 py-0.5 bg-[color:var(--b-white)] rounded border border-[color:var(--o-indigo-200)] font-mono text-[10px]">
                  Ctrl + Shift + S
                </kbd>
                {" o en la consola escribe "}
                <code className="font-mono text-[10px] font-bold">novio()</code>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 space-y-5 max-w-sm mx-auto">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[var(--b-indigo-200)] to-[var(--b-sky-200)] mx-auto flex items-center justify-center text-3xl shadow-md float-animation border border-[color:var(--o-white)]">
                🔐
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-[color:var(--t-slate-800)]">Panel Secreto de Novio</h2>
                <p className="text-xs font-semibold text-[color:var(--t-slate-400)] mt-1">
                  Ingresa tu PIN para programar cartas y ver la actividad de Sophia
                </p>
              </div>
              <form onSubmit={q} className="space-y-3">
                <input
                  type="password"
                  value={o}
                  onChange={(xe) => l(xe.target.value)}
                  placeholder="PIN Secreto"
                  autoFocus
                  className="w-full text-center tracking-widest text-lg font-bold liquid-glass-input py-2.5 rounded-2xl"
                />
                {c && <p className="text-xs font-bold text-[color:var(--t-rose-500)] animate-shake">PIN incorrecto. Intenta nuevamente.</p>}
                <button
                  type="submit"
                  className="w-full py-3 rounded-full bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-500)] text-white font-black text-xs shadow-md cursor-pointer hover:scale-102 transition-all border border-[color:var(--o-white)]/60"
                >
                  Desbloquear Panel 🔓
                </button>
              </form>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  ) : null;
};
