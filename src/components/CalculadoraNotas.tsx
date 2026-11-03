// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import React from "react";
import { AnimatePresence } from "motion/react";
import { collection } from "firebase/firestore";
import { motion } from "motion/react";
import { onSnapshot } from "firebase/firestore";
import { EvaluacionRow } from "./EvaluacionRow";
import { SemestreHtmlView } from "./SemestreHtmlView";
import {
  DEFAULT_EVALS,
  PROFILE_EMOJIS,
  createProfile,
  deleteCustomEvaluation,
  deleteCustomRamo,
  fetchAllPromedioData,
  promedioDb,
  saveCustomEvaluation,
  saveCustomRamo,
  saveEvaluation,
  saveEvaluationOrder,
} from "../lib/promedioFirebase";

export const CalculadoraNotas = () => {
  const [t14, e] = React.useState(false),
    [n, r] = React.useState([]),
    [i, a] = React.useState(() => localStorage.getItem("currentProfileId") || null),
    [s, o] = React.useState([]),
    [l, c] = React.useState([]),
    [h, d] = React.useState([]),
    [p, g] = React.useState([]),
    [y, b] = React.useState([]),
    [C, B] = React.useState([]),
    [w, T] = React.useState(null),
    [k, A] = React.useState(false),
    [N, _] = React.useState(false),
    [S, I] = React.useState(false),
    [R, H] = React.useState(null),
    [L, U] = React.useState(""),
    [O, W] = React.useState(PROFILE_EMOJIS[0]),
    [j, X] = React.useState(false),
    [te, ne] = React.useState(""),
    [q, P] = React.useState(""),
    [Z, $] = React.useState(""),
    [pe, Ce] = React.useState(false),
    [xe, Se] = React.useState(null),
    [Ve, Ie] = React.useState(false),
    Pe = React.useCallback((Ae) => {
      (T(Ae),
        setTimeout(() => {
          T((ae) => (ae === Ae ? null : ae));
        }, 2500));
    }, []),
    nt = React.useCallback(async () => {
      Ie(true);
      try {
        Pe("\u{1F504} Sincronizando con Firestore...");
        const Ae = await fetchAllPromedioData();
        if (
          (r(Ae.perfiles),
          o(Ae.evaluaciones),
          c(Ae.customEvals),
          d(Ae.hiddenEvals),
          g(Ae.customRamos),
          b(Ae.hiddenRamos),
          B(Ae.ordenEvals),
          Ce(true),
          Ae.perfiles.length > 0)
        ) {
          const ae = localStorage.getItem("currentProfileId"),
            Te = Ae.perfiles.find((He) => He.id === ae),
            Fe = Te ? Te.id : Ae.perfiles[0].id;
          (a(Fe), localStorage.setItem("currentProfileId", Fe));
          const Be = Ae.perfiles.find((He) => He.id === Fe);
          Pe(
            `\u2705 \xA1Conectado! Perfil: ${(Be == null ? void 0 : Be.nombre) || ""} ${(Be == null ? void 0 : Be.emoji) || ""}`,
          );
        } else Pe("\u26A0\uFE0F Conectado, pero a\xFAn no hay perfiles en la base de datos");
      } catch (Ae) {
        (console.error("Error en sincronizaci\xF3n manual:", Ae),
          Pe(`\u274C Error al conectar: ${(Ae == null ? void 0 : Ae.message) || "Error"}`),
          Se((Ae == null ? void 0 : Ae.message) || "Error desconocido"));
      } finally {
        Ie(false);
      }
    }, [Pe]);
  (React.useEffect(() => {
    nt();
  }, [nt]),
    React.useEffect(() => {
      Se(null);
      const Ae = onSnapshot(
          collection(promedioDb, "perfiles"),
          (me) => {
            Ce(true);
            const ke = me.docs.map((fe) => ({
              id: fe.id,
              nombre: fe.data().nombre || "Sin nombre",
              emoji: fe.data().emoji || "\u{1F338}",
              createdAt: fe.data().createdAt || 0,
            }));
            (ke.sort((fe, se) => (fe.createdAt || 0) - (se.createdAt || 0)), r(ke));
            const Ge = localStorage.getItem("currentProfileId");
            if (ke.length > 0) {
              const fe = ke.find((se) => se.id === Ge);
              if (fe) a(fe.id);
              else {
                const se = ke[0].id;
                (a(se), localStorage.setItem("currentProfileId", se));
              }
            }
          },
          (me) => {
            (console.error("Error al escuchar perfiles de Firestore:", me), Se(me.message), Ce(false));
          },
        ),
        ae = onSnapshot(
          collection(promedioDb, "evaluaciones"),
          (me) => {
            o(
              me.docs.map((ke) => ({
                id: ke.id,
                profileId: ke.data().profileId,
                materia: ke.data().materia,
                titulo: ke.data().titulo,
                calificacion:
                  ke.data().calificacion !== void 0 && ke.data().calificacion !== null ? Number(ke.data().calificacion) : null,
                peso: Number(ke.data().peso ?? 0),
              })),
            );
          },
          (me) => console.error("Error al escuchar evaluaciones:", me),
        ),
        Te = onSnapshot(
          collection(promedioDb, "custom_evals"),
          (me) => {
            c(
              me.docs.map((ke) => ({
                id: ke.id,
                profileId: ke.data().profileId,
                materia: ke.data().materia,
                titulo: ke.data().titulo,
                pesoPorDefecto: Number(ke.data().pesoPorDefecto ?? 0),
                createdAt: ke.data().createdAt,
              })),
            );
          },
          (me) => console.error("Error al escuchar custom_evals:", me),
        ),
        Fe = onSnapshot(
          collection(promedioDb, "hidden_evals"),
          (me) => {
            d(
              me.docs.map((ke) => ({
                id: ke.id,
                profileId: ke.data().profileId,
                materia: ke.data().materia,
                titulo: ke.data().titulo,
              })),
            );
          },
          (me) => console.error("Error al escuchar hidden_evals:", me),
        ),
        Be = onSnapshot(
          collection(promedioDb, "custom_ramos"),
          (me) => {
            g(
              me.docs.map((ke) => ({
                id: ke.id,
                profileId: ke.data().profileId,
                nombre: ke.data().nombre,
                createdAt: ke.data().createdAt,
              })),
            );
          },
          (me) => console.error("Error al escuchar custom_ramos:", me),
        ),
        He = onSnapshot(
          collection(promedioDb, "hidden_ramos"),
          (me) => {
            b(me.docs.map((ke) => ({ id: ke.id, profileId: ke.data().profileId, materia: ke.data().materia })));
          },
          (me) => console.error("Error al escuchar hidden_ramos:", me),
        ),
        F = onSnapshot(
          collection(promedioDb, "orden_evaluaciones"),
          (me) => {
            B(
              me.docs.map((ke) => ({
                id: ke.id,
                profileId: ke.data().profileId,
                materia: ke.data().materia,
                titulo: ke.data().titulo,
                orden: Number(ke.data().orden ?? 0),
              })),
            );
          },
          (me) => console.error("Error al escuchar orden_evaluaciones:", me),
        );
      return () => {
        (Ae(), ae(), Te(), Fe(), Be(), He(), F());
      };
    }, []));
  const xt = (Ae) => {
      (a(Ae), localStorage.setItem("currentProfileId", Ae), A(false), Pe("Perfil seleccionado \u{1F338}"));
    },
    kt = async (Ae) => {
      if ((Ae.preventDefault(), !!L.trim()))
        try {
          const ae = await createProfile(L, O);
          (a(ae),
            localStorage.setItem("currentProfileId", ae),
            U(""),
            X(false),
            A(false),
            Pe("\xA1Nuevo perfil creado! \u{1F380}"));
        } catch (ae) {
          (console.error("Error creating profile:", ae), Pe("Error al crear perfil"));
        }
    },
    V = async (Ae) => {
      if ((Ae.preventDefault(), !(!i || !te.trim())))
        try {
          (await saveCustomRamo(i, te), ne(""), _(false), Pe("\u{1F4DA} Ramo creado"));
        } catch (ae) {
          (console.error("Error adding ramo:", ae), Pe("Error al crear ramo"));
        }
    },
    he = async (Ae, ae) => {
      if (!i) return;
      const Te = `\xBFEliminar "${Ae}" y todas sus notas de tu perfil?`;
      if (window.confirm(Te))
        try {
          (await deleteCustomRamo(i, Ae, ae),
            Pe(ae ? "\u{1F5D1}\uFE0F Ramo eliminado" : "\u{1F5D1}\uFE0F Ramo ocultado de tu perfil"));
        } catch (Fe) {
          console.error("Error deleting ramo:", Fe);
        }
    },
    de = async (Ae) => {
      if ((Ae.preventDefault(), !i || !R || !q.trim())) return;
      const ae = parseFloat(Z);
      if (!(isNaN(ae) || ae < 0))
        try {
          (await saveCustomEvaluation(i, R, q, ae), P(""), $(""), I(false), Pe("\u2728 Evaluaci\xF3n agregada"));
        } catch (Te) {
          console.error("Error adding evaluation:", Te);
        }
    },
    ye = async (Ae, ae, Te) => {
      if (i)
        try {
          (await deleteCustomEvaluation(i, Ae, ae, Te),
            Pe(Te ? "\u{1F5D1}\uFE0F Evaluaci\xF3n eliminada" : "\u{1F5D1}\uFE0F Evaluaci\xF3n eliminada de tu perfil"));
        } catch (Fe) {
          console.error("Error deleting eval:", Fe);
        }
    },
    ce = async (Ae, ae, Te, Fe) => {
      if (!i || Fe < 0 || Fe >= ae.length) return;
      const Be = [...ae],
        [He] = Be.splice(Te, 1);
      Be.splice(Fe, 0, He);
      try {
        await Promise.all(Be.map((F, me) => saveEvaluationOrder(i, Ae, F.titulo, me)));
      } catch (F) {
        console.error("Error moving eval:", F);
      }
    },
    Ee = async (Ae, ae, Te, Fe) => {
      if (!i) return;
      const Be = Te.trim() === "" ? null : parseFloat(Te),
        He = Be !== null && !isNaN(Be) ? Math.min(5, Math.max(0, Be)) : null,
        F = Fe.trim() === "" ? 0 : parseFloat(Fe),
        me = isNaN(F) ? 0 : Math.max(0, F);
      try {
        await saveEvaluation(i, Ae, ae, He, me);
      } catch (ke) {
        console.error("Error saving grade:", ke);
      }
    },
    $e = React.useMemo(() => {
      if (!i) return [];
      const Ae = y.filter((me) => me.profileId === i).map((me) => me.materia),
        ae = p.filter((me) => me.profileId === i),
        Te = l.filter((me) => me.profileId === i),
        Fe = s.filter((me) => me.profileId === i),
        Be = h.filter((me) => me.profileId === i),
        He = C.filter((me) => me.profileId === i),
        F = {};
      return (
        Object.keys(DEFAULT_EVALS).forEach((me) => {
          Ae.includes(me) || (F[me] = DEFAULT_EVALS[me]);
        }),
        ae.forEach((me) => {
          F[me.nombre] = [];
        }),
        Object.keys(F).map((me) => {
          const ke = ae.some((Xe) => Xe.nombre === me),
            fe = (F[me] || []).filter((Xe) => !Be.some((Bt) => Bt.materia === me && Bt.titulo === Xe.titulo)),
            se = Te.filter((Xe) => Xe.materia === me)
              .sort((Xe, Bt) => (Xe.createdAt || 0) - (Bt.createdAt || 0))
              .map((Xe) => ({ titulo: Xe.titulo, pesoPorDefecto: Xe.pesoPorDefecto, isCustom: true })),
            we = [...fe.map((Xe) => ({ ...Xe, isCustom: false })), ...se].map((Xe, Bt) => {
              const bt = He.find((ue) => ue.materia === me && ue.titulo === Xe.titulo),
                et = bt !== void 0 ? bt.orden : Bt,
                It = Fe.find((ue) => ue.materia === me && ue.titulo === Xe.titulo),
                Xt =
                  (It == null ? void 0 : It.calificacion) !== null && (It == null ? void 0 : It.calificacion) !== void 0
                    ? It.calificacion
                    : null,
                xn =
                  (It == null ? void 0 : It.peso) !== void 0 && (It == null ? void 0 : It.peso) !== null
                    ? It.peso
                    : Xe.pesoPorDefecto,
                tr = `${i}_${me}_${Xe.titulo}`.replace(/[\s\/\\'"]/g, "_");
              return {
                titulo: Xe.titulo,
                pesoPorDefecto: Xe.pesoPorDefecto,
                isCustom: Xe.isCustom,
                calificacion: Xt,
                pesoActual: xn,
                _orden: et,
                docId: tr,
              };
            });
          we.sort((Xe, Bt) => Xe._orden - Bt._orden);
          let Me = 0,
            je = 0,
            Je = 0;
          we.forEach((Xe) => {
            if (((Je += Xe.pesoActual), Xe.calificacion !== null && Xe.calificacion !== void 0 && !isNaN(Xe.calificacion))) {
              const Bt = Xe.calificacion * (Xe.pesoActual / 100);
              ((Me += Xe.pesoActual), (je += Bt));
            }
          });
          const ht = Me > 0 ? je / (Me / 100) : 0;
          return {
            materia: me,
            isCustom: ke,
            evaluaciones: we,
            pesoTotalMateria: Je,
            pesoTotalEvaluado: Me,
            notaFinalAcumulada: je,
            promedioAcumulado: ht,
          };
        })
      );
    }, [i, y, p, l, s, h, C]),
    st = React.useMemo(() => n.find((Ae) => Ae.id === i) || null, [n, i]);
  return t14 ? (
    <SemestreHtmlView onBack={() => e(false)} />
  ) : (
    <div className="w-full space-y-6">
      <AnimatePresence>
        {w && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[color:var(--b-x1e293b)] text-[color:var(--t-xe0f2fe)] font-bold text-xs sm:text-sm shadow-xl flex items-center gap-2 border border-[color:var(--o-x38bdf8)]/40"
          >
            <span>{w}</span>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="liquid-glass p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => A(true)}
            className="px-3.5 py-1.5 rounded-full glass-pill-btn text-[color:var(--t-xec4899)] text-xs font-black transition-all flex items-center gap-2 cursor-pointer shadow-2xs"
            title="Cambiar o crear perfil"
          >
            <span className="text-base">{(st == null ? void 0 : st.emoji) || "\u{1F464}"}</span>
            <span className="text-[color:var(--t-slate-700)]">{(st == null ? void 0 : st.nombre) || "Seleccionar Perfil"}</span>
            <span className="text-[10px] bg-[color:var(--b-pink-50)] text-[color:var(--t-xec4899)] px-2 py-0.5 rounded-full border border-[color:var(--o-pink-200)]/60 font-bold">
              Cambiar
            </span>
          </button>
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[color:var(--b-sky-50)]/80 border border-[color:var(--o-sky-200)]/60 text-[11px] font-bold text-[color:var(--t-sky-700)] shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-[color:var(--b-x10b981)] animate-pulse" />
            <span>Firestore Sync Activo</span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={nt}
            disabled={Ve}
            title="Forzar actualización y sincronización con Firebase"
            className="px-4 py-2 rounded-full glass-pill-btn text-[color:var(--t-x0284c7)] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span className={`material-symbols-outlined text-sm ${Ve ? "animate-spin" : ""}`}>sync</span>
            <span>{Ve ? "Sincronizando..." : "Sincronizar BD"}</span>
          </button>
          <button
            onClick={() => _(true)}
            className="px-4 py-2 rounded-full bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white text-xs font-extrabold transition-all flex items-center gap-1.5 shadow-md shadow-sky-400/25 cursor-pointer border border-[color:var(--o-white)]/60"
          >
            <span className="material-symbols-outlined text-sm">add_circle</span>
            <span>Nuevo Ramo</span>
          </button>
          <button
            onClick={() => e(true)}
            title="Abrir vista interactiva de semestre.html"
            className="px-4 py-2 rounded-full glass-pill-btn text-[color:var(--t-purple-600)] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">description</span>
            <span>Ver semestre.html 🌸</span>
          </button>
        </div>
      </div>
      {!i && (
        <div className="liquid-glass p-8 text-center space-y-4 max-w-md mx-auto">
          <span className="text-4xl">👤</span>
          <h3 className="font-display text-lg font-bold text-[color:var(--t-slate-700)]">Selecciona o crea un perfil para ver tus notas</h3>
          <button
            onClick={() => A(true)}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] text-white font-black text-xs shadow-md hover:scale-103 transition-all cursor-pointer border border-[color:var(--o-white)]/60"
          >
            Abrir Perfiles
          </button>
        </div>
      )}
      {i && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {$e.map((Ae) => {
            const {
              materia,
              isCustom,
              evaluaciones,
              pesoTotalMateria,
              pesoTotalEvaluado,
              notaFinalAcumulada,
              promedioAcumulado,
            } = Ae;
            return (
              <div
                className="liquid-glass p-6 flex flex-col justify-between space-y-4 relative hover:-translate-y-1 transition-all"
                key={materia}
              >
                <div className="flex items-center justify-between border-b-3 border-dashed border-[color:var(--o-xe0f2fe)] pb-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-black text-[color:var(--t-x38bdf8)] tracking-tight flex items-center gap-2">
                      <span>{materia}</span>
                      {isCustom && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] border border-[color:var(--o-xfbcfe8)]">
                          custom
                        </span>
                      )}
                    </h2>
                  </div>
                  <button
                    onClick={() => he(materia, isCustom)}
                    title="Eliminar ramo de mi perfil"
                    className="w-7 h-7 rounded-full border-2 border-[color:var(--o-xfbcfe8)] text-[color:var(--t-xf472b6)] hover:bg-[color:var(--b-xfdf2f8)] hover:scale-115 flex items-center justify-center font-black text-xs transition-all cursor-pointer shadow-xs"
                  >
                    ✕
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="text-[color:var(--t-x7dd3fc)] border-b-2 border-[color:var(--o-xe0f2fe)] font-black text-[11px]">
                        <th className="py-2 px-1 w-6" />
                        <th className="py-2 px-1">Evaluación</th>
                        <th className="py-2 px-1 text-center w-16">Nota</th>
                        <th className="py-2 px-1 text-center w-20">Peso</th>
                        <th className="py-2 px-1 text-center w-16">Pond.</th>
                        <th className="py-2 px-1 text-center w-6" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--o-xe0f2fe)]/60">
                      {evaluaciones.map((ke, Ge) => (
                        <EvaluacionRow
                          ev={ke}
                          materia={materia}
                          index={Ge}
                          totalEvals={evaluaciones.length}
                          onMove={(fe, se) => ce(materia, evaluaciones, fe, se)}
                          onDelete={() => ye(materia, ke.titulo, ke.isCustom)}
                          onSave={(fe, se) => Ee(materia, ke.titulo, fe, se)}
                          key={`${materia}_${ke.titulo}_${ke.docId}`}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="bg-[color:var(--b-xfdf2f8)] border-2 border-dashed border-[color:var(--o-xfbcfe8)] rounded-2xl p-4 text-xs font-black text-[color:var(--t-xf472b6)] space-y-1.5">
                  <div className="flex justify-between items-center text-[11px] opacity-80">
                    <span>Total config.</span>
                    <span className={`font-black ${pesoTotalMateria !== 100 ? "text-[color:var(--t-xff758f)]" : "inherit"}`}>
                      {pesoTotalMateria}%
                    </span>
                  </div>
                  <div className="flex justify-between items-center pb-2 border-b-2 border-dashed border-[color:var(--o-xfbcfe8)]">
                    <span>EVALUADO</span>
                    <span className="font-black">{pesoTotalEvaluado}%</span>
                  </div>
                  <div className="flex justify-between items-center pt-1">
                    <span className="text-[color:var(--t-x5a7184)] font-bold">Nota Final Acumulada</span>
                    <span className="font-black text-sm text-[color:var(--t-xf472b6)]">{notaFinalAcumulada.toFixed(3)}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm pt-1">
                    <span>PROMEDIO ACTUAL</span>
                    <span className="text-base font-black text-[color:var(--t-xf472b6)]">{promedioAcumulado.toFixed(2)}</span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    (H(materia), I(true));
                  }}
                  className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[var(--b-xf0f9ff)] to-[var(--b-xe0f2fe)] hover:from-[var(--b-xbae6fd)] hover:to-[var(--b-x7dd3fc)] text-[color:var(--t-x0369a1)] border-2 border-dashed border-[color:var(--o-x7dd3fc)] font-black text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <span>+ Agregar evaluación</span>
                </button>
              </div>
            );
          })}
          <div
            onClick={() => _(true)}
            className="bg-gradient-to-br from-[var(--b-xf0f9ff)] to-[var(--b-xe0f2fe)] hover:from-[var(--b-xbae6fd)] hover:to-[var(--b-x93c5fd)] border-5 border-dashed border-[color:var(--o-x7dd3fc)] rounded-3xl p-8 flex flex-col items-center justify-center gap-3 text-center transition-all hover:-translate-y-1 shadow-[0_12px_24px_rgba(125,211,252,0.4)] cursor-pointer min-h-[200px]"
          >
            <span className="text-4xl">📚</span>
            <span className="text-sm font-black text-[color:var(--t-x0369a1)]">Agregar nuevo ramo</span>
          </div>
        </div>
      )}
      <AnimatePresence>
        {k && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[color:var(--b-x0e233c)]/45 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-3xl max-w-lg w-full p-8 border-5 border-[color:var(--o-xbae6fd)] shadow-[0_20px_60px_rgba(125,211,252,0.5)] space-y-5 relative max-h-[82vh] overflow-y-auto"
            >
              <button
                onClick={() => A(false)}
                className="absolute top-4 right-5 text-xl font-black text-[color:var(--t-x94a3b8)] hover:text-[color:var(--t-xf472b6)] hover:rotate-90 transition-all cursor-pointer"
              >
                ✕
              </button>
              <h2 className="text-2xl font-black text-[color:var(--t-x38bdf8)] text-center">👥 Perfiles</h2>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-60 overflow-y-auto p-1">
                {n.map((Ae) => {
                  const ae = Ae.id === i;
                  return (
                    <div
                      onClick={() => xt(Ae.id)}
                      className={`p-4 rounded-2xl border-3 text-center transition-all flex flex-col items-center gap-1 cursor-pointer ${ae ? "bg-[color:var(--b-xfdf2f8)] border-[color:var(--o-xf472b6)] shadow-[0_8px_20px_rgba(244,114,182,0.35)] -translate-y-1" : "bg-[color:var(--b-xf0f9ff)] border-[color:var(--o-xbae6fd)] hover:border-[color:var(--o-x38bdf8)] hover:-translate-y-1"}`}
                      key={Ae.id}
                    >
                      <span className="text-3xl mb-1">{Ae.emoji}</span>
                      <span className={`font-black text-xs break-all ${ae ? "text-[color:var(--t-xf472b6)]" : "text-[color:var(--t-x38bdf8)]"}`}>
                        {Ae.nombre}
                      </span>
                      {ae && <span className="text-[9px] font-black text-[color:var(--t-xf472b6)] mt-1">✓ activo</span>}
                    </div>
                  );
                })}
              </div>
              {j ? (
                <form onSubmit={kt} className="p-5 bg-[color:var(--b-xf0f9ff)] rounded-2xl border-2 border-dashed border-[color:var(--o-xbae6fd)] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-[color:var(--t-x38bdf8)]">✨ Nuevo Perfil</h3>
                    <button type="button" onClick={() => X(false)} className="text-xs text-[color:var(--t-x94a3b8)] hover:text-[color:var(--t-xf472b6)]">
                      ✕ Cancelar
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Tu nombre..."
                    value={L}
                    onChange={(Ae) => U(Ae.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl border-2 border-[color:var(--o-xbae6fd)] text-xs font-black focus:border-[color:var(--o-xfbcfe8)] focus:outline-none bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)]"
                  />
                  <div>
                    <span className="text-xs font-black text-[color:var(--t-x7dd3fc)] block mb-2">Elige un ícono:</span>
                    <div className="flex flex-wrap gap-2 justify-center max-h-28 overflow-y-auto p-1">
                      {PROFILE_EMOJIS.map((Ae) => (
                        <button
                          type="button"
                          onClick={() => W(Ae)}
                          className={`text-2xl p-1 rounded-xl border-2 transition-all cursor-pointer ${O === Ae ? "border-[color:var(--o-xfbcfe8)] bg-[color:var(--b-xfdf2f8)] scale-115" : "border-transparent hover:scale-120 hover:border-[color:var(--o-xbae6fd)] bg-[color:var(--b-white)]"}`}
                          key={Ae}
                        >
                          {Ae}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-[var(--b-xfbcfe8)] to-[var(--b-xf9a8d4)] hover:-translate-y-0.5 text-[color:var(--t-xbe185d)] font-black text-sm shadow-md cursor-pointer transition-all"
                  >
                    Crear perfil 🎀
                  </button>
                </form>
              ) : (
                <button
                  onClick={() => X(true)}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[var(--b-xbae6fd)] to-[var(--b-x7dd3fc)] hover:-translate-y-0.5 text-[color:var(--t-x0369a1)] font-black text-sm shadow-md transition-all cursor-pointer"
                >
                  + Crear nuevo perfil
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {N && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[color:var(--b-x0e233c)]/45 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-3xl max-w-sm w-full p-8 border-5 border-[color:var(--o-xbae6fd)] shadow-[0_20px_60px_rgba(125,211,252,0.5)] space-y-4 relative"
            >
              <button
                onClick={() => _(false)}
                className="absolute top-4 right-5 text-xl font-black text-[color:var(--t-x94a3b8)] hover:text-[color:var(--t-xf472b6)] hover:rotate-90 transition-all cursor-pointer"
              >
                ✕
              </button>
              <h2 className="text-xl font-black text-[color:var(--t-x38bdf8)] text-center">📚 Nuevo Ramo</h2>
              <form onSubmit={V} className="space-y-4">
                <input
                  type="text"
                  required
                  placeholder="Nombre del ramo..."
                  value={te}
                  onChange={(Ae) => ne(Ae.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border-2 border-[color:var(--o-xbae6fd)] text-xs font-black focus:border-[color:var(--o-xfbcfe8)] focus:outline-none bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)]"
                />
                <p className="text-[11px] font-black text-[color:var(--t-x7dd3fc)]">Podrás agregar las evaluaciones después ✨</p>
                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[var(--b-xfbcfe8)] to-[var(--b-xf9a8d4)] hover:-translate-y-0.5 text-[color:var(--t-xbe185d)] font-black text-sm shadow-md cursor-pointer transition-all"
                >
                  Crear ramo 🎀
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {S && R && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[color:var(--b-x0e233c)]/45 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-3xl max-w-sm w-full p-8 border-5 border-[color:var(--o-xbae6fd)] shadow-[0_20px_60px_rgba(125,211,252,0.5)] space-y-4 relative"
            >
              <button
                onClick={() => I(false)}
                className="absolute top-4 right-5 text-xl font-black text-[color:var(--t-x94a3b8)] hover:text-[color:var(--t-xf472b6)] hover:rotate-90 transition-all cursor-pointer"
              >
                ✕
              </button>
              <h2 className="text-xl font-black text-[color:var(--t-x38bdf8)] text-center">➕ Nueva Evaluación</h2>
              <div className="text-center">
                <span className="inline-block bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] font-black text-xs px-4 py-1.5 rounded-full">{R}</span>
              </div>
              <form onSubmit={de} className="space-y-3.5">
                <input
                  type="text"
                  required
                  placeholder="Nombre de la evaluación..."
                  value={q}
                  onChange={(Ae) => P(Ae.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border-2 border-[color:var(--o-xbae6fd)] text-xs font-black focus:border-[color:var(--o-xfbcfe8)] focus:outline-none bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)]"
                />
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  required
                  placeholder="Peso (%)"
                  value={Z}
                  onChange={(Ae) => $(Ae.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border-2 border-[color:var(--o-xbae6fd)] text-xs font-black focus:border-[color:var(--o-xfbcfe8)] focus:outline-none bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)]"
                />
                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[var(--b-xfbcfe8)] to-[var(--b-xf9a8d4)] hover:-translate-y-0.5 text-[color:var(--t-xbe185d)] font-black text-sm shadow-md cursor-pointer transition-all"
                >
                  Agregar evaluación ✨
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
