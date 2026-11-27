// @ts-nocheck
/* VERSIÓN ANTERIOR del Asistente Cinnabot (hasta el PR #49). Ya no se usa: se guarda como respaldo. El chat nuevo está en cinnabot/ChatCinnabot.tsx. */
/* Reconstruido desde la versión publicada del Portal Sophia. */
import React from "react";
import { AnimatePresence } from "motion/react";
import { motion } from "motion/react";
import { ChatMessage } from "./ChatMessage";
import { FuentesBar, useFuentes } from "./FuentesPanel";
import { CinnabotAvatar, CinnabotLogo } from "./CinnabotLogo";
import { useApp } from "../context/AppContext";
import { extractFileContent } from "../lib/fileExtract";
import { notify } from "../lib/toast";
import {
  chatWithCinnabot,
  chatWithCinnabotStream,
  cleanNoteContent,
  generateComprehensiveTest,
  generateFlashcards,
  generateMedicalImage,
} from "../lib/geminiClient";

export const AsistenteCinnabot = () => {
  var Ge;
  const {
      studySessions,
      activeSessionId,
      setActiveSessionId,
      saveStudySession,
      createStudySession,
      deleteStudySession,
      notes,
      addNote,
      triggerCelebration,
    } = useApp(),
    [c, h] = React.useState(""),
    [d, p] = React.useState(false),
    [live, setLive] = React.useState(null), // respuesta que Cinnabot está escribiendo
    g = true,
    [y, b] = React.useState(""),
    [C, B] = React.useState(false),
    [w, T] = React.useState(() => {
      try {
        const v = localStorage.getItem("sophia_cinna_history_hidden");
        return v === null ? typeof window !== "undefined" && window.innerWidth < 1280 : v === "1";
      } catch {
        return false;
      }
    }),
    [focus, setFocus] = React.useState(false),
    [navMin, setNavMin] = React.useState(() => {
      try {
        return localStorage.getItem("sophia_cinna_compact") === "1";
      } catch {
        return false;
      }
    }),
    [isLg, setIsLg] = React.useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches),
    [k, A] = React.useState("chat"),
    [N, _] = React.useState(null),
    [S, I] = React.useState(null),
    R = React.useRef(null),
    H = React.useRef(null),
    L = React.useMemo(
      () =>
        notes && notes.length > 0
          ? notes.slice(0, 5).map((fe) => {
              const se = fe.content
                  ? `

[CONTENIDO DE TU APUNTE CL\xCDNICO]:
${fe.content.slice(0, 3e3)}`
                  : "",
                K = `Bas\xE1ndote en mi apunte m\xE9dico sobre "${fe.title}" (${fe.subject || "Medicina"}): expl\xEDcame los puntos clave, mecanismos fisiopatol\xF3gicos, valores normales y posibles preguntas de examen.${se}`,
                we =
                  fe.images &&
                  fe.images.length > 0 &&
                  fe.images[0].startsWith("data:image/") &&
                  fe.images[0].length > 500 &&
                  !fe.images[0].includes("placeholder=true")
                    ? fe.images[0]
                    : void 0;
              return {
                note: fe,
                label: fe.title,
                query: K,
                subject: fe.subject || "Apunte",
                hasImages: !!we,
                images: we ? [we] : void 0,
              };
            })
          : [
              {
                note: null,
                label: "Tri\xE1ngulo TEP y Caso Cl\xEDnico",
                query:
                  "Expl\xEDcame el Tri\xE1ngulo de Evaluaci\xF3n Pedi\xE1trica (TEP) con un caso cl\xEDnico interactivo y signos de alarma.",
                subject: "Semiolog\xEDa",
                hasImages: false,
                images: void 0,
              },
              {
                note: null,
                label: "Dosis Ponderal y LADME",
                query: "\xBFC\xF3mo calcular la dosis ponderal y cu\xE1l es el mecanismo farmacol\xF3gico LADME en pediatr\xEDa?",
                subject: "Farmacolog\xEDa",
                hasImages: false,
                images: void 0,
              },
            ],
      [notes],
    ),
    [U, O] = React.useState(false),
    [W, j] = React.useState(10),
    [X, te] = React.useState(""),
    [ne, q] = React.useState(false),
    [P, Z] = React.useState(null),
    [$, pe] = React.useState("config"),
    [Ce, xe] = React.useState(0),
    [Se, Ve] = React.useState({}),
    [Ie, Pe] = React.useState(null),
    [nt, xt] = React.useState({}),
    [kt, V] = React.useState({}),
    he = React.useRef(null),
    de = studySessions.find((fe) => fe.id === activeSessionId) || studySessions[0],
    ye = () => {
      var fe;
      (fe = he.current) == null || fe.scrollIntoView({ behavior: "smooth" });
    };
  React.useEffect(() => {
    ye();
  }, [de == null ? void 0 : de.messages, d, live]);
  React.useEffect(() => {
    try {
      localStorage.setItem("sophia_cinna_history_hidden", w ? "1" : "0");
    } catch {}
  }, [w]);
  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setIsLg(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  React.useEffect(() => {
    document.documentElement.classList.toggle("nav-collapsed", navMin);
    try {
      localStorage.setItem("sophia_cinna_compact", navMin ? "1" : "0");
    } catch {}
    return () => document.documentElement.classList.remove("nav-collapsed");
  }, [navMin]);
  const minimizar = () => {
    T(true);
    setNavMin(true);
  };
  const expandir = () => {
    T(false);
    setNavMin(false);
  };
  React.useEffect(() => {
    document.documentElement.classList.toggle("focus-mode", focus);
    const onKey = (e) => e.key === "Escape" && setFocus(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("focus-mode");
    };
  }, [focus]);
  const fuentes = useFuentes();
  const ce = async (fe) => {
      if (fe)
        try {
          const se = await extractFileContent(fe);
          _(se);
        } catch (se) {
          console.error("Error parsing file attachment:", se);
        }
    },
    Ee = (fe) => {
      var K;
      const se = (K = fe.target.files) == null ? void 0 : K[0];
      se && ce(se);
    },
    $e = (fe) => {
      var K;
      const se = (K = fe.clipboardData) == null ? void 0 : K.items;
      if (se)
        for (let we = 0; we < se.length; we++) {
          const Me = se[we];
          if (Me.type.indexOf("image") !== -1 || Me.type.indexOf("text") !== -1) {
            const je = Me.getAsFile();
            if (je) {
              (fe.preventDefault(), ce(je));
              break;
            }
          }
        }
    };
  React.useEffect(() => {
    const fe = (se) => {
      $e(se);
    };
    return (window.addEventListener("paste", fe), () => window.removeEventListener("paste", fe));
  }, []);
  const st = async (fe, se) => {
    const K = fe || c,
      we = N;
    if ((!K.trim() && !we) || d) return;
    let Me = "";
    we &&
      (we.fileType === "docx"
        ? (Me =
            "\u{1F4DD} Revisa minuciosamente este documento Word (.docx) adjunto sin omitir ning\xFAn dato importante: sintetiza todos los conceptos clave, mecanismos, valores normales, clasificaciones y perlas de examen en vi\xF1etas concisas y ultra claras.")
        : we.fileType === "text"
          ? (Me =
              "\u{1F4D1} Revisa exhaustivamente este documento de texto adjunto sin saltarte informaci\xF3n relevante: sintet\xEDzalo en puntos clave de alto rendimiento, tablas comparativas y perlas cl\xEDnicas f\xE1ciles de entender.")
          : we.fileType === "pdf"
            ? (Me =
                "\u{1F4C4} Revisa minuciosamente cada secci\xF3n de este documento PDF adjunto sin omitir detalles cl\xEDnicos, f\xF3rmulas ni valores: sintet\xEDzalo en un formato de alto rendimiento con vi\xF1etas concisas, relaciones $\\rightarrow$, tablas y perlas de examen.")
            : (Me =
                "\u{1F4F7} Analiza detalladamente esta imagen m\xE9dica o esquema cl\xEDnico: extrae todos los hallazgos visuales, datos num\xE9ricos, curvas y correlaci\xF3n fisiopatol\xF3gica sin omitir detalles."));
    let je = K.trim(),
      Je = we == null ? void 0 : we.extractedText;
    if (S && !we) {
      const bt = K.trim() || "Expl\xEDcame los conceptos y mecanismos clave de este apunte.";
      ((je = `[\u{1F4CE} Apunte: ${S.title}]
${bt}`),
        (Je = `[APUNTE M\xC9DICO DE REFERENCIA: "${S.title}" (${S.subject || "Medicina"})]:
${(S.content || "").slice(0, 4e3)}
[FIN APUNTE]

Pregunta espec\xEDfica del estudiante:
${bt}`));
    }
    const ht = {
        id: "msg-" + Date.now(),
        role: "user",
        content: je || Me,
        timestamp: /* @__PURE__ */ new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        imageUrl: we == null ? void 0 : we.previewUrl,
        imageBase64: we == null ? void 0 : we.base64,
        imageMime: we == null ? void 0 : we.mimeType,
        fileName: (we == null ? void 0 : we.fileName) || (S ? `Apunte: ${S.title}` : void 0),
        fileType: (we == null ? void 0 : we.fileType) || (S ? "text" : void 0),
        extractedText: Je,
      },
      Xe = [...((de == null ? void 0 : de.messages) || []), ht];
    (saveStudySession({ ...de, messages: Xe }), h(""), _(null), I(null), R.current && (R.current.value = ""), p(true));
    // Cinnabot conectado: busca en las fuentes de Sophia (solo si no hay archivo ni apunte adjunto)
    let rf = null;
    try {
      rf = !we && !S && K.trim() ? fuentes.retrieve(K) : null;
    } catch (e) {
      console.warn("Fuentes de Cinnabot:", e);
    }
    try {
      let answeredBy;
      const bt = [
        chatWithCinnabotStream({
          messages: Xe.map((tr, ix) => ({
            sourcesContext: ix === Xe.length - 1 && rf && rf.context ? rf.context : void 0,
            role: tr.role,
            content: tr.content,
            imageBase64: tr.imageBase64,
            imageMime: tr.imageMime,
            fileName: tr.fileName,
            fileType: tr.fileType,
            extractedText: tr.extractedText,
          })),
          highThinking: g,
          topic: (de == null ? void 0 : de.topic) || "Medicina y Semiolog\xEDa Pedi\xE1trica",
          // "@lector resúmeme…": pregunta amplia sobre fuentes nombradas → Claude lee esas fuentes completas
          reference: rf && rf.broad && rf.mentioned && rf.mentioned.length ? fuentes.fullText(rf.mentioned) || void 0 : void 0,
        }, (full) => full && setLive(full), (meta) => (answeredBy = meta.provider)),
      ];
      const [et] = await Promise.all(bt),
        Xt =
          et && et.length > 5
            ? et
            : `### Razonamiento Cl\xEDnico: ${K.trim()} \u{1FA7A}\u{1F338}
\xA1Excelente consulta, Dra. Sophia! Aqu\xED tienes el desglose m\xE9dico fundamental:

1. **Fisiopatolog\xEDa / Mecanismo Central:**
   - La respuesta celular integra se\xF1alizaci\xF3n y balance homeost\xE1tico.
2. **Correlaci\xF3n Cl\xEDnica y Diagn\xF3stico:**
   - Eval\xFAa siempre signos de alarma tempranos.
3. **\u{1F4A1} Perla M\xE9dica:**
   - *\xABTodo hallazgo semiol\xF3gico debe correlacionarse con el estado cl\xEDnico integral del paciente\xBB*.`,
        xn = {
          provider: answeredBy,
          id: "msg-" + (Date.now() + 1),
          role: "assistant",
          content: Xt,
          timestamp: /* @__PURE__ */ new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          thinkingMode: g,
          citations: rf && rf.citations.length ? rf.citations : void 0,
          searched: rf ? rf.searched : void 0,
        };
      (saveStudySession({ ...de, messages: [...Xe, xn] }), setLive(null), triggerCelebration());
    } catch (bt) {
      console.error("Error chatting with Cinnabot:", bt);
      const et = {
        id: "msg-err-" + Date.now(),
        role: "assistant",
        content: `\u26A0\uFE0F Hubo un detalle al consultar con Cinnabot: ${(bt == null ? void 0 : bt.message) || "Verifica tu conexi\xF3n o tus keys de IA en Mi Perfil."}`,
        timestamp: /* @__PURE__ */ new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      saveStudySession({ ...de, messages: [...Xe, et] });
    } finally {
      setLive(null);
      p(false);
    }
  };
  React.useEffect(() => {
    const fe = localStorage.getItem("cinnabot_pending_document");
    if (fe)
      try {
        const se = JSON.parse(fe);
        localStorage.removeItem("cinnabot_pending_document");
        const K = `\u{1F338} Hola Cinnabot, quiero estudiar este material de mi biblioteca: "${se.title}" (${se.category || "Medicina"}).

Por favor realiza una s\xEDntesis cl\xEDnica de alto rendimiento con:
1. \u{1F4CC} Conceptos y mecanismos fisiopatol\xF3gicos clave.
2. \u{1FA7A} Correlaci\xF3n cl\xEDnica, valores normales y criterios diagn\xF3sticos.
3. \u{1F4A1} Perlas de examen y posibles preguntas de caso cl\xEDnico.`;
        (h(K),
          setTimeout(() => {
            st(K);
          }, 500));
      } catch (se) {
        console.warn("Error reading pending document for Cinnabot:", se);
      }
  }, []);
  const Ae = async (fe) => {
      var K, we, Me;
      const se = W;
      q(true);
      try {
        const je = (de == null ? void 0 : de.topic) || "Medicina General y Pediatr\xEDa",
          Je =
            (Me =
              (we = (K = de == null ? void 0 : de.messages) == null ? void 0 : K.slice(-12)) == null
                ? void 0
                : we.map(
                    (Xe) =>
                      `${Xe.role === "user" ? "Pregunta/Caso Sophia" : "Explicaci\xF3n Cinnabot"}: ${Xe.content.slice(0, 200)}`,
                  )) == null
              ? void 0
              : Me.join(`

`),
          ht = await generateComprehensiveTest({ topic: je, count: se, sessionContext: Je });
        ht && ht.questions && ht.questions.length > 0
          ? (Z({
              id: "test-" + Date.now(),
              title: ht.title || `Test de Repaso Cl\xEDnico: ${je}`,
              topic: ht.topic || je,
              totalQuestions: ht.questions.length,
              questions: ht.questions,
              createdAt: /* @__PURE__ */ new Date().toLocaleDateString(),
            }),
            pe("taking"),
            xe(0),
            Ve({}),
            Pe(null))
          : notify("No se pudieron generar preguntas para el test. Intenta nuevamente.");
      } catch (je) {
        (console.error("Error generating comprehensive test:", je),
          notify(`Error al generar test: ${(je == null ? void 0 : je.message) || je}`));
      } finally {
        q(false);
      }
    },
    [ae, Te] = React.useState(false),
    Fe = async (fe = 5) => {
      var se, K, we;
      if (P) {
        Te(true);
        try {
          const Me = P.topic || (de == null ? void 0 : de.topic) || "Medicina General y Pediatr\xEDa",
            je =
              (we =
                (K = (se = de == null ? void 0 : de.messages) == null ? void 0 : se.slice(-12)) == null
                  ? void 0
                  : K.map(
                      (Xe) =>
                        `${Xe.role === "user" ? "Pregunta/Caso Sophia" : "Explicaci\xF3n Cinnabot"}: ${Xe.content.slice(0, 200)}`,
                    )) == null
                ? void 0
                : we.join(`

`),
            Je = P.questions.map((Xe) => Xe.question),
            ht = await generateComprehensiveTest({ topic: Me, count: fe, sessionContext: je, previousQuestions: Je });
          if (ht && ht.questions && ht.questions.length > 0) {
            const Xe = P.questions.length,
              Bt = ht.questions.map((et, It) => ({ ...et, id: String(Xe + It + 1) })),
              bt = [...P.questions, ...Bt];
            (Z({ ...P, totalQuestions: bt.length, questions: bt }), xe(Xe), pe("taking"));
          } else notify("No se pudieron generar preguntas adicionales.");
        } catch (Me) {
          (console.error("Error loading more test questions:", Me),
            notify(`Error al generar m\xE1s preguntas: ${(Me == null ? void 0 : Me.message) || Me}`));
        } finally {
          Te(false);
        }
      }
    },
    Be = (fe, se) => {
      Ve((K) => ({ ...K, [fe]: se }));
    },
    He = () => {
      if (!P) return;
      const fe = P.questions;
      let se = 0;
      const K = [],
        we = [],
        Me = fe.map((et) => {
          const It = Se[et.id],
            Xt = It === et.correctIndex;
          if (Xt) (se++, et.topic && !K.includes(et.topic) && K.push(et.topic));
          else {
            const xn =
                It !== void 0 && et.options[It] ? et.options[It].replace(/^[A-D]\)\s*/i, "") : "No seleccionaste respuesta",
              tr = et.options[et.correctIndex] ? et.options[et.correctIndex].replace(/^[A-D]\)\s*/i, "") : "";
            we.push({
              concept: et.topic || et.question.slice(0, 55) + "...",
              whyFailed: `Marcaste: "${xn}". La respuesta correcta es "${tr}".`,
              keyRule: et.explanation || "Revisa la correlaci\xF3n cl\xEDnica y el mecanismo subyacente.",
            });
          }
          return {
            questionId: et.id,
            question: et.question,
            userAnswerIndex: It !== void 0 ? It : -1,
            correctAnswerIndex: et.correctIndex,
            isCorrect: Xt,
            explanation: et.explanation,
            topic: et.topic,
          };
        }),
        je = fe.length,
        Je = Math.round((se / je) * 100),
        ht = 1 + (se / je) * 4,
        Xe = Math.round(ht * 10) / 10;
      let Bt = "safe",
        bt = "\xA1Excelente Dominio Cl\xEDnico! \u{1F31F}";
      (Xe >= 4.5
        ? ((Bt = "safe"), (bt = "\xA1Sobresaliente! Dominio excepcional del tema \u{1F31F}\u{1FA7A}"))
        : Xe >= 3.8
          ? ((Bt = "safe"), (bt = "\xA1Aprobado con Distinci\xF3n! Buen razonamiento cl\xEDnico \u{1F338}"))
          : Xe >= 3
            ? ((Bt = "warning"), (bt = "Aprobado Regular. Te recomendamos reforzar conceptos clave \u{1F4A1}"))
            : ((Bt = "danger"), (bt = "Requiere Repaso Profundo. Revisa los puntos a reforzar \u26A0\uFE0F")),
        Pe({
          score: Xe,
          percentage: Je,
          correctCount: se,
          totalCount: je,
          statusBadge: Bt,
          statusText: bt,
          strengths: K,
          pointsToReinforce:
            we.length > 0
              ? we
              : [
                  {
                    concept: "Dominio Completo del Tema",
                    whyFailed: "\xA1No tuviste fallos en este examen!",
                    keyRule: "Mant\xE9n activo tu repaso espaciado para consolidar la memoria a largo plazo.",
                  },
                ],
          answeredDetails: Me,
        }),
        pe("results"),
        triggerCelebration());
    },
    F = () => {
      if (!Ie || !P) return;
      const fe = P.topic || (de == null ? void 0 : de.topic) || "Medicina";
      let se = `# Apunte de Refuerzo Cl\xEDnico: ${fe} \u{1FA7A}\u{1F338}

`;
      ((se += `> **Resultado de la Evaluaci\xF3n:** ${Ie.score.toFixed(1)} / 5.0 (${Ie.percentage}% de aciertos)
`),
        (se += `> **Fecha:** ${/* @__PURE__ */ new Date().toLocaleDateString()} | **Preguntas Evaluadas:** ${Ie.totalCount}

`),
        (se += `## 1. \u{1F4A1} Puntos Clave a Reforzar y Errores Corregidos

`),
        Ie.pointsToReinforce.forEach((K, we) => {
          ((se += `### ${we + 1}. ${K.concept}
`),
            (se += `* **Detalle del Error:** ${K.whyFailed}
`),
            (se += `* **Mecanismo y Justificaci\xF3n Cl\xEDnica:** ${K.keyRule}

`));
        }),
        (se += `## 2. \u{1F4CC} Perlas M\xE9dicas para Recordar
`),
        (se += `* *\xABTodo hallazgo semiol\xF3gico y paracl\xEDnico debe correlacionarse con el estado fisiopatol\xF3gico integral del paciente\xBB*.
`),
        (se += `* Revisa siempre las diferencias sutiles entre valores normales, signos de alarma y f\xE1rmacos de primera l\xEDnea.
`),
        addNote({
          title: `Refuerzo: ${fe} (Nota ${Ie.score.toFixed(1)}/5.0)`,
          subject: de != null && de.topic ? "Cl\xEDnica M\xE9dica" : "Fisiolog\xEDa",
          tags: ["Refuerzo Test", fe, "Perlas Cl\xEDnicas"],
          content: cleanNoteContent(se),
          isStarred: true,
        }),
        triggerCelebration(),
        notify(
          "\xA1Apunte de refuerzo creado con \xE9xito! Puedes verlo ahora mismo en tu secci\xF3n de Apuntes M\xE9dicos \u{1F338}\u{1FA7A}",
        ));
    },
    me = async () => {
      p(true);
      try {
        const fe = await generateFlashcards({ topic: (de == null ? void 0 : de.topic) || "Farmacolog\xEDa", count: 3 }),
          se = {
            id: "msg-" + Date.now(),
            role: "assistant",
            content: `\xA1He preparado estas **Flashcards Cl\xEDnicas** para consolidar tu memoria sobre **${de.topic}**! \u{1F338}\u{1F0CF}`,
            timestamp: /* @__PURE__ */ new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            flashcards:
              fe && fe.length > 0
                ? fe
                : [
                    {
                      id: "fc-1",
                      question: "\xBFCu\xE1les son los 3 componentes del Tri\xE1ngulo de Evaluaci\xF3n Pedi\xE1trica (TEP)?",
                      answer: "1. Apariencia (TICLS), 2. Trabajo Respiratorio, 3. Circulaci\xF3n Cut\xE1nea.",
                      mnemonic: "A-T-C (Apariencia, Trabajo, Circulaci\xF3n)",
                      tag: "Semiolog\xEDa Pedi\xE1trica",
                    },
                    {
                      id: "fc-2",
                      question: "\xBFQu\xE9 enzima hep\xE1tica cataliza la fase I del metabolismo de f\xE1rmacos?",
                      answer: "El sistema enzim\xE1tico del Citocromo P450 (CYP450) en el ret\xEDculo endoplasm\xE1tico.",
                      mnemonic: "Fase 1 = CYP450 (Oxidaci\xF3n, Reducci\xF3n, Hidr\xF3lisis)",
                      tag: "Farmacolog\xEDa",
                    },
                  ],
          };
        (saveStudySession({ ...de, messages: [...((de == null ? void 0 : de.messages) || []), se] }), triggerCelebration());
      } catch (fe) {
        console.error("Error generating flashcards:", fe);
      } finally {
        p(false);
      }
    },
    ke = (fe) => {
      (fe.preventDefault(), y.trim() && (createStudySession(y.trim()), b(""), B(false)));
    };
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      data-focus-wide
      className="space-y-4 max-w-7xl mx-auto transition-[max-width] duration-500"
    >
      <div className="liquid-glass relative overflow-hidden px-3 py-2.5 sm:px-5 sm:py-3 flex items-center gap-3" style={{ isolation: "isolate" }}>
        <div className="lib-aurora" aria-hidden />
        <CinnabotLogo className="relative w-20 sm:w-28 shrink-0" mood={d ? "thinking" : "idle"} />
        <div className="relative min-w-0 flex-1">
          <h1 className="font-display text-xl sm:text-2xl font-bold leading-tight">
            <span className="lib-gradient-text">Cinnabot</span>
          </h1>
          <p className="text-[11.5px] font-semibold opacity-65 truncate">
            Tu tutor de medicina · busca en tus apuntes, apps y lector
          </p>
        </div>
        <div className="relative flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => T(!w)}
            aria-pressed={!w}
            className={`h-10 px-3 rounded-full text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${!w ? "bg-sky-400/20 border border-sky-400/50 text-sky-700 dark:text-sky-200" : "glass-pill-btn"}`}
            title={w ? "Mostrar historial de sesiones" : "Ocultar historial de sesiones"}
          >
            <span className="material-symbols-outlined text-[18px]">history</span>
            <span className="hidden lg:inline">Historial</span>
            <span className="text-[10px] font-black opacity-70">{studySessions.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setFocus(!focus)}
            aria-pressed={focus}
            className={`h-10 px-3 rounded-full text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${focus ? "bg-pink-400/20 border border-pink-400/50 text-pink-700 dark:text-pink-200" : "glass-pill-btn"}`}
            title={focus ? "Salir del modo enfoque (Esc)" : "Modo enfoque: oculta el menú lateral y la barra del portal"}
          >
            <span className="material-symbols-outlined text-[18px]">{focus ? "close_fullscreen" : "open_in_full"}</span>
            <span className="hidden lg:inline">{focus ? "Salir" : "Enfoque"}</span>
          </button>
          <button
            type="button"
            onClick={() => B(true)}
            className="h-10 px-3.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 cursor-pointer text-white bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] shadow-md shadow-sky-400/25"
            title="Nuevo tema de estudio"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span className="hidden lg:inline">Nuevo tema</span>
          </button>
        </div>
      </div>
      <div className="flex flex-col lg:flex-row gap-5 lg:gap-0 min-h-[580px] lg:min-h-[calc(100vh-200px)]">
        <AnimatePresence initial={false}>
        {!w && (
          <motion.div
            key="sesiones"
            initial={isLg ? { width: 0, marginRight: 0, opacity: 0, x: -40 } : { opacity: 0 }}
            animate={isLg ? { width: 360, marginRight: 20, opacity: 1, x: 0 } : { opacity: 1 }}
            exit={isLg ? { width: 0, marginRight: 0, opacity: 0, x: -40, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } : { opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className={`${k === "sessions" ? "flex" : "hidden"} lg:flex shrink-0 lg:overflow-hidden`}
          >
          <div
            className="w-full lg:w-[360px] lg:shrink-0 liquid-glass p-4 sm:p-5 flex flex-col justify-between space-y-4 lg:min-h-[calc(100vh-210px)]"
          >
            <div className="flex flex-col flex-1 min-h-0">
              <div className="flex items-center justify-between pb-3 border-b border-[color:var(--o-slate-200)]/60">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-[color:var(--t-slate-700)] uppercase tracking-wider">Sesiones de Repaso</h3>
                  <span className="text-xs font-bold text-[color:var(--t-slate-400)]">
                    {studySessions.length}
                    {" Activas"}
                  </span>
                </div>
                <motion.button
                  type="button"
                  onClick={minimizar}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.9, rotate: -8 }}
                  className="hidden lg:flex p-1.5 rounded-xl glass-pill-btn text-[color:var(--t-slate-600)] items-center justify-center cursor-pointer shadow-2xs"
                  title="Minimizar sesiones y menú lateral"
                  aria-label="Minimizar sesiones y menú lateral"
                >
                  <span className="material-symbols-outlined text-base">left_panel_close</span>
                </motion.button>
              </div>
              <div className="mt-3 space-y-2 flex-1 overflow-y-auto max-h-[calc(100vh-420px)] lg:max-h-[calc(100vh-410px)] no-scrollbar pr-1">
                {studySessions.map((fe) => {
                  var K;
                  const se = fe.id === ((de == null ? void 0 : de.id) || "session-1");
                  return (
                    <div
                      onClick={() => {
                        (setActiveSessionId(fe.id), A("chat"));
                      }}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-all relative group ${se ? "bg-[color:var(--b-sky-500)]/10 border-[color:var(--o-sky-400)] shadow-sm" : "bg-[color:var(--b-white)]/50 border-[color:var(--o-white)]/80 hover:bg-[color:var(--b-white)]/80"}`}
                      key={fe.id}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <h4
                          className={`text-xs font-black truncate flex-1 ${se ? "text-[color:var(--t-sky-700)] font-display" : "text-[color:var(--t-slate-700)]"}`}
                        >
                          {fe.topic}
                        </h4>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-bold text-[color:var(--t-slate-400)]">{fe.date || "Hoy"}</span>
                          <button
                            type="button"
                            onClick={(we) => {
                              (we.stopPropagation(), deleteStudySession(fe.id));
                            }}
                            className="w-5 h-5 rounded-md text-[color:var(--t-slate-400)] hover:text-[color:var(--t-red-500)] hover:bg-[color:var(--b-red-50)] flex items-center justify-center transition-colors opacity-80 group-hover:opacity-100 cursor-pointer"
                            title="Eliminar sesión"
                          >
                            <span className="material-symbols-outlined text-sm">delete</span>
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] font-medium text-[color:var(--t-slate-400)] mt-1 line-clamp-1">
                        {((K = fe.messages[fe.messages.length - 1]) == null ? void 0 : K.content.replace(/[*#]/g, "")) ||
                          "Iniciar repaso..."}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="p-3 bg-[color:var(--b-xfdf2f8)] rounded-2xl border border-[color:var(--o-xfbcfe8)] space-y-1.5 mt-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-[color:var(--t-xdb2777)] uppercase flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">edit_note</span>
                  <span>Consultas de tus Apuntes:</span>
                </span>
                <span className="text-[9px] font-bold text-[color:var(--t-xdb2777)]/80 bg-[color:var(--b-white)]/80 px-1.5 py-0.5 rounded-full border border-[color:var(--o-xfbcfe8)]">
                  {notes.length}
                  {" notas"}
                </span>
              </div>
              <div className="space-y-1">
                {L.map((fe, se) => {
                  var K;
                  return (
                    <div
                      onClick={() => {
                        fe.note
                          ? (I(fe.note),
                            A("chat"),
                            setTimeout(() => {
                              var we;
                              return (we = H.current) == null ? void 0 : we.focus();
                            }, 50))
                          : (A("chat"), st(fe.query));
                      }}
                      className={`w-full text-left p-2 rounded-xl bg-[color:var(--b-white)] hover:bg-[color:var(--b-xfce7f3)] text-[color:var(--t-x701a75)] border transition-all text-[11px] font-semibold flex items-center justify-between gap-1.5 cursor-pointer shadow-2xs group ${(S == null ? void 0 : S.id) === ((K = fe.note) == null ? void 0 : K.id) ? "border-[color:var(--o-xdb2777)] bg-[color:var(--b-xfdf2f8)] ring-2 ring-[color:var(--o-xfbcfe8)]" : "border-[color:var(--o-xf5d0fe)] hover:border-[color:var(--o-xdb2777)]"}`}
                      title={`Click para preguntar algo espec\xEDfico sobre "${fe.label}"`}
                      key={se}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 truncate flex-1">
                        <span className="text-[11px]">🌸</span>
                        <span className="truncate font-bold text-[color:var(--t-x701a75)] group-hover:text-[color:var(--t-xdb2777)]">{fe.label}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {fe.hasImages && (
                          <span className="text-[9px] font-black bg-[color:var(--b-xdb2777)] text-white px-1.5 py-0.5 rounded-full flex items-center gap-0.5 shadow-2xs">
                            <span className="material-symbols-outlined text-[10px]">photo</span>
                          </span>
                        )}
                        <span
                          className="w-6 h-6 rounded-lg bg-[color:var(--b-xffd0ea)] text-[color:var(--t-xdb2777)] group-hover:bg-[color:var(--b-xdb2777)] group-hover:text-white font-black text-xs flex items-center justify-center transition-colors shadow-2xs"
                          title="Preguntar algo específico de este apunte"
                        >
                          ?
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          </motion.div>
        )}
        </AnimatePresence>
        <div
          className={`${k === "chat" ? "flex" : "hidden"} lg:flex flex-1 min-w-0 liquid-glass flex-col justify-between overflow-hidden relative min-h-[520px] lg:min-h-[calc(100vh-210px)]`}
        >
          <div className="p-4 sm:p-5 border-b border-[color:var(--o-slate-200)]/60 flex flex-wrap items-center justify-between gap-3 bg-[color:var(--b-white)]/40 backdrop-blur-md z-10">
            <div className="flex items-center gap-3">
              <AnimatePresence initial={false}>
                {(w || navMin) && (
                  <motion.button
                    key="reabrir"
                    type="button"
                    onClick={expandir}
                    initial={{ opacity: 0, scale: 0.5, x: -12 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.5, x: -12 }}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ type: "spring", stiffness: 420, damping: 26 }}
                    className="hidden lg:grid shrink-0 w-10 h-10 rounded-2xl place-items-center cursor-pointer bg-sky-400/15 border border-sky-400/45 text-sky-700 dark:text-sky-200 shadow-sm shadow-sky-400/20"
                    title="Mostrar las sesiones y el menú lateral"
                    aria-label="Mostrar las sesiones y el menú lateral"
                  >
                    <span className="material-symbols-outlined text-[20px]">left_panel_open</span>
                  </motion.button>
                )}
              </AnimatePresence>
              <CinnabotAvatar size={48} mood={d ? "thinking" : "idle"} />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-lg font-bold text-[color:var(--t-slate-700)]">Cinnabot</h3>
                  <span className="w-2.5 h-2.5 rounded-full bg-[color:var(--b-x10b981)]" title="En línea" />
                </div>
                <span className="text-xs font-bold text-[color:var(--t-slate-400)]">
                  Tema Activo:{" "}
                  <strong className="text-[color:var(--t-sky-700)] font-display">{(de == null ? void 0 : de.topic) || "Medicina General"}</strong>
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  (te((de == null ? void 0 : de.topic) || "Medicina General"), pe("config"), O(true));
                }}
                className="px-4 py-2 rounded-full bg-gradient-to-r from-[var(--b-pink-400)] to-[var(--b-rose-400)] hover:from-[var(--b-pink-500)] hover:to-[var(--b-rose-500)] text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-md shadow-pink-400/25 hover:scale-103 transition-all cursor-pointer border border-[color:var(--o-white)]/60"
                title="Iniciar Test de Repaso IA (10, 20 o 30 preguntas con calificación 1-5)"
              >
                <span className="material-symbols-outlined text-base">assignment</span>
                <span>📝 Test Clínico IA</span>
              </button>

            </div>
          </div>
          <div className="px-4 py-2.5 bg-[color:var(--b-white)]/30 backdrop-blur-sm border-b border-[color:var(--o-slate-200)]/50 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              onClick={() =>
                st(
                  `Mu\xE9strame im\xE1genes reales y expl\xEDcame con un diagrama: ${(de == null ? void 0 : de.topic) || "el tema actual de estudio"}.`,
                )
              }
              disabled={d}
              className="flex-shrink-0 text-xs font-black bg-gradient-to-r from-[var(--b-xfdf2f8)] to-[var(--b-xfce7f3)] text-[color:var(--t-xdb2777)] border border-[color:var(--o-xfbcfe8)] hover:from-[var(--b-xfce7f3)] hover:to-[var(--b-xfbcfe8)] px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 shadow-xs cursor-pointer hover:scale-105"
            >
              <span>🖼️</span>
              <span>Muéstrame imágenes</span>
            </button>
            <button
              onClick={me}
              disabled={d}
              className="flex-shrink-0 text-xs font-extrabold bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] hover:bg-[color:var(--b-xbae6fd)] px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <span>🃏</span>
              <span>Generar Flashcards</span>
            </button>
            <button
              onClick={() => st("Genera una mnemotecnia m\xE9dica de alto impacto para memorizar este tema.")}
              disabled={d}
              className="flex-shrink-0 text-xs font-extrabold bg-[color:var(--b-white)] text-[color:var(--t-x701a75)] border border-[color:var(--o-xf5d0fe)] hover:bg-[color:var(--b-xfdf4ff)] px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <span>💡</span>
              <span>Mnemotecnia</span>
            </button>
            <button
              onClick={() => st("Pres\xE9ntame un caso cl\xEDnico pedi\xE1trico desafiante para diagn\xF3stico diferencial.")}
              disabled={d}
              className="flex-shrink-0 text-xs font-extrabold bg-[color:var(--b-white)] text-[color:var(--t-x835500)] border border-[color:var(--o-xffddb5)] hover:bg-[color:var(--b-xfffbeb)] px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <span>🩺</span>
              <span>Caso Clínico</span>
            </button>
          </div>
          <div className={`flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 min-h-[420px] ${focus ? "max-h-[calc(100dvh-300px)]" : "max-h-[calc(100vh-380px)] lg:max-h-[calc(100vh-340px)]"}`}>
            {(Ge = de == null ? void 0 : de.messages) == null
              ? void 0
              : Ge.map((fe) => (
                  <ChatMessage
                    msg={fe}
                    activeQuizAnswer={nt}
                    setActiveQuizAnswer={xt}
                    revealedQuiz={kt}
                    setRevealedQuiz={V}
                    key={fe.id}
                  />
                ))}
            {!d && ((de == null ? void 0 : de.messages) || []).length <= 1 && (
              <div className="rounded-3xl border border-sky-300/40 bg-sky-400/5 p-4 space-y-3">
                <p className="text-[11px] font-black uppercase tracking-[0.14em] opacity-60">Prueba con</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    "@clase ¿qué diferencia la inmunidad innata de la adaptativa?",
                    "@parcial explícame la curva de disociación de la hemoglobina",
                    "@lector ¿qué subrayé sobre los TLR?",
                    "¿Qué clase tengo mañana?",
                    "¿Cuánto necesito en Bioquímica para aprobar?",
                  ].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        h(t);
                        setTimeout(() => H.current && H.current.focus(), 0);
                      }}
                      className="glass-pill-btn rounded-full px-3 py-1.5 text-[11.5px] font-bold cursor-pointer text-left"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {d && live && (
              <ChatMessage
                msg={{ id: "live", role: "assistant", content: live, streaming: true, timestamp: "escribiendo…" }}
                activeQuizAnswer={nt}
                setActiveQuizAnswer={xt}
                revealedQuiz={kt}
                setRevealedQuiz={V}
              />
            )}
            {d && !live && (
              <div className="flex gap-3 justify-start">
                <CinnabotAvatar size={34} mood="thinking" />
                <div className="bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] border-2 border-[color:var(--o-xbae6fd)] rounded-3xl rounded-tl-xs p-4 text-xs font-bold flex items-center gap-3">
                  <div className="w-4 h-4 border-2 border-[color:var(--o-x0369a1)] border-t-transparent rounded-full animate-spin" />
                  <span>Cinnabot está buscando en tus fuentes y pensando… 🌸</span>
                </div>
              </div>
            )}
            <div ref={he} />
          </div>
          <input
            ref={R}
            type="file"
            accept="image/*,.pdf,.docx,.doc,.txt,.md,.csv,.json,.rtf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/*"
            onChange={Ee}
            className="hidden"
          />
          {N && (
            <div className="px-4 py-2.5 bg-gradient-to-r from-[var(--b-xfdf2f8)] to-[var(--b-xf0f9ff)] border-t border-[color:var(--o-xfbcfe8)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {N.fileType === "docx" ? (
                  <div className="w-10 h-10 rounded-xl bg-[color:var(--b-x2563eb)] text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
                    📝
                  </div>
                ) : N.fileType === "text" ? (
                  <div className="w-10 h-10 rounded-xl bg-[color:var(--b-x0284c7)] text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
                    📑
                  </div>
                ) : N.fileType === "pdf" ? (
                  <div className="w-10 h-10 rounded-xl bg-[color:var(--b-xef4444)] text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
                    📄
                  </div>
                ) : (
                  <img
                    src={N.previewUrl}
                    alt="Vista previa"
                    className="w-10 h-10 rounded-xl object-cover border-2 border-[color:var(--o-xf472b6)] shadow-xs"
                  />
                )}
                <div className="min-w-0">
                  <span className="text-xs font-black text-[color:var(--t-x701a75)] block truncate">
                    {N.fileType === "docx"
                      ? "\u{1F4DD} "
                      : N.fileType === "text"
                        ? "\u{1F4D1} "
                        : N.fileType === "pdf"
                          ? "\u{1F4D5} "
                          : "\u{1F4F7} "}
                    {N.fileName}
                  </span>
                  <span className="text-[10px] font-bold text-[color:var(--t-xdb2777)]">
                    {N.fileType === "docx"
                      ? "Documento Word (.docx) listo para an\xE1lisis cl\xEDnico con IA"
                      : N.fileType === "text"
                        ? "Documento de texto listo para s\xEDntesis con IA"
                        : N.fileType === "pdf"
                          ? "Documento PDF listo para an\xE1lisis y resumen con IA"
                          : "Imagen m\xE9dica adjunta lista para an\xE1lisis cl\xEDnico con IA"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  (_(null), R.current && (R.current.value = ""));
                }}
                className="p-1.5 rounded-full bg-[color:var(--b-white)] text-[color:var(--t-xdb2777)] hover:bg-[color:var(--b-xfce7f3)] transition-colors border border-[color:var(--o-xfbcfe8)] cursor-pointer"
                title="Quitar archivo adjunto"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
          )}
          {S && (
            <div className="px-4 py-2 bg-gradient-to-r from-[var(--b-xfdf2f8)] to-[var(--b-xf0f9ff)] border-t border-[color:var(--o-xfbcfe8)] flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom duration-200">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[color:var(--b-xdb2777)] text-white flex items-center justify-center text-sm font-black shrink-0 shadow-xs">
                  🌸
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-[color:var(--t-xdb2777)] truncate">
                      {"Consultando: "}
                      {S.title}
                    </span>
                    <span className="text-[9px] font-black bg-[color:var(--b-xffd0ea)] text-[color:var(--t-xdb2777)] px-2 py-0.5 rounded-full border border-[color:var(--o-xfbcfe8)]">
                      {S.subject}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-[color:var(--t-x701a75)]">
                    Escribe tu pregunta específica sobre este apunte para no gastar tokens innecesarios ✨
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => I(null)}
                className="p-1 rounded-full bg-[color:var(--b-white)] text-[color:var(--t-xdb2777)] hover:bg-[color:var(--b-xfce7f3)] border border-[color:var(--o-xfbcfe8)] cursor-pointer shrink-0"
                title="Quitar apunte de la consulta"
              >
                <span className="material-symbols-outlined text-xs">close</span>
              </button>
            </div>
          )}
          <FuentesBar
            api={fuentes}
            input={c}
            onPickMention={(alias) => {
              h((prev) => prev.replace(/(^|\s)@([\wáéíóúñ-]*)$/i, `$1@${alias} `));
              setTimeout(() => {
                var el = H.current;
                el && el.focus();
              }, 0);
            }}
          />
          <form
            onSubmit={(fe) => {
              (fe.preventDefault(), st());
            }}
            onPaste={$e}
            className="p-4 border-t border-[color:var(--o-xbae6fd)]/40 bg-[color:var(--b-white)] flex gap-2.5 items-center"
          >
            <button
              type="button"
              onClick={() => {
                var fe;
                return (fe = R.current) == null ? void 0 : fe.click();
              }}
              className={`p-3 rounded-2xl border-2 transition-all flex items-center justify-center cursor-pointer shadow-xs ${N ? "bg-[color:var(--b-xdb2777)] text-white border-[color:var(--o-xdb2777)]" : "bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] border-[color:var(--o-xfbcfe8)] hover:bg-[color:var(--b-xfce7f3)]"}`}
              title="Subir documento Word (.docx), PDF, texto o foto de clase (o pega con Ctrl+V)"
            >
              <span className="material-symbols-outlined text-xl">
                {(N == null ? void 0 : N.fileType) === "docx"
                  ? "description"
                  : (N == null ? void 0 : N.fileType) === "text"
                    ? "article"
                    : (N == null ? void 0 : N.fileType) === "pdf"
                      ? "picture_as_pdf"
                      : "attach_file"}
              </span>
            </button>
            <input
              ref={H}
              type="text"
              onPaste={$e}
              placeholder={
                S
                  ? `Pregunta algo espec\xEDfico sobre "${S.title}"...`
                  : N
                    ? N.fileType === "docx"
                      ? "Escribe qu\xE9 deseas que Cinnabot analice en este Word (o presiona Preguntar)..."
                      : N.fileType === "pdf"
                        ? "Escribe qu\xE9 deseas que Cinnabot analice en este PDF (o presiona Preguntar)..."
                        : "Escribe qu\xE9 deseas que Cinnabot analice en este archivo (o presiona Preguntar)..."
                    : "Preg\xFAntale a Cinnabot, sube Word/PDF/texto o pega con Ctrl+V..."
              }
              value={c}
              onChange={(fe) => h(fe.target.value)}
              className="flex-1 input-soft px-4 py-3 rounded-2xl text-xs sm:text-sm font-semibold text-[color:var(--t-x181c1f)] placeholder:text-[color:var(--t-x94a3b8)]"
            />
            <button
              type="submit"
              disabled={(!c.trim() && !N && !S) || d}
              className="bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] disabled:opacity-50 text-white font-black text-xs sm:text-sm px-6 py-3 rounded-2xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">send</span>
              <span className="hidden sm:inline">Preguntar</span>
            </button>
          </form>
        </div>
      </div>
      <AnimatePresence>
        {C && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[28px] max-w-md w-full p-6 border-2 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xe0f2fe)] pb-3">
                <h3 className="text-base font-black text-[color:var(--t-x0369a1)]">Crear Nuevo Tema de Estudio 🌸</h3>
                <button
                  onClick={() => B(false)}
                  className="w-7 h-7 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] flex items-center justify-center"
                >
                  ×
                </button>
              </div>
              <form onSubmit={ke} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[color:var(--t-x0369a1)] mb-1">Tema o Asignatura Médica</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej: Farmacología Renal, Semiología Respiratoria..."
                    value={y}
                    onChange={(fe) => b(fe.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[color:var(--o-xbae6fd)] text-xs font-semibold focus:outline-[color:var(--o-x0369a1)]"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => B(false)}
                    className="px-4 py-2 rounded-full text-xs font-bold text-[color:var(--t-x6f787e)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] text-white text-xs font-bold shadow-xs"
                  >
                    Iniciar Sesión
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {U && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[32px] max-w-3xl w-full border-4 border-[color:var(--o-xbae6fd)] shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]"
            >
              <div className="p-4 sm:p-5 border-b border-[color:var(--o-xbae6fd)]/50 bg-gradient-to-r from-[var(--b-xe0f2fe)]/60 via-[var(--b-xf0f9ff)]/60 to-[var(--b-xfdf2f8)]/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[color:var(--b-x0369a1)] text-white flex items-center justify-center shadow-xs">
                    <span className="material-symbols-outlined text-xl">assignment_turned_in</span>
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-[color:var(--t-x0369a1)] flex items-center gap-2">
                      <span>Test / Evaluación Clínica IA</span>
                      <span className="text-[10px] font-extrabold bg-[color:var(--b-xf472b6)] text-white px-2 py-0.5 rounded-full">
                        Escala 1.0 - 5.0
                      </span>
                    </h3>
                    <p className="text-[11px] font-semibold text-[color:var(--t-x6f787e)]">
                      {$ === "config" && "Configura tu evaluaci\xF3n personalizada"}
                      {$ === "taking" && P && `Tema: ${P.topic}`}
                      {$ === "results" && "Reporte de Desempe\xF1o Cl\xEDnico y Puntos a Reforzar"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => O(false)}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-white)] hover:bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] flex items-center justify-center transition-colors cursor-pointer"
                  title="Cerrar modal"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              </div>
              <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
                {$ === "config" && (
                  <div className="space-y-6 max-w-xl mx-auto py-2">
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-[var(--b-xe0f2fe)] to-[var(--b-xf0f9ff)] border-2 border-[color:var(--o-xbae6fd)] flex items-center gap-3.5 shadow-2xs">
                      <div className="w-10 h-10 rounded-xl bg-[color:var(--b-x0369a1)] text-white flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-xl">psychology</span>
                      </div>
                      <div>
                        <span className="text-xs font-black text-[color:var(--t-x0369a1)] block">
                          {"Sesión Actual: "}
                          {(de == null ? void 0 : de.topic) || "Medicina General"}
                        </span>
                        <p className="text-[11px] font-semibold text-[color:var(--t-x64748b)]">
                          Cinnabot analizará automáticamente la conversación y los temas de esta sesión para diseñar tu test.
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-black text-[color:var(--t-x0369a1)] uppercase tracking-wider mb-2">
                        Selecciona la Cantidad de Preguntas
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          { count: 10, label: "10 Preguntas", sub: "Repaso R\xE1pido (~5 min)", icon: "bolt" },
                          { count: 20, label: "20 Preguntas", sub: "Examen Est\xE1ndar (~15 min)", icon: "fact_check" },
                          { count: 30, label: "30 Preguntas", sub: "Simulador Completo (~25 min)", icon: "school" },
                        ].map((fe) => (
                          <div
                            onClick={() => j(fe.count)}
                            className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col items-center text-center gap-1.5 ${W === fe.count ? "bg-[color:var(--b-xe0f2fe)] border-[color:var(--o-x0369a1)] shadow-md scale-102" : "bg-[color:var(--b-xf8fafc)] border-[color:var(--o-xe2e8f0)] hover:border-[color:var(--o-xbae6fd)] hover:bg-[color:var(--b-xf0f9ff)]"}`}
                            key={fe.count}
                          >
                            <span className="material-symbols-outlined text-[color:var(--t-x0369a1)] text-2xl">{fe.icon}</span>
                            <span className="text-xs sm:text-sm font-black text-[color:var(--t-x0369a1)]">{fe.label}</span>
                            <span className="text-[10px] font-semibold text-[color:var(--t-x6f787e)]">{fe.sub}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-[color:var(--b-xfdf2f8)] border border-[color:var(--o-xfbcfe8)] text-xs font-medium text-[color:var(--t-x701a75)] space-y-1">
                      <p className="font-bold flex items-center gap-1">
                        <span>💡</span>
                        <span>Sobre la Evaluación:</span>
                      </p>
                      <p>
                        {"Cinnabot generará casos clínicos con 4 opciones múltiples. Al terminar obtendrás tu nota de "}
                        <strong>1.0 a 5.0</strong>, desglose de aciertos y la opción de guardar tus puntos a reforzar como un
                        apunte nuevo.
                      </p>
                    </div>
                    <div className="pt-2 flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => O(false)}
                        className="px-5 py-2.5 rounded-full border-2 border-[color:var(--o-xbae6fd)] text-xs font-bold text-[color:var(--t-x6f787e)] hover:bg-[color:var(--b-xf0f9ff)] cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => Ae()}
                        disabled={ne}
                        className="px-6 py-2.5 rounded-full bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] disabled:opacity-50 text-white text-xs sm:text-sm font-black shadow-md flex items-center gap-2 cursor-pointer transition-all hover:scale-105"
                      >
                        {ne ? (
                          <React.Fragment>
                            <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                            <span>
                              {"Generando "}
                              {W}
                              {" preguntas clínicas..."}
                            </span>
                          </React.Fragment>
                        ) : (
                          <React.Fragment>
                            <span className="material-symbols-outlined text-base">play_arrow</span>
                            <span>
                              Comenzar Test ({W}
                              {" Qs)"}
                            </span>
                          </React.Fragment>
                        )}
                      </button>
                    </div>
                  </div>
                )}
                {$ === "taking" && P && (
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-black text-[color:var(--t-x0369a1)]">
                        <span>
                          {"Pregunta "}
                          {Ce + 1}
                          {" de "}
                          {P.questions.length}
                        </span>
                        <span className="text-[color:var(--t-xdb2777)]">
                          {Object.keys(Se).length}
                          {" de "}
                          {P.questions.length}
                          {" Respondidas"}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[color:var(--b-xe0f2fe)] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[var(--b-x0369a1)] to-[var(--b-xf472b6)] transition-all duration-300 rounded-full"
                          style={{ width: `${((Ce + 1) / P.questions.length) * 100}%` }}
                        />
                      </div>
                    </div>
                    {(() => {
                      const fe = P.questions[Ce];
                      if (!fe) return null;
                      const se = Se[fe.id];
                      return (
                        <div className="space-y-4">
                          {fe.vignette && (
                            <div className="p-4 sm:p-5 rounded-2xl bg-[color:var(--b-xf0f9ff)] border-2 border-[color:var(--o-xbae6fd)] text-xs sm:text-sm font-medium text-[color:var(--t-x181c1f)] leading-relaxed shadow-2xs">
                              <span className="text-[10px] font-black uppercase text-[color:var(--t-x0369a1)] block mb-1">
                                📋 Caso Clínico / Viñeta:
                              </span>
                              {fe.vignette}
                            </div>
                          )}
                          <h4 className="text-sm sm:text-base font-black text-[color:var(--t-x0369a1)] leading-snug">
                            {"Pregunta "}
                            {Ce + 1}
                            {": "}
                            {fe.question}
                          </h4>
                          <div className="space-y-2.5 pt-1">
                            {fe.options.map((K, we) => {
                              const Me = se === we;
                              return (
                                <div
                                  onClick={() => Be(fe.id, we)}
                                  className={`p-3.5 sm:p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-3 ${Me ? "bg-[color:var(--b-xe0f2fe)] border-[color:var(--o-x0369a1)] shadow-md translate-x-1 font-bold text-[color:var(--t-x0369a1)]" : "bg-[color:var(--b-white)] border-[color:var(--o-xe2e8f0)] hover:border-[color:var(--o-xbae6fd)] hover:bg-[color:var(--b-xf8fafc)] text-[color:var(--t-x334155)]"}`}
                                  key={we}
                                >
                                  <div
                                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 text-xs font-black transition-colors ${Me ? "border-[color:var(--o-x0369a1)] bg-[color:var(--b-x0369a1)] text-white" : "border-[color:var(--o-xcbd5e1)] bg-[color:var(--b-white)] text-[color:var(--t-x64748b)]"}`}
                                  >
                                    {String.fromCharCode(65 + we)}
                                  </div>
                                  <span className="text-xs sm:text-sm leading-relaxed">{K.replace(/^[A-D]\)\s*/i, "")}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                    <div className="flex gap-1.5 overflow-x-auto py-2 no-scrollbar justify-center border-t border-[color:var(--o-xbae6fd)]/30">
                      {P.questions.map((fe, se) => {
                        const K = Se[fe.id] !== void 0,
                          we = se === Ce;
                        return (
                          <button
                            type="button"
                            onClick={() => xe(se)}
                            className={`w-7 h-7 rounded-full text-[11px] font-black flex items-center justify-center transition-all cursor-pointer ${we ? "ring-2 ring-[color:var(--o-x0369a1)] ring-offset-1 bg-[color:var(--b-x0369a1)] text-white" : K ? "bg-[color:var(--b-xbae6fd)] text-[color:var(--t-x0369a1)]" : "bg-[color:var(--b-xf1f5f9)] text-[color:var(--t-x64748b)] hover:bg-[color:var(--b-xe2e8f0)]"}`}
                            key={fe.id}
                          >
                            {se + 1}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[color:var(--o-xbae6fd)]/40">
                      <button
                        type="button"
                        disabled={Ce === 0}
                        onClick={() => xe((fe) => Math.max(0, fe - 1))}
                        className="px-4 py-2 rounded-full border-2 border-[color:var(--o-xbae6fd)] text-xs font-bold text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xf0f9ff)] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                      >
                        ← Anterior
                      </button>
                      {Ce < P.questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => xe((fe) => fe + 1)}
                          className="px-5 py-2 rounded-full bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] text-white text-xs font-black shadow-md cursor-pointer transition-all"
                        >
                          Siguiente →
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={He}
                          className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[var(--b-xffd0ea)] via-[var(--b-xf472b6)] to-[var(--b-xdb2777)] hover:from-[var(--b-xf472b6)] hover:to-[var(--b-xbe185d)] text-white text-xs sm:text-sm font-black shadow-md cursor-pointer transition-all hover:scale-105"
                        >
                          Finalizar y Ver Calificación ✨
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {$ === "results" && Ie && P && (
                  <div className="space-y-6">
                    <div className="p-6 rounded-3xl bg-gradient-to-r from-[var(--b-xe0f2fe)] via-[var(--b-xf0f9ff)] to-[var(--b-xfdf2f8)] border-2 border-[color:var(--o-xbae6fd)] text-center space-y-3 shadow-md">
                      <div className="w-24 h-24 rounded-full bg-[color:var(--b-white)] border-4 border-[color:var(--o-x0369a1)] mx-auto flex flex-col items-center justify-center shadow-lg">
                        <span className="text-2xl font-black text-[color:var(--t-x0369a1)] leading-none">{Ie.score.toFixed(1)}</span>
                        <span className="text-[10px] font-extrabold text-[color:var(--t-x6f787e)]">de 5.0</span>
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-black text-[color:var(--t-x0369a1)]">{Ie.statusText}</h3>
                        <p className="text-xs font-bold text-[color:var(--t-x6f787e)]">
                          Aciertos:{" "}
                          <strong className="text-[color:var(--t-x10b981)]">
                            {Ie.correctCount}
                            {" / "}
                            {Ie.totalCount}
                          </strong>{" "}
                          ({Ie.percentage}%)
                        </p>
                      </div>
                    </div>
                    {Ie.pointsToReinforce && Ie.pointsToReinforce.length > 0 && (
                      <div className="p-5 sm:p-6 rounded-3xl bg-[color:var(--b-xfffbeb)] border-2 border-[color:var(--o-xfef08a)] space-y-4 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--o-xfef08a)] pb-3">
                          <h4 className="text-xs sm:text-sm font-black text-[color:var(--t-xb45309)] flex items-center gap-1.5 uppercase tracking-wider">
                            <span className="material-symbols-outlined text-base">emergency</span>
                            <span>💡 Puntos Clave a Reforzar ({Ie.pointsToReinforce.length})</span>
                          </h4>
                          <button
                            type="button"
                            onClick={F}
                            className="px-4 py-2 rounded-full bg-gradient-to-r from-[var(--b-x0369a1)] to-[var(--b-x0284c7)] hover:from-[var(--b-x0284c7)] hover:to-[var(--b-x0369a1)] text-white text-xs font-black flex items-center gap-1.5 shadow-md hover:scale-105 transition-all cursor-pointer"
                            title="Crear un nuevo apunte médico con estos puntos para repasar después"
                          >
                            <span className="material-symbols-outlined text-base">note_add</span>
                            <span>✨ Crear Apunte con Puntos a Reforzar</span>
                          </button>
                        </div>
                        <div className="space-y-3">
                          {Ie.pointsToReinforce.map((fe, se) => (
                            <div className="p-4 bg-[color:var(--b-white)] rounded-2xl border border-[color:var(--o-xfde68a)] shadow-xs space-y-1.5" key={se}>
                              <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-[color:var(--b-xf59e0b)] shrink-0" />
                                <h5 className="text-xs sm:text-sm font-black text-[color:var(--t-x92400e)]">{fe.concept}</h5>
                              </div>
                              <p className="text-xs font-semibold text-[color:var(--t-xb45309)] pl-4">
                                <strong>Detalle del error:</strong> {fe.whyFailed}
                              </p>
                              <div className="mt-1.5 p-2.5 rounded-xl bg-[color:var(--b-xfefce8)] text-xs font-medium text-[color:var(--t-x78350f)] border border-[color:var(--o-xfef08a)] ml-4">
                                <strong>{"💡 Perla Médica & Corrección:"}</strong> {fe.keyRule}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="space-y-3">
                      <h4 className="text-xs font-black text-[color:var(--t-x0369a1)] uppercase tracking-wider">
                        Revisión Detallada de Preguntas ({Ie.totalCount})
                      </h4>
                      <div className="space-y-3">
                        {Ie.answeredDetails.map((fe, se) => {
                          const K = P.questions[se];
                          return (
                            <div
                              className={`p-4 rounded-2xl border-2 space-y-2 ${fe.isCorrect ? "bg-[color:var(--b-xf0fdf4)] border-[color:var(--o-x86efac)]" : "bg-[color:var(--b-xfef2f2)] border-[color:var(--o-xfecaca)]"}`}
                              key={fe.questionId}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-[color:var(--t-x181c1f)]">
                                  {"Pregunta "}
                                  {se + 1}
                                  {": "}
                                  {fe.question}
                                </span>
                                <span
                                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ${fe.isCorrect ? "bg-[color:var(--b-x10b981)] text-white" : "bg-[color:var(--b-xef4444)] text-white"}`}
                                >
                                  {fe.isCorrect ? "Correcto \u2713" : "Incorrecto \u2717"}
                                </span>
                              </div>
                              <div className="text-xs space-y-1">
                                <p className="font-medium text-[color:var(--t-x334155)]">
                                  <strong>Tu respuesta:</strong>{" "}
                                  <span
                                    className={
                                      fe.isCorrect ? "text-[color:var(--t-x166534)] font-bold" : "text-[color:var(--t-x991b1b)] font-bold line-through"
                                    }
                                  >
                                    {fe.userAnswerIndex >= 0 && K != null && K.options[fe.userAnswerIndex]
                                      ? K.options[fe.userAnswerIndex]
                                      : "Sin responder"}
                                  </span>
                                </p>
                                {!fe.isCorrect && (K == null ? void 0 : K.options[fe.correctAnswerIndex]) && (
                                  <p className="font-medium text-[color:var(--t-x166534)]">
                                    <strong>Respuesta correcta:</strong> {K.options[fe.correctAnswerIndex]}
                                  </p>
                                )}
                                <div className="mt-2 p-2.5 rounded-xl bg-[color:var(--b-white)]/80 text-[11px] font-medium text-[color:var(--t-x475569)] border border-black/5">
                                  <strong>Justificación Médica:</strong> {fe.explanation}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div className="pt-3 border-t border-[color:var(--o-xbae6fd)]/40 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => Fe(5)}
                          disabled={ae}
                          className="px-4 py-2.5 rounded-full bg-gradient-to-r from-[var(--b-xec4899)] to-[var(--b-x8b5cf6)] hover:from-[var(--b-xdb2777)] hover:to-[var(--b-x7c3aed)] text-white text-xs font-black shadow-md hover:scale-105 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <span className="material-symbols-outlined text-sm">{ae ? "progress_activity" : "add_circle"}</span>
                          <span>{ae ? "Generando preguntas..." : "\u2795 Seguir Evaluando (+5 Preguntas)"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => Fe(10)}
                          disabled={ae}
                          className="px-3.5 py-2.5 rounded-full bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] border border-[color:var(--o-xfbcfe8)] hover:bg-[color:var(--b-xfce7f3)] text-xs font-black shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <span>+10 Preguntas</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            pe("config");
                          }}
                          className="px-4 py-2.5 rounded-full border-2 border-[color:var(--o-xbae6fd)] text-xs font-black text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xf0f9ff)] cursor-pointer"
                        >
                          🔄 Nuevo Test
                        </button>
                        <button
                          type="button"
                          onClick={() => O(false)}
                          className="px-5 py-2.5 rounded-full bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] text-white text-xs font-black shadow-md cursor-pointer"
                        >
                          Listo / Cerrar
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
