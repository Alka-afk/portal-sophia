// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import "katex/dist/katex.min.css";
import React from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { AnimatePresence } from "motion/react";
import { motion } from "motion/react";
import { useApp } from "../context/AppContext";
import { extractFileContent } from "../lib/fileExtract";
import { cleanNoteContent, enhanceNote, generateFullNote, setGeminiKey, transcribeNoteImages } from "../lib/geminiClient";
import { notify, toast } from "../lib/toast";

export const ApuntesMedicos = () => {
  var pi, rt, ct, Ct;
  const { setActiveTab,
      notes,
      addNote,
      updateNote,
      deleteNote,
      toggleStarNote,
      triggerCelebration,
    } = useApp(),
    [s, o] = React.useState(((pi = notes[0]) == null ? void 0 : pi.id) || ""),
    [l, c] = React.useState("Todas"),
    [h, d] = React.useState(""),
    [p, g] = React.useState("list"),
    [y, b] = React.useState(false),
    [C, B] = React.useState(false),
    [w, T] = React.useState(false),
    [k, A] = React.useState(false),
    [N, _] = React.useState(false),
    [S, I] = React.useState(null),
    [R, H] = React.useState(null),
    [L, U] = React.useState({}),
    [O, W] = React.useState(false),
    [j, X] = React.useState(false),
    [te, ne] = React.useState(""),
    [q, P] = React.useState("Fisiolog\xEDa"),
    [Z, $] = React.useState(null),
    [pe, Ce] = React.useState(""),
    [xe, Se] = React.useState("Fisiolog\xEDa"),
    [Ve, Ie] = React.useState([]),
    [Pe, nt] = React.useState(false),
    [xt, kt] = React.useState(null),
    [V, he] = React.useState({ current: 0, total: 0, currentFileName: "" }),
    de = React.useRef(null),
    [ye, ce] = React.useState(false),
    [Ee, $e] = React.useState(""),
    [st, Ae] = React.useState(false),
    [ae, Te] = React.useState("Semiolog\xEDa"),
    [Fe, Be] = React.useState(""),
    [He, F] = React.useState("Cl\xEDnico y Semiolog\xEDa"),
    [me, ke] = React.useState(""),
    [Ge, fe] = React.useState("Fisiolog\xEDa"),
    [se, K] = React.useState("Cl\xEDnica, Perlas"),
    [we, Me] = React.useState(""),
    [je, Je] = React.useState([]),
    [ht, Xe] = React.useState(""),
    Bt = React.useRef(null),
    bt = React.useRef(null),
    et = notes.find((ie) => ie.id === s) || notes[0];
  React.useEffect(() => {
    if (et) {
      let ie = et.content || "";
      if (ie.trim().startsWith("{") && (ie.includes('"content"') || ie.includes('"title"')))
        try {
          const We = JSON.parse(ie);
          We.content && (ie = We.content);
        } catch {}
      ($e(cleanNoteContent(ie)), ce(false));
    }
  }, [s, et == null ? void 0 : et.content]);
  const It = [
      "Todas",
      "Semiolog\xEDa",
      "Fisiolog\xEDa",
      "Farmacolog\xEDa",
      "Biolog\xEDa Molecular",
      "Anatom\xEDa",
      "Pediatr\xEDa",
      "Patolog\xEDa",
    ],
    Xt = notes.filter((ie) => {
      const We = l === "Todas" || ie.subject === l,
        ot =
          ie.title.toLowerCase().includes(h.toLowerCase()) ||
          ie.content.toLowerCase().includes(h.toLowerCase()) ||
          (ie.folderName && ie.folderName.toLowerCase().includes(h.toLowerCase())) ||
          (ie.tags && ie.tags.some((dt) => dt.toLowerCase().includes(h.toLowerCase())));
      return We && ot;
    }),
    {
      folderGroups,
      standaloneNotes,
      allFolderNames,
    } = React.useMemo(() => {
      const ie = {},
        We = [],
        ot = /* @__PURE__ */ new Set();
      return (
        notes.forEach((dt) => {
          dt.folderName && ot.add(dt.folderName);
        }),
        Xt.forEach((dt) => {
          if (dt.folderName || dt.folderId) {
            const at = dt.folderId || dt.folderName || "Carpeta";
            (ie[at] ||
              (ie[at] = {
                folderId: dt.folderId || at,
                folderName: dt.folderName || at,
                subject: dt.subject || "Medicina",
                notes: [],
              }),
              ie[at].notes.push(dt));
          } else We.push(dt);
        }),
        { folderGroups: Object.values(ie), standaloneNotes: We, allFolderNames: Array.from(ot) }
      );
    }, [Xt, notes]),
    J = (ie) => {
      U((We) => ({ ...We, [ie]: We[ie] === void 0 ? false : !We[ie] }));
    },
    Ne = (ie, We) => {
      const ot = notes.filter((dt) => dt.folderName === ie || (We && dt.folderId === We)).length;
      confirm(`\xBFEliminar la carpeta "${ie}" y los ${ot} apuntes que contiene?`) &&
        (notes.filter((at) => at.folderName === ie || (We && at.folderId === We)).forEach((at) => deleteNote(at.id)),
        triggerCelebration());
    },
    it = (ie) => {
      const We = [],
        ot = [];
      return (
        ie.forEach((dt) => {
          if (dt.startsWith("data:text/plain;name="))
            try {
              const at = dt.match(/data:text\/plain;name=([^;]+);type=([^;]+);base64,(.+)/);
              if (at) {
                const Cn = decodeURIComponent(at[1]),
                  an = at[2],
                  br = at[3],
                  $n = decodeURIComponent(escape(atob(br)));
                ot.push({ name: Cn, text: $n, type: an });
              } else {
                const Cn = dt.replace(/^data:[a-zA-Z0-9\/\+\-_;=]+;base64,/, ""),
                  an = decodeURIComponent(escape(atob(Cn)));
                ot.push({ name: "Documento", text: an });
              }
            } catch {
              We.push(dt);
            }
          else We.push(dt);
        }),
        { images: We, documentsText: ot }
      );
    },
    At = async (ie, We = true) => {
      const ot = ie.target.files;
      if (!ot || ot.length === 0) return;
      const dt = [];
      for (let at = 0; at < ot.length; at++) {
        const Cn = ot[at];
        try {
          const an = await extractFileContent(Cn);
          if (an.fileType === "docx" || an.fileType === "text") {
            const br = encodeURIComponent(an.fileName),
              $n = btoa(unescape(encodeURIComponent(an.extractedText || ""))),
              Vr = `data:text/plain;name=${br};type=${an.fileType};base64,${$n}`;
            dt.push(Vr);
          } else an.base64 && dt.push(an.base64);
        } catch (an) {
          console.error("Error processing file:", an);
        }
      }
      if (We) Je((at) => [...at, ...dt]);
      else if (et) {
        const at = [...(et.images || []), ...dt];
        (updateNote(et.id, { images: at }), triggerCelebration());
      }
      ie.target.value = "";
    },
    Kt = (ie) => {
      if (!et || !et.images) return;
      const We = et.images.filter((ot, dt) => dt !== ie);
      updateNote(et.id, { images: We });
    },
    Ot = async () => {
      if (!et || !et.images || et.images.length === 0) {
        notify("Sube o adjunta al menos un archivo (foto, PDF, Word o texto) antes de transcribir.");
        return;
      }
      _(true);
      try {
        const { images, documentsText } = it(et.images),
          ot = await transcribeNoteImages({ images, documentsText, subject: et.subject, title: et.title });
        ot &&
          (updateNote(et.id, {
            title: ot.title || et.title,
            subject: ot.subject || et.subject,
            tags: ot.tags || et.tags,
            content: ot.content,
            mnemonicTitle: ot.mnemonicTitle || et.mnemonicTitle,
            mnemonicItems: ot.mnemonicItems || et.mnemonicItems,
            comparisonTable: ot.comparisonTable || et.comparisonTable,
          }),
          $e(ot.content),
          triggerCelebration());
      } catch (ie) {
        (console.error("Error transcribing files:", ie),
          notify(`Error al procesar archivos: ${(ie == null ? void 0 : ie.message) || ie}`));
      } finally {
        _(false);
      }
    },
    Qn = async () => {
      if (je.length === 0) {
        notify("Agrega al menos un archivo (foto, PDF, Word o texto) antes de transcribir.");
        return;
      }
      _(true);
      try {
        const { images, documentsText } = it(je),
          ot = await transcribeNoteImages({ images, documentsText, subject: Ge, title: me });
        ot &&
          (ot.title && ke(ot.title),
          ot.subject && fe(ot.subject),
          ot.tags && K(ot.tags.join(", ")),
          ot.content && Me(ot.content),
          triggerCelebration());
      } catch (ie) {
        (console.error("Error transcribing files for new note:", ie),
          notify(`Error al procesar archivos: ${(ie == null ? void 0 : ie.message) || ie}`));
      } finally {
        _(false);
      }
    },
    Rr = (ie) => {
      const We = ie.target.files;
      if (!We || We.length === 0) return;
      const ot = Array.from(We).map((dt) => ({
        file: dt,
        id: `batch-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        status: "pending",
      }));
      if ((Ie((dt) => [...dt, ...ot]), !pe && We[0])) {
        const dt = We[0].name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
        Ce(`Carpeta: ${dt}`);
      }
      ie.target.value = "";
    },
    Er = (ie) => {
      Ie((We) => We.filter((ot) => ot.id !== ie));
    },
    zr = async (ie) => {
      var an, br;
      if ((ie.preventDefault(), Ve.length === 0)) {
        notify("Por favor selecciona al menos un archivo PDF o documento.");
        return;
      }
      const We = ((an = Ve[0]) == null ? void 0 : an.file.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ")) || "Temario",
        ot = pe.trim() || `${xe}: ${We}`,
        dt = `folder-${Date.now()}`;
      (nt(true),
        W(false),
        he({ current: 0, total: Ve.length, currentFileName: ((br = Ve[0]) == null ? void 0 : br.file.name) || "Iniciando..." }));
      let at = "",
        Cn = 0;
      try {
        for (let $n = 0; $n < Ve.length; $n++) {
          const Vr = Ve[$n];
          ($n > 0 &&
            (he({
              current: $n + 1,
              total: Ve.length,
              currentFileName: `\u23F3 Pausa de 3s para enfriar API... [${Vr.file.name}]`,
            }),
            await new Promise((yi) => setTimeout(yi, 3500))),
            Ie((yi) => yi.map((Ui, Ia) => (Ia === $n ? { ...Ui, status: "processing" } : Ui))),
            he({ current: $n + 1, total: Ve.length, currentFileName: Vr.file.name }));
          let En = null;
          try {
            En = await extractFileContent(Vr.file);
            const yi = En.fileName.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
            let Ui = [],
              Ia = [];
            En.fileType === "docx" || En.fileType === "text"
              ? Ia.push({ name: En.fileName, text: En.extractedText || "", type: En.fileType })
              : En.base64 && Ui.push(En.base64);
            const lr = await transcribeNoteImages({ images: Ui, documentsText: Ia, subject: xe, title: yi }),
              qr = `note-${Date.now()}-${$n}`;
            at || (at = qr);
            const Lr =
              lr.title && lr.title.trim().length > 3 && !lr.title.toLowerCase().includes("apunte de clase")
                ? lr.title.trim()
                : yi;
            let bi = [];
            if (En.fileType === "docx" || En.fileType === "text") {
              const _a = encodeURIComponent(En.fileName),
                Yn = btoa(unescape(encodeURIComponent(En.extractedText || ""))),
                Ri = `data:text/plain;name=${_a};type=${En.fileType};base64,${Yn}`;
              bi.push(Ri);
            } else
              En.previewUrl && En.fileType === "image"
                ? bi.push(En.previewUrl)
                : En.base64 && En.base64.length < 3e5
                  ? bi.push(En.base64)
                  : En.base64 && bi.push(`data:application/pdf;name=${encodeURIComponent(En.fileName)};placeholder=true;base64,`);
            (addNote({
              title: Lr,
              subject: lr.subject || xe,
              tags: lr.tags || [xe, "PDF Transcrito", ot],
              content: cleanNoteContent(lr.content),
              folderId: dt,
              folderName: ot,
              mnemonicTitle: lr.mnemonicTitle,
              mnemonicItems: lr.mnemonicItems,
              comparisonTable: lr.comparisonTable,
              images: bi,
            }),
              Cn++,
              Ie((_a) => _a.map((Yn, Ri) => (Ri === $n ? { ...Yn, status: "done" } : Yn))));
          } catch (yi) {
            console.error(`Error processing batch file ${Vr.file.name}:`, yi);
            const Ui = Vr.file.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " "),
              Ia = `note-${Date.now()}-${$n}`;
            at || (at = Ia);
            let lr = [];
            if ((En == null ? void 0 : En.fileType) === "docx" || (En == null ? void 0 : En.fileType) === "text") {
              const qr = encodeURIComponent(En.fileName),
                Lr = btoa(unescape(encodeURIComponent(En.extractedText || "")));
              lr.push(`data:text/plain;name=${qr};type=${En.fileType};base64,${Lr}`);
            } else
              En != null && En.previewUrl
                ? lr.push(En.previewUrl)
                : En != null && En.base64 && En.base64.length < 3e5
                  ? lr.push(En.base64)
                  : En != null &&
                    En.base64 &&
                    lr.push(`data:application/pdf;name=${encodeURIComponent(En.fileName)};placeholder=true;base64,`);
            (addNote({
              title: Ui,
              subject: xe,
              tags: [xe, "Documento", ot],
              content: `# \u{1F4C4} ${Ui}

> **Archivo adjunto:** ${Vr.file.name}

*Nota: El servidor de IA report\xF3 alta demanda temporal. El archivo qued\xF3 guardado aqu\xED y puedes pulsar **"\u2728 Transcribir / Resumir con IA"** en cualquier momento para transcribirlo.*`,
              folderId: dt,
              folderName: ot,
              images: lr,
            }),
              Ie((qr) =>
                qr.map((Lr, bi) =>
                  bi === $n ? { ...Lr, status: "error", error: (yi == null ? void 0 : yi.message) || String(yi) } : Lr,
                ),
              ));
          }
        }
        (U(($n) => ({ ...$n, [dt]: true })),
          at && o(at),
          kt(`\xA1Se han transcrito y organizado ${Cn} de ${Ve.length} apuntes en la carpeta "${ot}"! \u{1F338}`),
          setTimeout(() => {
            kt(null);
          }, 7e3),
          triggerCelebration(),
          Ie([]),
          Ce(""));
      } catch ($n) {
        (console.error("Global batch error:", $n), notify(`Error en el lote: ${($n == null ? void 0 : $n.message) || $n}`));
      } finally {
        nt(false);
      }
    },
    Nr = (ie) => {
      if ((ie.preventDefault(), !te.trim())) return;
      const We = `folder-${Date.now()}`,
        ot = te.trim();
      (addNote({
        title: `\xCDndice de Carpeta: ${ot}`,
        subject: q,
        tags: [q, "Carpeta", ot],
        content: `# Carpeta: ${ot} \u{1F4C1}

> **Asignatura:** ${q}
> **Fecha de creaci\xF3n:** ${/* @__PURE__ */ new Date().toLocaleDateString()}

Esta carpeta re\xFAne todos tus PDFs, apuntes y esquemas cl\xEDnicos sobre **${ot}**.

### \u{1F4DD} Apuntes en esta carpeta:
- *(Usa el bot\xF3n "+ Subir Lote de PDFs" o a\xF1ade nuevos temas aqu\xED)*`,
        folderId: We,
        folderName: ot,
      }),
        U((dt) => ({ ...dt, [We]: true })),
        ne(""),
        X(false),
        triggerCelebration());
    },
    ir = (ie, We) => {
      const ot = folderGroups.find((dt) => dt.folderName === We);
      (updateNote(ie, { folderName: We || void 0, folderId: ot ? ot.folderId : We ? `folder-${Date.now()}` : void 0 }),
        $(null),
        triggerCelebration());
    },
    Hn = (ie) => {
      if ((ie.preventDefault(), !me.trim() || (!we.trim() && je.length === 0))) return;
      const We = ht ? folderGroups.find((ot) => ot.folderName === ht) : void 0;
      (addNote({
        title: me.trim(),
        subject: Ge,
        tags: se
          .split(",")
          .map((ot) => ot.trim())
          .filter(Boolean),
        content: we.trim() || "Apunte con fotos de clase adjuntas.",
        isStarred: false,
        folderName: ht || void 0,
        folderId: We ? We.folderId : ht ? `folder-${Date.now()}` : void 0,
        images: je.length > 0 ? je : void 0,
      }),
        ke(""),
        Me(""),
        Je([]),
        Xe(""),
        b(false),
        triggerCelebration());
    },
    cr = async (ie) => {
      var We, ot, dt;
      if ((ie.preventDefault(), !!Fe.trim())) {
        A(true);
        try {
          const at = await generateFullNote({ subject: ae, topic: Fe.trim(), focusArea: He });
          at &&
            (addNote({
              title: at.title || Fe.trim(),
              subject: at.subject || ae,
              tags: at.tags || [ae, "Apunte IA", "Semiolog\xEDa"],
              content: at.content || "Apunte cl\xEDnico generado por Gemini.",
              isStarred: true,
              mnemonicTitle: at.mnemonicTitle,
              mnemonicItems: at.mnemonicItems,
              comparisonTable: at.comparisonTable,
            }),
            B(false),
            Be(""),
            triggerCelebration());
        } catch (at) {
          if (
            (console.error("Error generating full note:", at),
            ((We = at == null ? void 0 : at.message) == null ? void 0 : We.includes("API key")) ||
              ((ot = at == null ? void 0 : at.message) == null ? void 0 : ot.includes("API_KEY")) ||
              ((dt = at == null ? void 0 : at.message) == null ? void 0 : dt.includes("INVALID_ARGUMENT")))
          ) {
            toast.error("Falta configurar tu IA gratuita: pega una key de Groq o de Gemini en Mi Perfil → IAs gratuitas.", 9000), setActiveTab("perfil");
          } else notify(`Error al generar apunte con Gemini: ${(at == null ? void 0 : at.message) || at}`);
        } finally {
          A(false);
        }
      }
    },
    ur = async (ie) => {
      if (et) {
        (T(true), I(null));
        try {
          const We = await enhanceNote({ title: et.title, content: et.content, action: ie });
          (I(We || "No se pudo procesar la mejora."), triggerCelebration());
        } catch (We) {
          (console.error("Error enhancing note:", We), I(`Error al procesar: ${(We == null ? void 0 : We.message) || We}`));
        } finally {
          T(false);
        }
      }
    };
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--t-slate-400)]">Cuaderno Clínico</span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[color:var(--t-slate-700)] tracking-tight">
            Apuntes Médicos y Fichas LADME 🌸
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[color:var(--t-slate-400)] mt-1">
            Crea apuntes manuales o genera guías clínicas completas de 1 página con Gemini IA.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            onClick={() => W(true)}
            className="bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-full shadow-md shadow-sky-400/25 hover:scale-103 transition-all flex items-center gap-2 cursor-pointer border border-[color:var(--o-white)]/60"
          >
            <span className="material-symbols-outlined text-base">create_new_folder</span>
            <span>📂 Subir Lote de PDFs / Carpeta</span>
          </button>
          <button
            onClick={() => X(true)}
            className="glass-pill-btn text-[color:var(--t-slate-700)] font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <span className="material-symbols-outlined text-base">folder</span>
            <span>+ Carpeta</span>
          </button>
          <button
            onClick={() => B(true)}
            className="bg-gradient-to-r from-[var(--b-pink-400)] to-[var(--b-rose-400)] hover:from-[var(--b-pink-500)] hover:to-[var(--b-rose-500)] text-white font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-full shadow-md shadow-pink-400/25 hover:scale-103 transition-all flex items-center gap-1.5 cursor-pointer border border-[color:var(--o-white)]/60"
          >
            <span className="material-symbols-outlined text-base">auto_awesome</span>
            <span>✨ 1 Apunte IA</span>
          </button>
          <button
            onClick={() => b(true)}
            className="glass-pill-btn text-[color:var(--t-x0284c7)] font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <span className="material-symbols-outlined text-base">edit_note</span>
            <span>+ Manual</span>
          </button>
        </div>
      </div>
      <div className="flex lg:hidden items-center p-1 bg-[color:var(--b-white)]/80 backdrop-blur-md rounded-2xl border border-[color:var(--o-xbae6fd)]/60 shadow-xs">
        <button
          type="button"
          onClick={() => g("list")}
          className={`flex-1 py-2 text-xs font-black rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${p === "list" ? "bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] text-white shadow-xs" : "text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-700)]"}`}
        >
          <span>📂</span>
          <span>Lista ({Xt.length})</span>
        </button>
        <button
          type="button"
          onClick={() => g("reader")}
          className={`flex-1 py-2 text-xs font-black rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${p === "reader" ? "bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] text-white shadow-xs" : "text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-700)]"}`}
        >
          <span>📖</span>
          <span className="truncate max-w-[130px]">{(et == null ? void 0 : et.title) || "Leer Apunte"}</span>
        </button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          className={`${p === "list" ? "block" : "hidden"} lg:block lg:col-span-4 liquid-glass p-4 sm:p-5 flex flex-col justify-between space-y-4`}
        >
          <div>
            <div className="relative mb-3">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--t-slate-400)] text-base">
                search
              </span>
              <input
                type="text"
                placeholder="Buscar temas, carpetas o tags..."
                value={h}
                onChange={(ie) => d(ie.target.value)}
                className="w-full liquid-glass-input pl-9 pr-3 py-2 rounded-xl text-xs font-bold text-[color:var(--t-slate-700)]"
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2">
              {It.map((ie) => (
                <button
                  onClick={() => c(ie)}
                  className={`text-[11px] font-black px-2.5 py-1 rounded-full flex-shrink-0 transition-all cursor-pointer ${l === ie ? "bg-[color:var(--b-x0369a1)] text-white shadow-xs" : "bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xbae6fd)]"}`}
                  key={ie}
                >
                  {ie}
                </button>
              ))}
            </div>
            <div className="space-y-3 mt-3 max-h-[580px] overflow-y-auto no-scrollbar pr-1">
              {folderGroups.map((ie) => {
                const We = L[ie.folderId] ?? true,
                  ot = ie.notes.some((dt) => dt.id === s);
                return (
                  <div
                    className={`rounded-2xl border-2 transition-all overflow-hidden ${ot ? "border-[color:var(--o-x0284c7)] bg-[color:var(--b-white)] shadow-xs" : "border-[color:var(--o-xbae6fd)] bg-[color:var(--b-xf8fbfe)] hover:border-[color:var(--o-x7dd3fc)]"}`}
                    key={ie.folderId}
                  >
                    <div
                      onClick={() => J(ie.folderId)}
                      className={`p-3.5 flex items-center justify-between cursor-pointer transition-colors ${We ? "bg-gradient-to-r from-[var(--b-xe0f2fe)] to-[var(--b-xfdf2f8)]" : "bg-[color:var(--b-white)] hover:bg-[color:var(--b-xf0f9ff)]"}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="text-xl flex-shrink-0">{We ? "\u{1F4C2}" : "\u{1F4C1}"}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[9px] font-black uppercase bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)] px-2 py-0.5 rounded-md border border-[color:var(--o-xbae6fd)] shadow-2xs">
                              {ie.subject}
                            </span>
                            <span className="text-[9px] font-extrabold bg-[color:var(--b-x0369a1)] text-white px-2 py-0.5 rounded-full">
                              {ie.notes.length} {ie.notes.length === 1 ? "apunte" : "apuntes"}
                            </span>
                          </div>
                          <h4 className="font-black text-xs sm:text-sm text-[color:var(--t-x0369a1)] truncate mt-1">{ie.folderName}</h4>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(dt) => {
                            (dt.stopPropagation(), Ne(ie.folderName, ie.folderId));
                          }}
                          className="p-1.5 rounded-lg text-[color:var(--t-xba1a1a)] hover:bg-[color:var(--b-xffdad6)]/60 transition-colors cursor-pointer"
                          title="Eliminar carpeta y sus apuntes"
                        >
                          <span className="material-symbols-outlined text-sm">delete</span>
                        </button>
                        <span className="material-symbols-outlined text-[color:var(--t-x0369a1)] text-lg transition-transform duration-200">
                          {We ? "expand_less" : "expand_more"}
                        </span>
                      </div>
                    </div>
                    {We && (
                      <div className="p-2 space-y-2 border-t border-[color:var(--o-xbae6fd)]/50 bg-[color:var(--b-white)]/70">
                        {ie.notes.map((dt) => {
                          const at = dt.id === s;
                          return (
                            <div
                              onClick={() => {
                                (o(dt.id), g("reader"));
                              }}
                              className={`p-3 rounded-xl border transition-all cursor-pointer text-left pl-3.5 ${at ? "bg-[color:var(--b-x0369a1)] text-white border-[color:var(--o-x0369a1)] shadow-xs" : "bg-[color:var(--b-white)] text-[color:var(--t-x181c1f)] border-[color:var(--o-xbae6fd)] hover:bg-[color:var(--b-xf0f9ff)] hover:border-[color:var(--o-x7dd3fc)]"}`}
                              key={dt.id}
                            >
                              <div className="flex justify-between items-start gap-1">
                                <h5 className={`font-black text-xs truncate flex-1 ${at ? "text-white" : "text-[color:var(--t-x0369a1)]"}`}>
                                  {"📄 "}
                                  {dt.title}
                                </h5>
                                <button
                                  type="button"
                                  onClick={(Cn) => {
                                    (Cn.stopPropagation(), toggleStarNote(dt.id));
                                  }}
                                  className={`${at ? "text-[color:var(--t-xffd0ea)]" : "text-[color:var(--t-xf472b6)]"} hover:scale-125 transition-transform cursor-pointer`}
                                >
                                  <span className={`material-symbols-outlined text-sm ${dt.isStarred ? "fill-1" : ""}`}>
                                    star
                                  </span>
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {dt.tags.slice(0, 2).map((Cn, an) => (
                                  <span
                                    className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${at ? "bg-[color:var(--b-white)]/20 text-white" : "bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)]"}`}
                                    key={`${dt.id}-tag-${an}-${Cn}`}
                                  >
                                    #{Cn}
                                  </span>
                                ))}
                              </div>
                              <span
                                className={`text-[9px] font-semibold block text-right mt-1 ${at ? "text-white/80" : "text-[color:var(--t-x6f787e)]"}`}
                              >
                                {dt.updatedAt}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              {standaloneNotes.length > 0 && (
                <div className="space-y-2 pt-2">
                  {folderGroups.length > 0 && (
                    <div className="flex items-center gap-1.5 px-1 pb-1">
                      <span className="material-symbols-outlined text-[color:var(--t-x6f787e)] text-xs">description</span>
                      <span className="text-[10px] font-black uppercase text-[color:var(--t-x6f787e)] tracking-wider">
                        Apuntes Independientes ({standaloneNotes.length})
                      </span>
                    </div>
                  )}
                  {standaloneNotes.map((ie) => {
                    const We = ie.id === s;
                    return (
                      <div
                        onClick={() => {
                          (o(ie.id), g("reader"));
                        }}
                        className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer text-left ${We ? "bg-[color:var(--b-xf0f9ff)] border-[color:var(--o-x0369a1)] shadow-xs" : "bg-[color:var(--b-xf7fafd)] border-[color:var(--o-xbae6fd)] hover:border-[color:var(--o-x7dd3fc)]"}`}
                        key={ie.id}
                      >
                        <div className="flex justify-between items-start">
                          <span className="text-[10px] font-black uppercase bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] px-2 py-0.5 rounded-md">
                            {ie.subject}
                          </span>
                          <button
                            onClick={(ot) => {
                              (ot.stopPropagation(), toggleStarNote(ie.id));
                            }}
                            className="text-[color:var(--t-xf472b6)] hover:scale-125 transition-transform cursor-pointer"
                          >
                            <span className={`material-symbols-outlined text-base ${ie.isStarred ? "fill-1" : ""}`}>star</span>
                          </button>
                        </div>
                        <h4 className="font-black text-sm text-[color:var(--t-x181c1f)] mt-1.5 truncate">{ie.title}</h4>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {ie.tags.map((ot, dt) => (
                            <span
                              className="text-[9px] font-bold bg-[color:var(--b-white)] text-[color:var(--t-x6f787e)] px-2 py-0.5 rounded border border-[color:var(--o-xbae6fd)]"
                              key={`${ie.id}-tag-${dt}-${ot}`}
                            >
                              #{ot}
                            </span>
                          ))}
                        </div>
                        <span className="text-[10px] text-[color:var(--t-x6f787e)] font-semibold block text-right mt-2">{ie.updatedAt}</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {Xt.length === 0 && (
                <div className="p-8 text-center bg-[color:var(--b-xf8fafc)] rounded-2xl border-2 border-dashed border-[color:var(--o-xbae6fd)] text-xs font-bold text-[color:var(--t-x6f787e)]">
                  <span className="text-3xl block mb-2">📂</span>No se encontraron apuntes ni carpetas con ese criterio.
                </div>
              )}
            </div>
          </div>
        </div>
        {et ? (
          <div className={`${p === "reader" ? "block" : "hidden"} lg:block lg:col-span-8 space-y-6`}>
            <div className="liquid-glass p-5 sm:p-8 space-y-6">
              <div className="flex lg:hidden items-center justify-between pb-3 border-b border-[color:var(--o-xbae6fd)]/40">
                <button
                  type="button"
                  onClick={() => g("list")}
                  className="text-xs font-black text-[color:var(--t-x0369a1)] bg-[color:var(--b-xe0f2fe)] hover:bg-[color:var(--b-xbae6fd)] px-3.5 py-1.5 rounded-full flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                >
                  <span className="material-symbols-outlined text-sm">arrow_back</span>
                  <span>Volver a la lista de apuntes</span>
                </button>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[color:var(--o-xbae6fd)]/40 pb-5">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black bg-[color:var(--b-xffd0ea)] text-[color:var(--t-xf472b6)] px-3 py-1 rounded-full border border-[color:var(--o-xfbcfe8)]">
                      {et.subject}
                    </span>
                    {et.folderName ? (
                      <button
                        type="button"
                        onClick={() => $(et.id)}
                        className="text-xs font-black bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xbae6fd)] px-3 py-1 rounded-full border border-[color:var(--o-xbae6fd)] flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                        title="Haz clic para cambiar de carpeta"
                      >
                        <span>
                          {"📁 Carpeta: "}
                          {et.folderName}
                        </span>
                        <span className="material-symbols-outlined text-xs">edit</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => $(et.id)}
                        className="text-xs font-bold bg-[color:var(--b-xf8fafc)] text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xe0f2fe)] px-2.5 py-1 rounded-full border border-dashed border-[color:var(--o-xbae6fd)] flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span className="material-symbols-outlined text-xs">folder_open</span>
                        <span>Asignar a Carpeta</span>
                      </button>
                    )}
                    <span className="text-xs text-[color:var(--t-x6f787e)] font-bold">{et.updatedAt}</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-[color:var(--t-x0369a1)] mt-2 tracking-tight">{et.title}</h2>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(rt = et.tags) == null
                      ? void 0
                      : rt.map((ie) => (
                          <span
                            className="text-[10px] font-bold bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] px-2.5 py-0.5 rounded-full border border-[color:var(--o-xbae6fd)]"
                            key={ie}
                          >
                            #{ie}
                          </span>
                        ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                  <button
                    onClick={() => Ae(true)}
                    className="p-2.5 rounded-xl bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xbae6fd)] border border-[color:var(--o-xbae6fd)] transition-all flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
                    title="Lectura en Pantalla Completa"
                  >
                    <span className="material-symbols-outlined text-base">fullscreen</span>
                    <span className="hidden sm:inline">Expandir</span>
                  </button>
                  <button
                    onClick={() => {
                      ye ? (updateNote(et.id, { content: Ee }), ce(false), triggerCelebration()) : ($e(et.content), ce(true));
                    }}
                    className={`p-2.5 rounded-xl border transition-all flex items-center gap-1.5 text-xs font-extrabold cursor-pointer ${ye ? "bg-[color:var(--b-x0369a1)] text-white border-[color:var(--o-x0369a1)] shadow-sm" : "bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)] border-[color:var(--o-xbae6fd)] hover:bg-[color:var(--b-xf0f9ff)]"}`}
                    title={ye ? "Guardar Cambios" : "Editar Texto"}
                  >
                    <span className="material-symbols-outlined text-base">{ye ? "save" : "edit_note"}</span>
                    <span>{ye ? "Guardar" : "Editar"}</span>
                  </button>
                  <button
                    onClick={() => toggleStarNote(et.id)}
                    className="p-2.5 rounded-xl bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xf472b6)] border border-[color:var(--o-xfbcfe8)] hover:scale-105 transition-transform cursor-pointer"
                    title="Favorito"
                  >
                    <span className={`material-symbols-outlined text-base ${et.isStarred ? "fill-1" : ""}`}>star</span>
                  </button>
                  <button
                    onClick={() => {
                      confirm("\xBFEliminar este apunte m\xE9dico?") && deleteNote(et.id);
                    }}
                    className="p-2.5 rounded-xl bg-[color:var(--b-xffdad6)]/40 text-[color:var(--t-xba1a1a)] hover:bg-[color:var(--b-xffdad6)] transition-colors cursor-pointer"
                    title="Eliminar"
                  >
                    <span className="material-symbols-outlined text-base">delete</span>
                  </button>
                </div>
              </div>
              <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[var(--b-xe0f2fe)]/50 via-[var(--b-xf0f9ff)]/50 to-[var(--b-xfdf2f8)]/50 border-2 border-[color:var(--o-xbae6fd)] space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[color:var(--t-x0369a1)] text-lg">photo_library</span>
                    <h4 className="text-xs sm:text-sm font-black text-[color:var(--t-x0369a1)] uppercase tracking-wider">
                      Archivos Adjuntos (Fotos y PDFs) ({((ct = et.images) == null ? void 0 : ct.length) || 0})
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={bt}
                      type="file"
                      multiple
                      accept="image/*,.pdf,.docx,.doc,.txt,.md,.csv,.json,.rtf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/*"
                      onChange={(ie) => At(ie, false)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        var ie;
                        return (ie = bt.current) == null ? void 0 : ie.click();
                      }}
                      className="px-3 py-1.5 rounded-full bg-[color:var(--b-white)] hover:bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer hover:scale-105"
                    >
                      <span className="material-symbols-outlined text-sm">attach_file</span>
                      <span>Subir Word / PDF / Fotos</span>
                    </button>
                    {et.images && et.images.length > 0 && (
                      <button
                        type="button"
                        onClick={Ot}
                        disabled={N}
                        className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[var(--b-xfdf2f8)] to-[var(--b-xfce7f3)] hover:from-[var(--b-xfce7f3)] hover:to-[var(--b-xfbcfe8)] text-[color:var(--t-xdb2777)] border border-[color:var(--o-xfbcfe8)] text-xs font-black flex items-center gap-1.5 transition-all shadow-xs cursor-pointer hover:scale-105"
                      >
                        <span className="material-symbols-outlined text-sm">{N ? "progress_activity" : "auto_awesome"}</span>
                        <span>{N ? "Procesando..." : "\u2728 Transcribir / Resumir con IA"}</span>
                      </button>
                    )}
                  </div>
                </div>
                {et.images && et.images.length > 0 ? (
                  <div className="flex gap-2.5 overflow-x-auto py-1 no-scrollbar">
                    {et.images.map((ie, We) => {
                      let ot = `Archivo ${We + 1}`,
                        dt = "image";
                      if (ie.startsWith("data:text/plain;name=")) {
                        const at = ie.match(/data:text\/plain;name=([^;]+);type=([^;]+)/);
                        at ? ((ot = decodeURIComponent(at[1])), (dt = at[2] === "docx" ? "docx" : "text")) : (dt = "text");
                      } else
                        (ie.startsWith("data:application/pdf") || ie.includes(";base64,JVBERi0")) &&
                          ((dt = "pdf"), (ot = "Documento PDF"));
                      return (
                        <div className="relative group flex-shrink-0" key={We}>
                          {dt === "docx" ? (
                            <div
                              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[color:var(--b-blue-50)] border-2 border-[color:var(--o-blue-200)] shadow-xs flex flex-col items-center justify-center p-2 text-center group-hover:scale-105 transition-transform"
                              title={ot}
                            >
                              <span className="text-2xl mb-1">📝</span>
                              <span className="text-[10px] font-black text-[color:var(--t-x1d4ed8)] leading-tight truncate w-full px-1">
                                {ot}
                              </span>
                              <span className="text-[9px] font-bold text-[color:var(--t-blue-500)]">Word (.docx)</span>
                            </div>
                          ) : dt === "text" ? (
                            <div
                              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[color:var(--b-sky-50)] border-2 border-[color:var(--o-sky-200)] shadow-xs flex flex-col items-center justify-center p-2 text-center group-hover:scale-105 transition-transform"
                              title={ot}
                            >
                              <span className="text-2xl mb-1">📑</span>
                              <span className="text-[10px] font-black text-[color:var(--t-x0369a1)] leading-tight truncate w-full px-1">
                                {ot}
                              </span>
                              <span className="text-[9px] font-bold text-[color:var(--t-sky-600)]">Texto</span>
                            </div>
                          ) : dt === "pdf" ? (
                            <div
                              onClick={() => {
                                const at = window.open();
                                at &&
                                  at.document.write(
                                    `<iframe src="${ie}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`,
                                  );
                              }}
                              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[color:var(--b-rose-50)] border-2 border-[color:var(--o-rose-200)] shadow-xs flex flex-col items-center justify-center p-2 text-center cursor-pointer group-hover:scale-105 transition-transform"
                              title="Clic para abrir documento PDF"
                            >
                              <span className="text-2xl mb-1">📄</span>
                              <span className="text-[10px] font-black text-[color:var(--t-xbe123c)] leading-tight truncate w-full px-1">
                                {ot}
                              </span>
                              <span className="text-[9px] font-bold text-[color:var(--t-rose-500)]">Ver PDF</span>
                            </div>
                          ) : (
                            <img
                              src={ie}
                              alt={`Foto ${We + 1}`}
                              onClick={() => H(ie)}
                              className="w-24 h-24 sm:w-28 sm:h-28 object-cover rounded-2xl border-2 border-[color:var(--o-white)] shadow-xs cursor-pointer group-hover:scale-105 transition-transform"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => Kt(We)}
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[color:var(--b-xef4444)] text-white flex items-center justify-center text-xs font-black shadow-md opacity-80 hover:opacity-100 cursor-pointer"
                            title="Eliminar archivo"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] font-medium text-[color:var(--t-x6f787e)] italic">
                    No has adjuntado archivos a este apunte aún. Sube fotos de clase, diapositivas, guías en PDF o documentos Word
                    (.docx) para que Gemini los transcriba y resuma automáticamente.
                  </p>
                )}
              </div>
              <div className="bg-[color:var(--b-xf7fafd)] p-6 sm:p-8 rounded-3xl border-2 border-[color:var(--o-xbae6fd)] min-h-[220px] max-w-full overflow-hidden break-words">
                {ye ? (
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-xs font-bold text-[color:var(--t-x6f787e)] border-b border-[color:var(--o-xbae6fd)]/40 pb-2">
                      <span>Modo Edición de Texto (Markdown y LaTeX soportado)</span>
                      <button onClick={() => ce(false)} className="text-[color:var(--t-xef4444)] hover:underline">
                        Cancelar
                      </button>
                    </div>
                    <textarea
                      rows={18}
                      value={Ee}
                      onChange={(ie) => $e(ie.target.value)}
                      placeholder="Escribe o pega aquí el contenido de tu apunte clínico..."
                      className="w-full bg-[color:var(--b-white)] p-4 rounded-2xl border border-[color:var(--o-xbae6fd)] focus:outline-none focus:ring-2 focus:ring-[color:var(--o-x0369a1)] font-mono text-xs leading-relaxed text-[color:var(--t-x181c1f)]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => ce(false)}
                        className="px-4 py-2 rounded-xl text-xs font-bold border border-[color:var(--o-xbae6fd)] text-[color:var(--t-x6f787e)]"
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={() => {
                          (updateNote(et.id, { content: Ee }), ce(false), triggerCelebration());
                        }}
                        className="px-5 py-2 rounded-xl text-xs font-black bg-[color:var(--b-x0369a1)] text-white shadow-md hover:bg-[color:var(--b-x0284c7)]"
                      >
                        Guardar Cambios
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="prose prose-sm sm:prose-base max-w-full overflow-x-hidden text-[color:var(--t-x181c1f)] leading-relaxed break-words space-y-4">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm, remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                      components={{
                        h1: ({ children }) => (
                          <h1 className="text-xl sm:text-2xl font-black text-[color:var(--t-x0369a1)] border-b-2 border-[color:var(--o-xbae6fd)]/60 pb-2 mt-2 mb-4 tracking-tight flex items-center gap-2">
                            <span>{children}</span>
                          </h1>
                        ),
                        h2: ({ children }) => (
                          <h2 className="text-lg sm:text-xl font-black text-[color:var(--t-x0369a1)] mt-6 mb-3 flex items-center gap-2 border-b border-[color:var(--o-xbae6fd)]/30 pb-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[color:var(--b-xf472b6)] flex-shrink-0" />
                            <span>{children}</span>
                          </h2>
                        ),
                        h3: ({ children }) => (
                          <h3 className="text-sm sm:text-base font-extrabold text-[color:var(--t-x0369a1)] mt-4 mb-2 flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[color:var(--t-x0369a1)] text-sm flex-shrink-0">arrow_right</span>
                            <span>{children}</span>
                          </h3>
                        ),
                        p: ({ children }) => (
                          <div className="text-sm sm:text-[15px] font-medium text-[color:var(--t-x334155)] leading-relaxed mb-3">{children}</div>
                        ),
                        ul: ({ children }) => (
                          <ul className="list-disc pl-5 space-y-2 my-3 text-sm sm:text-[15px] text-[color:var(--t-x334155)] font-medium">
                            {children}
                          </ul>
                        ),
                        ol: ({ children }) => (
                          <ol className="list-decimal pl-5 space-y-2 my-3 text-sm sm:text-[15px] text-[color:var(--t-x334155)] font-medium">
                            {children}
                          </ol>
                        ),
                        li: ({ children }) => <li className="leading-relaxed pl-1">{children}</li>,
                        blockquote: ({ children }) => (
                          <blockquote className="p-4 sm:p-5 bg-gradient-to-r from-[var(--b-xe0f2fe)]/80 to-[var(--b-xf0f9ff)]/80 border-l-4 border-[color:var(--o-x0369a1)] rounded-2xl my-4 text-xs sm:text-sm font-bold text-[color:var(--t-x0369a1)] shadow-xs">
                            {children}
                          </blockquote>
                        ),
                        strong: ({ children }) => <strong className="font-black text-[color:var(--t-x0369a1)]">{children}</strong>,
                        table: ({ children }) => (
                          <div className="overflow-x-auto my-4 rounded-2xl border-2 border-[color:var(--o-xbae6fd)] shadow-sm max-w-full bg-[color:var(--b-white)]">
                            <table className="w-full text-left text-xs sm:text-sm bg-[color:var(--b-white)] divide-y divide-[color:var(--o-xe0f2fe)]">
                              {children}
                            </table>
                          </div>
                        ),
                        thead: ({ children }) => (
                          <thead className="bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] font-black uppercase text-xs">{children}</thead>
                        ),
                        th: ({ children }) => <th className="p-3 font-black text-[color:var(--t-x0369a1)]">{children}</th>,
                        td: ({ children }) => (
                          <td className="p-3 font-semibold text-[color:var(--t-x181c1f)] border-b border-[color:var(--o-xe0f2fe)]/50 text-xs sm:text-sm">
                            {children}
                          </td>
                        ),
                        hr: () => <hr className="my-6 border-[color:var(--o-xbae6fd)]/50" />,
                        img: ({ src, alt }) =>
                          src ? (
                            <div className="my-4 rounded-2xl overflow-hidden border-2 border-[color:var(--o-xbae6fd)] shadow-md bg-[color:var(--b-white)] max-w-xl mx-auto">
                              <div className="bg-gradient-to-r from-[var(--b-xe0f2fe)] to-[var(--b-xfdf2f8)] px-3.5 py-1.5 border-b border-[color:var(--o-xbae6fd)] flex items-center justify-between">
                                <span className="text-[11px] font-black text-[color:var(--t-x0369a1)] flex items-center gap-1.5">
                                  <span>📊</span>
                                  <span>{alt || "Esquema / Gr\xE1fico M\xE9dico"}</span>
                                </span>
                                <span className="text-[9px] font-extrabold bg-[color:var(--b-x0369a1)] text-white px-2 py-0.5 rounded-full">
                                  HD
                                </span>
                              </div>
                              <div className="p-1 bg-[color:var(--b-slate-50)]">
                                <img
                                  src={src}
                                  alt={alt || "Gr\xE1fico m\xE9dico"}
                                  className="w-full max-h-80 object-contain rounded-xl mx-auto cursor-pointer hover:scale-102 transition-transform"
                                  onClick={() => H(src)}
                                  loading="lazy"
                                />
                              </div>
                            </div>
                          ) : null,
                      }}
                    >
                      {(() => {
                        let ie = (et.content || "").trim();
                        if (ie.startsWith("{") && (ie.includes('"content"') || ie.includes('"title"')))
                          try {
                            const dt = JSON.parse(ie);
                            dt.content && (ie = dt.content);
                          } catch {
                            const dt = ie.match(/"content"\s*:\s*"([\s\S]*?)(?:"\s*,\s*"[a-zA-Z]+|\s*"})/);
                            dt && dt[1] && (ie = dt[1]);
                          }
                        /^```(markdown|md|json)?\s*/i.test(ie) &&
                          (ie = ie.replace(/^```[a-z0-9_-]*\s*/i, "").replace(/\s*```$/, ""));
                        const We = ie.search(/^#+\s+/m);
                        We !== -1 && (ie = ie.slice(We));
                        const ot = ie.search(/\*?\*?Content:\*?\*?/i);
                        return (
                          ot !== -1 && (ie = ie.slice(ot).replace(/^\*?\*?Content:\*?\*?\s*/i, "")),
                          (ie = ie.replace(/^\s*[\*\-]\s+(#+)/gm, "$1")),
                          (ie = ie.replace(/\\"/g, '"')),
                          cleanNoteContent(ie)
                        );
                      })()}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
              {et.mnemonicItems && et.mnemonicItems.length > 0 && (
                <div className="bg-gradient-to-r from-[var(--b-xe0f2fe)] via-[var(--b-xf0f9ff)] to-[var(--b-xfdf2f8)] rounded-[24px] p-5 sm:p-6 border-2 border-[color:var(--o-xbae6fd)] space-y-4 shadow-sm">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[color:var(--t-x0369a1)] text-xl">lightbulb</span>
                    <h3 className="text-sm font-black uppercase tracking-wider text-[color:var(--t-x0369a1)]">
                      {et.mnemonicTitle || "Mnemotecnia M\xE9dica de Alto Rendimiento"}
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    {et.mnemonicItems.map((ie, We) => (
                      <div
                        className="bg-[color:var(--b-white)] rounded-2xl p-3 border-2 border-[color:var(--o-xbae6fd)] text-center shadow-xs hover:scale-105 transition-transform"
                        key={We}
                      >
                        <span className="w-8 h-8 rounded-full bg-[color:var(--b-x0369a1)] text-white font-black text-sm flex items-center justify-center mx-auto mb-1.5 shadow-xs">
                          {ie.letter}
                        </span>
                        <p className="text-[11px] font-bold text-[color:var(--t-x181c1f)] leading-tight">{ie.word}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {et.comparisonTable && et.comparisonTable.headers && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[color:var(--t-x0369a1)]">compare_arrows</span>
                    <h3 className="text-sm font-black uppercase text-[color:var(--t-x0369a1)]">Tabla Comparativa de Conceptos</h3>
                  </div>
                  <div className="overflow-x-auto rounded-2xl border-2 border-[color:var(--o-xbae6fd)]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] font-black uppercase">
                        <tr>
                          {et.comparisonTable.headers.map((ie, We) => (
                            <th className="p-3" key={We}>
                              {ie}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[color:var(--o-xe0f2fe)] bg-[color:var(--b-white)] font-semibold">
                        {(Ct = et.comparisonTable.rows) == null
                          ? void 0
                          : Ct.map((ie, We) => (
                              <tr className="hover:bg-[color:var(--b-xf7fafd)]" key={We}>
                                {ie.map((ot, dt) => (
                                  <td
                                    className={`p-3 ${dt === 0 ? "font-bold text-[color:var(--t-x0369a1)] bg-[color:var(--b-xf0f9ff)]/50" : "text-[color:var(--t-x181c1f)]"}`}
                                    key={dt}
                                  >
                                    {ot}
                                  </td>
                                ))}
                              </tr>
                            ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              <div className="pt-2 border-t border-[color:var(--o-xbae6fd)]/30">
                <span className="text-[11px] font-black uppercase text-[color:var(--t-x6f787e)] block mb-2">
                  Potenciar Apunte con Cinnabot IA 🌸
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => ur("summary")}
                    disabled={w}
                    className="bg-[color:var(--b-xf0f9ff)] hover:bg-[color:var(--b-xbae6fd)] text-[color:var(--t-x0369a1)] text-xs font-black px-4 py-2 rounded-full border border-[color:var(--o-xbae6fd)] transition-all flex items-center gap-1.5 shadow-xs"
                  >
                    <span className="material-symbols-outlined text-sm">summarize</span>
                    <span>Resumen Ejecutivo</span>
                  </button>
                  <button
                    onClick={() => ur("mnemonic")}
                    disabled={w}
                    className="bg-[color:var(--b-xfdf2f8)] hover:bg-[color:var(--b-xfbcfe8)] text-[color:var(--t-xf472b6)] text-xs font-black px-4 py-2 rounded-full border border-[color:var(--o-xfbcfe8)] transition-all flex items-center gap-1.5 shadow-xs"
                  >
                    <span className="material-symbols-outlined text-sm">lightbulb</span>
                    <span>Generar Mnemotecnias</span>
                  </button>
                  <button
                    onClick={() => ur("table")}
                    disabled={w}
                    className="bg-[color:var(--b-xf0fdf4)] hover:bg-[color:var(--b-xbbf7d0)] text-[color:var(--t-x166534)] text-xs font-black px-4 py-2 rounded-full border border-[color:var(--o-x86efac)] transition-all flex items-center gap-1.5 shadow-xs"
                  >
                    <span className="material-symbols-outlined text-sm">table_view</span>
                    <span>Tabla Comparativa IA</span>
                  </button>
                </div>
                {w && (
                  <div className="mt-3 p-3 rounded-2xl bg-[color:var(--b-xf0f9ff)] border border-[color:var(--o-xbae6fd)] text-xs font-bold text-[color:var(--t-x0369a1)] flex items-center gap-2">
                    <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                    <span>Cinnabot está analizando y estructurando tu apunte...</span>
                  </div>
                )}
                {S && (
                  <div className="mt-4 p-5 rounded-2xl bg-[color:var(--b-white)] border-2 border-[color:var(--o-xbae6fd)] shadow-md space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black uppercase text-[color:var(--t-x0369a1)] flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">auto_awesome</span>Mejora Cinnabot
                      </span>
                      <button onClick={() => I(null)} className="text-xs text-[color:var(--t-x6f787e)] font-bold">
                        Cerrar
                      </button>
                    </div>
                    <div className="text-xs font-semibold text-[color:var(--t-x181c1f)] leading-relaxed whitespace-pre-wrap">{S}</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-8 p-12 bg-[color:var(--b-white)] materia-card text-center">
            <p className="text-base font-bold text-[color:var(--t-x6f787e)]">Selecciona o crea un apunte para empezar a estudiar. 🌸</p>
          </div>
        )}
      </div>
      <AnimatePresence>
        {y && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[30px] p-6 sm:p-8 max-w-lg w-full border-4 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-black text-[color:var(--t-x0369a1)]">Nuevo Apunte Médico</h3>
                <button onClick={() => b(false)} className="p-1 text-[color:var(--t-x6f787e)]">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <form onSubmit={Hn} className="space-y-4">
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Título del Apunte</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Farmacología de los Diuréticos de Asa"
                    value={me}
                    onChange={(ie) => ke(ie.target.value)}
                    className="w-full input-soft px-3 py-2.5 rounded-xl text-xs font-bold"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Asignatura</label>
                    <select
                      value={Ge}
                      onChange={(ie) => fe(ie.target.value)}
                      className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                    >
                      {It.filter((ie) => ie !== "Todas").map((ie) => (
                        <option value={ie} key={ie}>
                          {ie}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Carpeta Temática (Opcional)</label>
                    <input
                      type="text"
                      list="folder-suggestions"
                      placeholder="Ej. Fisiología Renal"
                      value={ht}
                      onChange={(ie) => Xe(ie.target.value)}
                      className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                    />
                    <datalist id="folder-suggestions">
                      {allFolderNames.map((ie) => (
                        <option value={ie} key={ie} />
                      ))}
                    </datalist>
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[color:var(--b-xf0f9ff)] border-2 border-[color:var(--o-xbae6fd)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[color:var(--t-x0369a1)] flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-base">attach_file</span>
                      <span>Archivos Adjuntos ({je.length})</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={Bt}
                        type="file"
                        multiple
                        accept="image/*,.pdf,.docx,.doc,.txt,.md,.csv,.json,.rtf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/*"
                        onChange={(ie) => At(ie, true)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          var ie;
                          return (ie = Bt.current) == null ? void 0 : ie.click();
                        }}
                        className="px-2.5 py-1 rounded-full bg-[color:var(--b-white)] hover:bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] text-[11px] font-black flex items-center gap-1 cursor-pointer transition-all shadow-2xs"
                      >
                        <span className="material-symbols-outlined text-xs">add_photo_alternate</span>
                        <span>Fotos / Docs</span>
                      </button>
                      {je.length > 0 && (
                        <button
                          type="button"
                          onClick={Qn}
                          disabled={N}
                          className="px-2.5 py-1 rounded-full bg-[color:var(--b-xdb2777)] hover:bg-[color:var(--b-xbe185d)] text-white text-[11px] font-black flex items-center gap-1 cursor-pointer transition-all shadow-xs"
                        >
                          <span className="material-symbols-outlined text-xs">{N ? "progress_activity" : "auto_awesome"}</span>
                          <span>{N ? "Procesando..." : "Transcribir"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {je.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto py-1 no-scrollbar">
                      {je.map((ie, We) => {
                        let ot = `Doc ${We + 1}`,
                          dt = "image";
                        if (ie.startsWith("data:text/plain;name=")) {
                          const at = ie.match(/data:text\/plain;name=([^;]+);type=([^;]+)/);
                          at ? ((ot = decodeURIComponent(at[1])), (dt = at[2] === "docx" ? "docx" : "text")) : (dt = "text");
                        } else
                          (ie.startsWith("data:application/pdf") || ie.includes(";base64,JVBERi0")) &&
                            ((dt = "pdf"), (ot = "PDF"));
                        return (
                          <div className="relative group flex-shrink-0" key={We}>
                            {dt === "docx" ? (
                              <div
                                className="w-16 h-16 rounded-xl bg-[color:var(--b-blue-50)] border border-[color:var(--o-blue-200)] shadow-xs flex flex-col items-center justify-center p-1 text-center"
                                title={ot}
                              >
                                <span className="text-xl">📝</span>
                                <span className="text-[8px] font-black text-[color:var(--t-x1d4ed8)] leading-none mt-0.5 truncate w-full px-0.5">
                                  DOCX
                                </span>
                              </div>
                            ) : dt === "text" ? (
                              <div
                                className="w-16 h-16 rounded-xl bg-[color:var(--b-sky-50)] border border-[color:var(--o-sky-200)] shadow-xs flex flex-col items-center justify-center p-1 text-center"
                                title={ot}
                              >
                                <span className="text-xl">📑</span>
                                <span className="text-[8px] font-black text-[color:var(--t-x0369a1)] leading-none mt-0.5 truncate w-full px-0.5">
                                  TXT
                                </span>
                              </div>
                            ) : dt === "pdf" ? (
                              <div
                                onClick={() => {
                                  const at = window.open();
                                  at &&
                                    at.document.write(
                                      `<iframe src="${ie}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`,
                                    );
                                }}
                                className="w-16 h-16 rounded-xl bg-[color:var(--b-rose-50)] border border-[color:var(--o-rose-200)] shadow-xs flex flex-col items-center justify-center p-1 text-center cursor-pointer"
                              >
                                <span className="text-xl">📄</span>
                                <span className="text-[8px] font-black text-[color:var(--t-xbe123c)] leading-none mt-0.5">PDF</span>
                              </div>
                            ) : (
                              <img
                                src={ie}
                                alt={`Foto ${We + 1}`}
                                onClick={() => H(ie)}
                                className="w-16 h-16 object-cover rounded-xl border border-[color:var(--o-white)] shadow-xs cursor-pointer"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => Je((at) => at.filter((Cn, an) => an !== We))}
                              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[color:var(--b-red-500)] text-white flex items-center justify-center text-[10px] font-bold cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-xs font-black text-[color:var(--t-x6f787e)] block mb-1">Contenido / Perlas Clínicas</label>
                  <textarea
                    rows={4}
                    placeholder="Escribe los conceptos clave o sube fotos para transcribirlas automáticamente..."
                    value={we}
                    onChange={(ie) => Me(ie.target.value)}
                    className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold"
                  />
                </div>
                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      (b(false), Je([]));
                    }}
                    className="w-1/2 py-2.5 rounded-full border-2 border-[color:var(--o-xbae6fd)] text-xs font-bold hover:bg-[color:var(--b-xf0f9ff)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="w-1/2 py-2.5 rounded-full bg-[color:var(--b-x0369a1)] text-white text-xs font-black shadow-md hover:bg-[color:var(--b-x0284c7)] cursor-pointer"
                  >
                    Guardar Apunte
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {R && (
          <div
            onClick={() => H(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs cursor-pointer"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative max-w-4xl max-h-[90vh] bg-[color:var(--b-white)] p-2 rounded-3xl overflow-hidden shadow-2xl"
              onClick={(ie) => ie.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => H(null)}
                className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center cursor-pointer transition-colors"
                title="Cerrar imagen"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
              <img
                src={R}
                alt="Foto ampliada en alta resolución"
                className="max-h-[82vh] w-auto object-contain rounded-2xl mx-auto"
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {C && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[32px] p-6 sm:p-8 max-w-lg w-full border-4 border-[color:var(--o-xf5d0fe)] shadow-2xl space-y-5"
            >
              <div className="flex justify-between items-center border-b border-[color:var(--o-xf5d0fe)] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] flex items-center justify-center">
                    <span className="material-symbols-outlined text-xl">auto_awesome</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-[color:var(--t-x701a75)]">Generador de Apuntes Completos IA 🌸</h3>
                    <p className="text-[11px] font-semibold text-[color:var(--t-x6f787e)]">
                      Gemini creará un apunte exhaustivo de 1 página con tablas y mnemotecnias.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => B(false)}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-xfdf4ff)] text-[color:var(--t-x701a75)] flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              </div>
              <form onSubmit={cr} className="space-y-4 text-xs font-bold">
                <div>
                  <label className="text-[color:var(--t-x701a75)] block mb-1">Subtema / Concepto Médico a Desarrollar</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Focos de Auscultación Cardíaca y Semiología de Soplos"
                    value={Fe}
                    onChange={(ie) => Be(ie.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[color:var(--o-xf5d0fe)] focus:outline-[color:var(--o-xdb2777)] text-xs font-bold text-[color:var(--t-x181c1f)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-[11px] text-[color:var(--t-x6f787e)]">Sugerencias de alta frecuencia:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Semiolog\xEDa de Soplos Card\xEDacos",
                      "Mecanismo de Diur\xE9ticos y Fisiolog\xEDa Renal",
                      "Tri\xE1ngulo de Evaluaci\xF3n Pedi\xE1trica (TEP)",
                      "Fisiopatolog\xEDa del Asma y Broncodilatadores",
                    ].map((ie, We) => (
                      <button
                        type="button"
                        onClick={() => Be(ie)}
                        className="px-2.5 py-1 bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] rounded-full border border-[color:var(--o-xfbcfe8)] hover:bg-[color:var(--b-xfce7f3)] transition-colors text-[10px]"
                        key={We}
                      >
                        {"+ "}
                        {ie}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-3 flex gap-3">
                  <button
                    type="button"
                    disabled={k}
                    onClick={() => B(false)}
                    className="w-1/3 py-2.5 rounded-full border-2 border-[color:var(--o-xf5d0fe)] text-xs font-bold text-[color:var(--t-x701a75)] hover:bg-[color:var(--b-xfdf4ff)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={k}
                    className="w-2/3 py-2.5 rounded-full bg-gradient-to-r from-[var(--b-xec4899)] to-[var(--b-x8b5cf6)] hover:from-[var(--b-xdb2777)] hover:to-[var(--b-x7c3aed)] text-white text-xs font-black shadow-md shadow-[#ec4899]/30 transition-all flex items-center justify-center gap-2"
                  >
                    {k ? (
                      <React.Fragment>
                        <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                        <span>Generando Apunte... 🌸</span>
                      </React.Fragment>
                    ) : (
                      <React.Fragment>
                        <span className="material-symbols-outlined text-sm">auto_awesome</span>
                        <span>Generar con Gemini IA</span>
                      </React.Fragment>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {st && et && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[32px] max-w-4xl w-full h-[92vh] flex flex-col border-4 border-[color:var(--o-xbae6fd)] shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-[color:var(--o-xbae6fd)]/50 flex items-center justify-between bg-[color:var(--b-xf0f9ff)]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black bg-[color:var(--b-xffd0ea)] text-[color:var(--t-xf472b6)] px-3 py-0.5 rounded-full border border-[color:var(--o-xfbcfe8)]">
                      {et.subject}
                    </span>
                    <span className="text-xs text-[color:var(--t-x6f787e)] font-bold">Modo Estudio Inmersivo 🌸</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-[color:var(--t-x0369a1)] mt-1">{et.title}</h2>
                </div>
                <button
                  onClick={() => Ae(false)}
                  className="w-10 h-10 rounded-full bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] flex items-center justify-center hover:bg-[color:var(--b-xe0f2fe)] transition-colors cursor-pointer"
                  title="Cerrar vista expandida"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </div>
              <div className="flex-1 p-6 sm:p-10 overflow-y-auto space-y-6">
                <div className="prose prose-base max-w-none text-[color:var(--t-x181c1f)] leading-relaxed">
                  <ReactMarkdown
                    components={{
                      h1: ({ children }) => (
                        <h1 className="text-2xl font-black text-[color:var(--t-x0369a1)] border-b border-[color:var(--o-xbae6fd)]/60 pb-2 mt-4 mb-3">
                          {children}
                        </h1>
                      ),
                      h2: ({ children }) => (
                        <h2 className="text-xl font-black text-[color:var(--t-x0369a1)] mt-6 mb-3 flex items-center gap-2">
                          <span className="material-symbols-outlined text-[color:var(--t-xf472b6)]">bookmark</span>
                          <span>{children}</span>
                        </h2>
                      ),
                      h3: ({ children }) => (
                        <h3 className="text-base font-extrabold text-[color:var(--t-x0369a1)] mt-5 mb-2 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-base">arrow_forward_ios</span>
                          <span>{children}</span>
                        </h3>
                      ),
                      p: ({ children }) => (
                        <p className="text-base font-medium text-[color:var(--t-x334155)] leading-relaxed mb-4">{children}</p>
                      ),
                      ul: ({ children }) => (
                        <ul className="list-disc pl-6 space-y-2 my-4 text-base text-[color:var(--t-x334155)] font-medium">{children}</ul>
                      ),
                      ol: ({ children }) => (
                        <ol className="list-decimal pl-6 space-y-2 my-4 text-base text-[color:var(--t-x334155)] font-medium">{children}</ol>
                      ),
                      blockquote: ({ children }) => (
                        <blockquote className="p-5 bg-[color:var(--b-xe0f2fe)]/60 border-l-4 border-[color:var(--o-x0369a1)] rounded-r-2xl my-5 text-sm sm:text-base font-bold text-[color:var(--t-x0369a1)] italic">
                          {children}
                        </blockquote>
                      ),
                      strong: ({ children }) => <strong className="font-black text-[color:var(--t-x0369a1)]">{children}</strong>,
                      table: ({ children }) => (
                        <div className="overflow-x-auto my-4 rounded-2xl border-2 border-[color:var(--o-xbae6fd)] shadow-xs max-w-full">
                          <table className="w-full text-left text-sm bg-[color:var(--b-white)] divide-y divide-[color:var(--o-xe0f2fe)]">{children}</table>
                        </div>
                      ),
                      thead: ({ children }) => (
                        <thead className="bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] font-black uppercase text-xs">{children}</thead>
                      ),
                      th: ({ children }) => <th className="p-3 font-black text-[color:var(--t-x0369a1)]">{children}</th>,
                      td: ({ children }) => (
                        <td className="p-3 font-semibold text-[color:var(--t-x181c1f)] border-b border-[color:var(--o-xe0f2fe)]/50">{children}</td>
                      ),
                      hr: () => <hr className="my-6 border-[color:var(--o-xbae6fd)]/50" />,
                    }}
                  >
                    {(() => {
                      let ie = (et.content || "").trim();
                      /^```(markdown|md|json)?\s*/i.test(ie) &&
                        (ie = ie.replace(/^```[a-z0-9_-]*\s*/i, "").replace(/\s*```$/, ""));
                      const We = ie.search(/^#+\s+/m);
                      We !== -1 && (ie = ie.slice(We));
                      const ot = ie.search(/\*?\*?Content:\*?\*?/i);
                      return (
                        ot !== -1 && (ie = ie.slice(ot).replace(/^\*?\*?Content:\*?\*?\s*/i, "")),
                        (ie = ie.replace(/^\s*[\*\-]\s+(#+)/gm, "$1")),
                        cleanNoteContent(ie)
                      );
                    })()}
                  </ReactMarkdown>
                </div>
                {et.mnemonicItems && et.mnemonicItems.length > 0 && (
                  <div className="bg-gradient-to-r from-[var(--b-xe0f2fe)] via-[var(--b-xf0f9ff)] to-[var(--b-xfdf2f8)] rounded-[24px] p-6 border-2 border-[color:var(--o-xbae6fd)] space-y-4">
                    <h3 className="text-sm font-black uppercase tracking-wider text-[color:var(--t-x0369a1)]">
                      {et.mnemonicTitle || "Mnemotecnia M\xE9dica de Alto Rendimiento"}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                      {et.mnemonicItems.map((ie, We) => (
                        <div className="bg-[color:var(--b-white)] rounded-2xl p-3 border-2 border-[color:var(--o-xbae6fd)] text-center" key={We}>
                          <span className="w-8 h-8 rounded-full bg-[color:var(--b-x0369a1)] text-white font-black text-sm flex items-center justify-center mx-auto mb-1.5">
                            {ie.letter}
                          </span>
                          <p className="text-xs font-bold text-[color:var(--t-x181c1f)]">{ie.word}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {O && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[32px] p-6 sm:p-8 max-w-lg w-full border-4 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-5"
            >
              <div className="flex justify-between items-center border-b border-[color:var(--o-xbae6fd)]/50 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[var(--b-xe0f2fe)] to-[var(--b-xffd0ea)] text-[color:var(--t-x0369a1)] flex items-center justify-center text-xl shadow-xs">
                    📂
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-[color:var(--t-x0369a1)]">Subir Lote de PDFs y Crear Carpeta IA</h3>
                    <p className="text-[11px] font-semibold text-[color:var(--t-x6f787e)]">
                      Cada PDF se transcribirá en un apunte individual dentro de esta carpeta.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    Pe || (W(false), Ie([]));
                  }}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] flex items-center justify-center cursor-pointer hover:bg-[color:var(--b-xbae6fd)]"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              </div>
              <form onSubmit={zr} className="space-y-4 text-xs font-bold">
                <div>
                  <label className="text-[color:var(--t-x0369a1)] block mb-1">Nombre de la Carpeta Temática</label>
                  <input
                    type="text"
                    required
                    disabled={Pe}
                    placeholder="Ej. Fisiología Endocrina - Clase 1 a 4"
                    value={pe}
                    onChange={(ie) => Ce(ie.target.value)}
                    className="w-full input-soft px-3.5 py-2.5 rounded-xl text-xs font-bold text-[color:var(--t-x181c1f)]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[color:var(--t-x0369a1)] block mb-1">Asignatura</label>
                    <select
                      value={xe}
                      disabled={Pe}
                      onChange={(ie) => Se(ie.target.value)}
                      className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold text-[color:var(--t-x181c1f)]"
                    >
                      {It.filter((ie) => ie !== "Todas").map((ie) => (
                        <option value={ie} key={ie}>
                          {ie}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col justify-end">
                    <input
                      ref={de}
                      type="file"
                      multiple
                      accept=".pdf,.docx,.doc,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/*"
                      onChange={Rr}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={Pe}
                      onClick={() => {
                        var ie;
                        return (ie = de.current) == null ? void 0 : ie.click();
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xbae6fd)] border border-[color:var(--o-xbae6fd)] flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-transform hover:scale-102"
                    >
                      <span className="material-symbols-outlined text-base">upload_file</span>
                      <span>+ Seleccionar PDFs ({Ve.length})</span>
                    </button>
                  </div>
                </div>
                {Ve.length > 0 ? (
                  <div className="p-3 bg-[color:var(--b-xf8fafc)] rounded-2xl border-2 border-[color:var(--o-xbae6fd)]/60 space-y-2 max-h-48 overflow-y-auto no-scrollbar">
                    <div className="flex items-center justify-between text-[11px] text-[color:var(--t-x6f787e)]">
                      <span>
                        {Ve.length}
                        {" documentos listos para procesar:"}
                      </span>
                      <button
                        type="button"
                        disabled={Pe}
                        onClick={() => Ie([])}
                        className="text-[color:var(--t-red-500)] hover:underline text-[10px] cursor-pointer"
                      >
                        Limpiar todos
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {Ve.map((ie) => (
                        <div
                          className="flex items-center justify-between gap-2 p-2 bg-[color:var(--b-white)] rounded-xl border border-[color:var(--o-xe2e8f0)] shadow-2xs text-[11px]"
                          key={ie.id}
                        >
                          <div className="flex items-center gap-2 truncate flex-1">
                            <span className="text-base flex-shrink-0">
                              {ie.file.name.endsWith(".pdf") ? "\u{1F4C4}" : "\u{1F4DD}"}
                            </span>
                            <div className="truncate">
                              <p className="font-extrabold text-[color:var(--t-x181c1f)] truncate">{ie.file.name}</p>
                              <span className="text-[9px] text-[color:var(--t-x6f787e)]">
                                {(ie.file.size / 1024).toFixed(0)}
                                {" KB"}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {ie.status === "processing" ? (
                              <span className="text-[10px] font-black text-[color:var(--t-x0369a1)] bg-[color:var(--b-xe0f2fe)] px-2 py-0.5 rounded-full flex items-center gap-1">
                                <span className="material-symbols-outlined text-xs animate-spin">progress_activity</span>IA...
                              </span>
                            ) : ie.status === "done" ? (
                              <span className="text-[10px] font-black text-[color:var(--t-emerald-700)] bg-[color:var(--b-emerald-100)] px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                <span className="material-symbols-outlined text-xs">check_circle</span>Listo
                              </span>
                            ) : ie.status === "error" ? (
                              <span
                                className="text-[10px] font-black text-[color:var(--t-red-700)] bg-[color:var(--b-red-100)] px-2 py-0.5 rounded-full"
                                title={ie.error}
                              >
                                Error
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-[color:var(--t-x6f787e)] bg-[color:var(--b-slate-100)] px-2 py-0.5 rounded-full">
                                Pendiente
                              </span>
                            )}
                            {!Pe && (
                              <button
                                type="button"
                                onClick={() => Er(ie.id)}
                                className="text-[color:var(--t-slate-400)] hover:text-[color:var(--t-red-500)] p-1 cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-sm">close</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => {
                      var ie;
                      return (ie = de.current) == null ? void 0 : ie.click();
                    }}
                    className="p-6 border-2 border-dashed border-[color:var(--o-xbae6fd)] rounded-2xl bg-[color:var(--b-xf0f9ff)]/50 text-center cursor-pointer hover:bg-[color:var(--b-xe0f2fe)]/40 transition-colors"
                  >
                    <span className="text-3xl block mb-1">📑</span>
                    <p className="text-xs font-black text-[color:var(--t-x0369a1)]">Haz clic aquí para seleccionar varios archivos PDF o Word</p>
                    <p className="text-[10px] text-[color:var(--t-x6f787e)] mt-0.5">
                      Cada documento se organizará en su propio apunte médico estructurado.
                    </p>
                  </div>
                )}
                {Pe && (
                  <div className="p-3.5 bg-[color:var(--b-xf0f9ff)] rounded-2xl border-2 border-[color:var(--o-xbae6fd)] space-y-2">
                    <div className="flex items-center justify-between text-xs font-black text-[color:var(--t-x0369a1)]">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                        <span>Procesando con Gemini 3.6 Flash...</span>
                      </span>
                      <span>
                        {V.current}
                        {" / "}
                        {V.total}
                      </span>
                    </div>
                    <div className="w-full bg-[color:var(--b-white)] h-2.5 rounded-full overflow-hidden border border-[color:var(--o-xbae6fd)]">
                      <div
                        className="bg-gradient-to-r from-[var(--b-x0284c7)] to-[var(--b-xec4899)] h-full transition-all duration-300 rounded-full"
                        style={{ width: `${(V.current / Math.max(1, V.total)) * 100}%` }}
                      />
                    </div>
                    <p className="text-[10px] font-bold text-[color:var(--t-x6f787e)] truncate">
                      {"Documento actual: "}
                      <strong>{V.currentFileName}</strong>
                    </p>
                  </div>
                )}
                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    disabled={Pe}
                    onClick={() => {
                      (W(false), Ie([]));
                    }}
                    className="w-1/3 py-2.5 rounded-full border-2 border-[color:var(--o-xbae6fd)] text-xs font-bold text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xf0f9ff)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={Pe || Ve.length === 0}
                    className="w-2/3 py-2.5 rounded-full bg-gradient-to-r from-[var(--b-x0284c7)] to-[var(--b-x0ea5e9)] hover:from-[var(--b-x0369a1)] hover:to-[var(--b-x0284c7)] text-white text-xs font-black shadow-md shadow-[#0284c7]/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {Pe ? (
                      <React.Fragment>
                        <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                        <span>Procesando Lote... 🌸</span>
                      </React.Fragment>
                    ) : (
                      <React.Fragment>
                        <span className="material-symbols-outlined text-sm">auto_awesome</span>
                        <span>✨ Crear Carpeta y Procesar ({Ve.length})</span>
                      </React.Fragment>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {j && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[32px] p-6 sm:p-8 max-w-md w-full border-4 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4"
            >
              <div className="flex justify-between items-center border-b border-[color:var(--o-xbae6fd)]/50 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">📁</span>
                  <h3 className="text-lg font-black text-[color:var(--t-x0369a1)]">Nueva Carpeta de Estudio</h3>
                </div>
                <button
                  onClick={() => X(false)}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] flex items-center justify-center cursor-pointer hover:bg-[color:var(--b-xbae6fd)]"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              </div>
              <form onSubmit={Nr} className="space-y-4 text-xs font-bold">
                <div>
                  <label className="text-[color:var(--t-x0369a1)] block mb-1">Nombre de la Carpeta</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Fisiología Renal, Semiología Pediátrica"
                    value={te}
                    onChange={(ie) => ne(ie.target.value)}
                    className="w-full input-soft px-3.5 py-2.5 rounded-xl text-xs font-bold text-[color:var(--t-x181c1f)]"
                  />
                </div>
                <div>
                  <label className="text-[color:var(--t-x0369a1)] block mb-1">Asignatura</label>
                  <select
                    value={q}
                    onChange={(ie) => P(ie.target.value)}
                    className="w-full input-soft px-3 py-2 rounded-xl text-xs font-bold text-[color:var(--t-x181c1f)]"
                  >
                    {It.filter((ie) => ie !== "Todas").map((ie) => (
                      <option value={ie} key={ie}>
                        {ie}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => X(false)}
                    className="w-1/2 py-2.5 rounded-full border-2 border-[color:var(--o-xbae6fd)] text-xs font-bold text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xf0f9ff)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="w-1/2 py-2.5 rounded-full bg-[color:var(--b-x0369a1)] text-white text-xs font-black shadow-md hover:bg-[color:var(--b-x0284c7)] cursor-pointer"
                  >
                    Crear Carpeta
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {Z && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[32px] p-6 sm:p-8 max-w-md w-full border-4 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4"
            >
              <div className="flex justify-between items-center border-b border-[color:var(--o-xbae6fd)]/50 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">📂</span>
                  <h3 className="text-lg font-black text-[color:var(--t-x0369a1)]">Organizar Apunte en Carpeta</h3>
                </div>
                <button
                  onClick={() => $(null)}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] flex items-center justify-center cursor-pointer hover:bg-[color:var(--b-xbae6fd)]"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              </div>
              <div className="space-y-3 text-xs font-bold">
                <p className="text-[color:var(--t-x6f787e)]">Selecciona a qué carpeta deseas mover o asignar este apunte:</p>
                <div className="space-y-1.5 max-h-56 overflow-y-auto no-scrollbar pr-1">
                  {allFolderNames.map((ie) => (
                    <button
                      type="button"
                      onClick={() => ir(Z, ie)}
                      className="w-full text-left p-3 rounded-xl bg-[color:var(--b-xf8fafc)] hover:bg-[color:var(--b-xe0f2fe)] border border-[color:var(--o-xbae6fd)] text-[color:var(--t-x0369a1)] font-black flex items-center justify-between transition-colors cursor-pointer"
                      key={ie}
                    >
                      <span className="flex items-center gap-2">
                        <span>📁</span>
                        <span>{ie}</span>
                      </span>
                      <span className="material-symbols-outlined text-sm">arrow_forward</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => ir(Z, "")}
                    className="w-full text-left p-3 rounded-xl bg-[color:var(--b-slate-50)] hover:bg-[color:var(--b-slate-100)] border border-[color:var(--o-slate-200)] text-[color:var(--t-x6f787e)] font-bold flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <span>📄</span>
                      <span>Sin Carpeta (Apunte Independiente)</span>
                    </span>
                    <span className="material-symbols-outlined text-sm">close</span>
                  </button>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ie = prompt("Escribe el nombre de la nueva carpeta:");
                      ie && ie.trim() && ir(Z, ie.trim());
                    }}
                    className="w-full py-2.5 rounded-full border-2 border-dashed border-[color:var(--o-x0369a1)] text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xe0f2fe)] text-xs font-black transition-colors cursor-pointer"
                  >
                    + Crear y Mover a Nueva Carpeta
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {Pe && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            className="fixed bottom-6 right-6 z-50 bg-[color:var(--b-white)]/95 backdrop-blur-md p-4 sm:p-5 rounded-3xl border-3 border-[color:var(--o-x0284c7)] shadow-2xl max-w-sm w-[92vw] sm:w-full space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[color:var(--t-x0284c7)] animate-spin text-xl">progress_activity</span>
                <h4 className="text-xs sm:text-sm font-black text-[color:var(--t-x0369a1)]">Transcribiendo archivos...</h4>
              </div>
              <span className="text-xs font-black bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] px-3 py-1 rounded-full border border-[color:var(--o-xbae6fd)] shadow-2xs">
                {V.current}
                {" / "}
                {V.total}
              </span>
            </div>
            <div className="w-full bg-[color:var(--b-slate-100)] h-3 rounded-full overflow-hidden border border-[color:var(--o-xbae6fd)]">
              <div
                className="bg-gradient-to-r from-[var(--b-x0284c7)] via-[var(--b-x38bdf8)] to-[var(--b-xec4899)] h-full transition-all duration-300 rounded-full"
                style={{ width: `${(V.current / Math.max(1, V.total)) * 100}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-bold text-[color:var(--t-x6f787e)]">
              <p className="truncate flex-1 mr-2">
                {"📄 "}
                <strong className="text-[color:var(--t-x181c1f)]">{V.currentFileName}</strong>
              </p>
              <span className="text-[color:var(--t-x0369a1)] font-black">{Math.round((V.current / Math.max(1, V.total)) * 100)}%</span>
            </div>
          </motion.div>
        )}
        {xt && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            className="fixed bottom-6 right-6 z-50 bg-[color:var(--b-emerald-50)]/95 backdrop-blur-md p-4 sm:p-5 rounded-3xl border-2 border-[color:var(--o-emerald-400)] shadow-2xl max-w-md w-[92vw] sm:w-full flex items-center justify-between gap-3 text-xs font-black text-[color:var(--t-emerald-800)]"
          >
            <div className="flex items-center gap-2.5">
              <span className="text-2xl flex-shrink-0">✨🌸</span>
              <p className="leading-snug">{xt}</p>
            </div>
            <button
              onClick={() => kt(null)}
              className="text-[color:var(--t-emerald-600)] hover:text-[color:var(--t-emerald-950)] cursor-pointer p-1 rounded-full hover:bg-[color:var(--b-emerald-100)] transition-colors"
            >
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
