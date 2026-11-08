// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import { CitationChips } from "./FuentesPanel";
import { CinnabotAvatar } from "./CinnabotLogo";
import "katex/dist/katex.min.css";
import React from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { cleanNoteContent } from "../lib/geminiClient";
import { parseImageBlock } from "../lib/imageSearch";
import { ImageSearchCard } from "./ImageSearchCard";

let mermaidPromise = null;
/** Mermaid pesa bastante: se descarga solo la primera vez que aparece un diagrama. */
function loadMermaid() {
  if (!mermaidPromise)
    mermaidPromise = import("mermaid").then(({ default: m }) => {
      const dark = document.documentElement.classList.contains("dark");
      m.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "base",
        fontFamily: "inherit",
        flowchart: { htmlLabels: true, curve: "basis", useMaxWidth: true },
        themeVariables: dark
          ? { primaryColor: "#1e3a5f", primaryTextColor: "#e0f2fe", primaryBorderColor: "#38bdf8", lineColor: "#7dd3fc", edgeLabelBackground: "#0f172a", fontSize: "14px" }
          : { primaryColor: "#e0f2fe", primaryTextColor: "#0c4a6e", primaryBorderColor: "#7dd3fc", lineColor: "#f472b6", edgeLabelBackground: "#ffffff", fontSize: "14px" },
      });
      return m;
    });
  return mermaidPromise;
}

export const MermaidChart = ({ chart }) => {
  const [e, n] = React.useState(""),
    [r, i] = React.useState(false),
    a = React.useMemo(() => "mermaid-" + Math.random().toString(36).substring(2, 9), []);
  return (
    React.useEffect(() => {
      let s = true;
      async function o() {
        try {
          const mermaid = await loadMermaid();
          const l = chart.trim(),
            { svg } = await mermaid.render(a, l);
          s && n(svg);
        } catch (l) {
          (console.warn("Mermaid diagram render error:", l), s && i(true));
        }
      }
      return (
        o(),
        () => {
          s = false;
        }
      );
    }, [chart, a]),
    r ? (
      <div className="p-3 bg-[color:var(--b-xf8fafc)] border-2 border-[color:var(--o-xbae6fd)] rounded-2xl text-xs font-mono overflow-x-auto text-[color:var(--t-x0369a1)]">
        {chart}
      </div>
    ) : e ? (
      <div
        className="my-3 p-4 bg-[color:var(--b-white)] rounded-2xl border-2 border-[color:var(--o-xbae6fd)] shadow-sm overflow-x-auto text-center"
        dangerouslySetInnerHTML={{ __html: e }}
      />
    ) : (
      <div className="my-2 p-3 text-center text-xs font-bold text-[color:var(--t-x0369a1)] bg-[color:var(--b-xf0f9ff)] rounded-xl animate-pulse">
        🌸 Generando diagrama clínico vectorial...
      </div>
    )
  );
};

export function preprocessChatMarkdown(t14) {
  if (!t14) return "";
  let e = t14;
  const n =
    /(?:(?:\bPresi[oó]n|\bVolumen|\bFase|\bmmHg|\bEjecci[oó]n|\bDi[aá]stole)\b[^\n]*\n+)?(?:\s*\d+\s*\|\s*[-+\\/ ]+\n)+[\s\S]*?(?:(?:Sonido|Soplo|Fase|R1|R2|R3|R4|Llenado|Eyecci[oó]n)[^\n]*)/i;
  return (
    n.test(e) &&
      (e = e.replace(n, (r) => {
        const i = r
          .slice(0, 120)
          .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ ]/g, " ")
          .trim();
        return `

![Gr\xE1fico Fisiol\xF3gico: Curva de Presi\xF3n y Ciclo Card\xEDaco](https://image.pollinations.ai/prompt/${encodeURIComponent(`Medical textbook scientific curve diagram of ${i || "cardiac cycle Wiggers pressure volume"} clean white background labeled axes physiological graph high resolution`)}?width=800&height=450&nologo=true)

`;
      })),
    cleanNoteContent(e)
  );
}

export const ChatMessage = React.memo(
  ({
    msg,
    activeQuizAnswer,
    setActiveQuizAnswer,
    revealedQuiz,
    setRevealedQuiz,
  }) => {
    var s, o, l, c, h;
    const a = msg.role === "user";
    return (
      <div className={`flex gap-3 ${a ? "justify-end" : "justify-start"}`}>
        {!a && (
          <CinnabotAvatar size={34} />
        )}
        <div
          className={`max-w-[92%] sm:max-w-[85%] rounded-3xl p-4 sm:p-6 text-xs sm:text-sm ${a ? "bg-[color:var(--b-x0369a1)] text-white font-bold rounded-tr-xs shadow-md shadow-[#0369a1]/20" : "bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x181c1f)] border-2 border-[color:var(--o-xbae6fd)] rounded-tl-xs shadow-xs"}`}
        >
          {!a && msg.thinkingMode && (
            <div className="flex items-center gap-1.5 text-[10px] font-black text-[color:var(--t-x0369a1)] uppercase mb-3 bg-[color:var(--b-white)]/90 px-3 py-1 rounded-full w-max border border-[color:var(--o-xbae6fd)] shadow-2xs">
              <span className="material-symbols-outlined text-sm text-[color:var(--t-xf472b6)]">psychology</span>
              <span>Razonamiento clínico avanzado</span>
            </div>
          )}
          {msg.fileType === "docx" || ((s = msg.fileName) != null && s.toLowerCase().endsWith(".docx")) ? (
            <div className="mb-3 p-3.5 rounded-2xl bg-[color:var(--b-white)]/20 backdrop-blur-md border border-[color:var(--o-white)]/40 shadow-sm max-w-sm flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[color:var(--b-x2563eb)] text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
                📝
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-[color:var(--t-blue-100)] block">
                  Documento Word (.docx)
                </span>
                <p className="text-xs font-bold text-white truncate" title={msg.fileName || "Documento.docx"}>
                  {msg.fileName || "Gu\xEDa / Apunte Word.docx"}
                </p>
                {msg.extractedText && (
                  <span className="text-[9px] font-semibold text-[color:var(--t-blue-100)]/90 block truncate">
                    {msg.extractedText.length}
                    {" caracteres de texto clínico listos"}
                  </span>
                )}
              </div>
            </div>
          ) : msg.fileType === "text" || ((o = msg.fileName) != null && o.match(/\.(txt|md|csv|json|rtf)$/i)) ? (
            <div className="mb-3 p-3.5 rounded-2xl bg-[color:var(--b-white)]/20 backdrop-blur-md border border-[color:var(--o-white)]/40 shadow-sm max-w-sm flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[color:var(--b-x0284c7)] text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
                📑
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-[color:var(--t-sky-100)] block">
                  Documento de Texto (
                  {((c = (l = msg.fileName) == null ? void 0 : l.split(".").pop()) == null ? void 0 : c.toUpperCase()) || "TXT"})
                </span>
                <p className="text-xs font-bold text-white truncate" title={msg.fileName || "Documento.txt"}>
                  {msg.fileName || "Archivo de Texto"}
                </p>
              </div>
            </div>
          ) : msg.imageMime === "application/pdf" ||
            msg.fileType === "pdf" ||
            ((h = msg.fileName) != null && h.toLowerCase().endsWith(".pdf")) ? (
            <div className="mb-3 p-3.5 rounded-2xl bg-[color:var(--b-white)]/20 backdrop-blur-md border border-[color:var(--o-white)]/40 shadow-sm max-w-sm flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[color:var(--b-xef4444)] text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
                📄
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-[color:var(--t-pink-100)] block">Documento Clínico PDF</span>
                <p className="text-xs font-bold text-white truncate" title={msg.fileName || "Documento.pdf"}>
                  {msg.fileName || "Gu\xEDa / Documento PDF"}
                </p>
              </div>
            </div>
          ) : msg.imageUrl ? (
            <div className="mb-3 rounded-2xl overflow-hidden border-2 border-[color:var(--o-white)]/80 shadow-md max-w-sm">
              <img
                src={msg.imageUrl}
                alt="Imagen médica adjunta"
                className="w-full max-h-64 object-cover cursor-pointer hover:scale-105 transition-transform"
                onClick={() => window.open(msg.imageUrl, "_blank")}
              />
              <div className="bg-black/70 text-white text-[10px] py-1 px-2.5 flex items-center justify-between font-bold">
                <span>🔍 Imagen Clínica Adjunta</span>
                <span>(Clic para ampliar)</span>
              </div>
            </div>
          ) : null}
          {msg.generatedImageUrl && (
            <div className="mb-4 rounded-2xl overflow-hidden border-2 border-[color:var(--o-xbae6fd)] shadow-md max-w-md bg-[color:var(--b-white)]">
              <div className="bg-gradient-to-r from-[var(--b-xe0f2fe)] to-[var(--b-xfdf2f8)] px-3.5 py-2 border-b border-[color:var(--o-xbae6fd)] flex items-center justify-between">
                <span className="text-[11px] font-black text-[color:var(--t-x0369a1)] flex items-center gap-1.5">
                  <span>🎨</span>
                  <span>Ilustración / Esquema Visual con IA</span>
                </span>
                <span className="text-[9px] font-extrabold bg-[color:var(--b-xdb2777)] text-white px-2 py-0.5 rounded-full shadow-2xs">HD</span>
              </div>
              <div className="relative group overflow-hidden bg-[color:var(--b-slate-50)] p-1">
                <img
                  src={msg.generatedImageUrl}
                  alt="Ilustración médica generada"
                  className="w-full max-h-80 object-contain mx-auto rounded-xl cursor-pointer group-hover:scale-102 transition-transform"
                  onClick={() => window.open(msg.generatedImageUrl, "_blank")}
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 rounded-xl">
                  <button
                    type="button"
                    onClick={() => window.open(msg.generatedImageUrl, "_blank")}
                    className="px-3.5 py-2 rounded-xl bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)] text-xs font-black flex items-center gap-1.5 shadow-lg hover:bg-[color:var(--b-xe0f2fe)] cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">open_in_new</span>
                    <span>Ver Completa en HD</span>
                  </button>
                </div>
              </div>
            </div>
          )}
          <div
            className={`prose prose-sm sm:prose-base max-w-none leading-relaxed break-words space-y-3 ${a ? "text-white prose-invert" : "text-[color:var(--t-x181c1f)]"}`}
          >
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeKatex]}
              components={{
                // Diagramas e imágenes van sin el recuadro de código
                pre: ({ node, children }) => {
                  const cls = node?.children?.[0]?.properties?.className;
                  const lang = Array.isArray(cls) ? cls.join(" ") : String(cls || "");
                  if (/language-(mermaid|imagen)\b/.test(lang)) return <>{children}</>;
                  return <pre>{children}</pre>;
                },
                h1: ({ children }) => (
                  <h1
                    className={`text-lg sm:text-xl font-black border-b pb-1.5 mt-3 mb-2 tracking-tight ${a ? "text-white border-[color:var(--o-white)]/40" : "text-[color:var(--t-x0369a1)] border-[color:var(--o-xbae6fd)]/50"}`}
                  >
                    {children}
                  </h1>
                ),
                h2: ({ children }) => (
                  <h2
                    className={`text-base sm:text-lg font-black mt-4 mb-2 flex items-center gap-1.5 border-b pb-1 ${a ? "text-white border-[color:var(--o-white)]/30" : "text-[color:var(--t-x0369a1)] border-[color:var(--o-xbae6fd)]/30"}`}
                  >
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${a ? "bg-[color:var(--b-white)]" : "bg-[color:var(--b-xf472b6)]"}`} />
                    <span>{children}</span>
                  </h2>
                ),
                h3: ({ children }) => (
                  <h3
                    className={`text-sm sm:text-base font-extrabold mt-3 mb-1 flex items-center gap-1 ${a ? "text-white" : "text-[color:var(--t-x0369a1)]"}`}
                  >
                    <span className="material-symbols-outlined text-sm">arrow_right</span>
                    <span>{children}</span>
                  </h3>
                ),
                p: ({ children }) => (
                  <div
                    className={`text-xs sm:text-[14px] leading-relaxed mb-2.5 ${a ? "text-white font-semibold" : "text-[color:var(--t-x334155)] font-medium"}`}
                  >
                    {children}
                  </div>
                ),
                ul: ({ children }) => (
                  <ul
                    className={`list-disc pl-5 space-y-1.5 my-2.5 text-xs sm:text-[14px] ${a ? "text-white" : "text-[color:var(--t-x334155)] font-medium"}`}
                  >
                    {children}
                  </ul>
                ),
                ol: ({ children }) => (
                  <ol
                    className={`list-decimal pl-5 space-y-1.5 my-2.5 text-xs sm:text-[14px] ${a ? "text-white" : "text-[color:var(--t-x334155)] font-medium"}`}
                  >
                    {children}
                  </ol>
                ),
                li: ({ children }) => <li className="leading-relaxed pl-1">{children}</li>,
                blockquote: ({ children }) => (
                  <blockquote
                    className={`p-3.5 sm:p-4 rounded-2xl my-3 text-xs sm:text-sm font-bold shadow-2xs ${a ? "bg-[color:var(--b-white)]/20 border-l-4 border-[color:var(--o-white)] text-white" : "bg-gradient-to-r from-[var(--b-xe0f2fe)]/80 to-[var(--b-xf0f9ff)]/80 border-l-4 border-[color:var(--o-x0369a1)] text-[color:var(--t-x0369a1)]"}`}
                  >
                    {children}
                  </blockquote>
                ),
                strong: ({ children }) => (
                  <strong className={`font-black ${a ? "text-white underline decoration-[color:var(--t-xbae6fd)]" : "text-[color:var(--t-x0369a1)]"}`}>
                    {children}
                  </strong>
                ),
                table: ({ children }) => (
                  <div className="overflow-x-auto my-3 rounded-2xl border-2 border-[color:var(--o-xbae6fd)] shadow-sm max-w-full bg-[color:var(--b-white)]">
                    <table className="w-full text-left text-xs sm:text-sm divide-y divide-[color:var(--o-xe0f2fe)]">{children}</table>
                  </div>
                ),
                thead: ({ children }) => (
                  <thead className="bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] font-black uppercase text-[11px] tracking-wider">
                    {children}
                  </thead>
                ),
                th: ({ children }) => <th className="p-2.5 sm:p-3 font-black text-[color:var(--t-x0369a1)]">{children}</th>,
                td: ({ children }) => (
                  <td className="p-2.5 sm:p-3 font-medium text-[color:var(--t-x181c1f)] border-b border-[color:var(--o-xe0f2fe)]/60 text-xs sm:text-sm">
                    {children}
                  </td>
                ),
                hr: () => <hr className="my-4 border-[color:var(--o-xbae6fd)]/50" />,
                img: ({ src, alt }) =>
                  src ? (
                    <div className="my-4 rounded-2xl overflow-hidden border-2 border-[color:var(--o-xbae6fd)] shadow-md bg-[color:var(--b-white)] max-w-xl mx-auto">
                      <div className="bg-gradient-to-r from-[var(--b-xe0f2fe)] to-[var(--b-xfdf2f8)] px-3.5 py-1.5 border-b border-[color:var(--o-xbae6fd)] flex items-center justify-between">
                        <span className="text-[11px] font-black text-[color:var(--t-x0369a1)] flex items-center gap-1.5">
                          <span>📊</span>
                          <span>{alt || "Gr\xE1fico / Diagrama M\xE9dico"}</span>
                        </span>
                        <span className="text-[9px] font-extrabold bg-[color:var(--b-x0369a1)] text-white px-2 py-0.5 rounded-full">HD</span>
                      </div>
                      <div className="relative group bg-[color:var(--b-slate-50)] p-1">
                        <img
                          src={src}
                          alt={alt || "Gr\xE1fico m\xE9dico"}
                          className="w-full max-h-80 object-contain rounded-xl mx-auto cursor-pointer group-hover:scale-102 transition-transform"
                          onClick={() => window.open(src, "_blank")}
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 rounded-xl">
                          <button
                            type="button"
                            onClick={() => window.open(src, "_blank")}
                            className="px-3.5 py-1.5 rounded-xl bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)] text-xs font-black flex items-center gap-1.5 shadow-md hover:bg-[color:var(--b-xe0f2fe)] cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-base">open_in_new</span>
                            <span>Ver Gráfico Completo</span>
                          </button>
                        </div>
                      </div>
                      {alt && (
                        <div className="p-2 text-center text-[11px] font-bold text-[color:var(--t-x6f787e)] bg-[color:var(--b-xf8fafc)] border-t border-[color:var(--o-xbae6fd)]/40">
                          {alt}
                        </div>
                      )}
                    </div>
                  ) : null,
                code: ({ node, inline, className, children, ...b }) => {
                  const C = /language-(\w+)/.exec(className || ""),
                    B = C ? C[1] : "",
                    w = String(children).replace(/\n$/, "");
                  if (!inline && B === "mermaid") return <MermaidChart chart={w} />;
                  if (!inline && B === "imagen") {
                    const im = parseImageBlock(w);
                    return im.query ? <ImageSearchCard query={im.query} caption={im.caption} /> : null;
                  }
                  if (
                    !inline &&
                    /\b(mmHg|Presi[oó]n|Di[aá]stole|S[ií]stole|Ejecci[oó]n|Isovolum[eé]trica|Fase \d|mV|Potencial de acci[oó]n)\b/i.test(
                      w,
                    ) &&
                    /(\|\s*-|---\/|\/--|\|\s*\/|\/\s*\\)/.test(w)
                  ) {
                    const k = w
                        .slice(0, 120)
                        .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ ]/g, " ")
                        .trim(),
                      N = `https://image.pollinations.ai/prompt/${encodeURIComponent(`Medical textbook scientific curve diagram of ${k || "cardiac pressure volume cycle"} clean white background labeled axes physiological graph high resolution`)}?width=800&height=450&nologo=true`;
                    return (
                      <div className="my-4 rounded-2xl overflow-hidden border-2 border-[color:var(--o-xbae6fd)] shadow-md bg-[color:var(--b-white)] max-w-xl mx-auto">
                        <div className="bg-gradient-to-r from-[var(--b-xe0f2fe)] to-[var(--b-xfdf2f8)] px-3.5 py-2 border-b border-[color:var(--o-xbae6fd)] flex items-center justify-between">
                          <span className="text-[11px] font-black text-[color:var(--t-x0369a1)] flex items-center gap-1.5">
                            <span>📊</span>
                            <span>Gráfico Fisiológico Ilustrado</span>
                          </span>
                          <span className="text-[9px] font-extrabold bg-[color:var(--b-x0369a1)] text-white px-2 py-0.5 rounded-full">HD</span>
                        </div>
                        <div className="relative group bg-[color:var(--b-slate-50)] p-1">
                          <img
                            src={N}
                            alt="Gráfico Fisiológico"
                            className="w-full max-h-80 object-contain rounded-xl mx-auto cursor-pointer group-hover:scale-102 transition-transform"
                            onClick={() => window.open(N, "_blank")}
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 rounded-xl">
                            <button
                              type="button"
                              onClick={() => window.open(N, "_blank")}
                              className="px-3.5 py-2 rounded-xl bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)] text-xs font-black flex items-center gap-1.5 shadow-md hover:bg-[color:var(--b-xe0f2fe)] cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-base">open_in_new</span>
                              <span>Abrir Gráfico en HD</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return inline ? (
                    <code className="px-1.5 py-0.5 rounded-md bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] font-mono text-xs font-bold border border-[color:var(--o-xbae6fd)]/60">
                      {children}
                    </code>
                  ) : (
                    <div className="my-3 rounded-2xl overflow-hidden border-2 border-[color:var(--o-xbae6fd)] shadow-xs">
                      <div className="bg-[color:var(--b-xe0f2fe)] px-3.5 py-1 text-[11px] font-black text-[color:var(--t-x0369a1)] uppercase tracking-wider flex items-center justify-between">
                        <span>{B || "esquema cl\xEDnico"}</span>
                        <button
                          type="button"
                          onClick={() => navigator.clipboard.writeText(w)}
                          className="text-[10px] text-[color:var(--t-x0369a1)] font-bold hover:underline"
                        >
                          Copiar
                        </button>
                      </div>
                      <pre className="p-3.5 bg-[color:var(--b-slate-900)] text-[color:var(--t-slate-100)] text-xs font-mono overflow-x-auto">
                        <code>{w}</code>
                      </pre>
                    </div>
                  );
                },
              }}
            >
              {preprocessChatMarkdown(msg.content)}
            </ReactMarkdown>
          </div>
          {msg.flashcards && msg.flashcards.length > 0 && (
            <div className="mt-4 space-y-3">
              {msg.flashcards.map((d, p) => (
                <div className="bg-[color:var(--b-white)] rounded-2xl p-4 border-2 border-[color:var(--o-xfbcfe8)] shadow-sm text-left" key={d.id || p}>
                  <span className="text-[10px] font-black text-[color:var(--t-xf472b6)] uppercase block mb-1">
                    Flashcard #{p + 1}
                    {" • "}
                    {d.tag || "Perla M\xE9dica"}
                  </span>
                  <p className="font-extrabold text-[color:var(--t-x0369a1)] text-xs sm:text-sm">{d.question}</p>
                  <div className="mt-2 pt-2 border-t border-[color:var(--o-xfbcfe8)]/40 text-xs text-[color:var(--t-x181c1f)] font-semibold bg-[color:var(--b-xfff1f2)]/40 p-2.5 rounded-xl">
                    <strong>{"Respuesta: "}</strong>
                    {d.answer}
                  </div>
                  {d.mnemonic && (
                    <p className="mt-2 text-[11px] font-black text-[color:var(--t-xf472b6)] bg-[color:var(--b-xfdf2f8)] px-2.5 py-1 rounded-lg">
                      {"💡 Mnemotecnia: "}
                      {d.mnemonic}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
          {msg.quiz && msg.quiz.length > 0 && (
            <div className="mt-4 space-y-4">
              {msg.quiz.map((d, p) => {
                const g = activeQuizAnswer[d.id],
                  y = revealedQuiz[d.id];
                return (
                  <div
                    className="bg-[color:var(--b-white)] rounded-2xl p-4 border-2 border-[color:var(--o-xbae6fd)] shadow-sm text-left space-y-2.5"
                    key={d.id || p}
                  >
                    <span className="text-[10px] font-black text-[color:var(--t-x0369a1)] uppercase block">Pregunta de Examen #{p + 1}</span>
                    <p className="font-bold text-[color:var(--t-x181c1f)] text-xs sm:text-sm">{d.question}</p>
                    <div className="space-y-1.5 pt-1">
                      {d.options.map((b, C) => {
                        const B = g === C,
                          w = C === (d.correctAnswerIndex ?? d.correctIndex);
                        let T = "w-full text-left p-2.5 rounded-xl border text-xs font-semibold transition-all ";
                        return (
                          y
                            ? w
                              ? (T += "bg-[color:var(--b-xdcfce7)] border-[color:var(--o-x86efac)] text-[color:var(--t-x15803d)]")
                              : B && !w
                                ? (T += "bg-[color:var(--b-xfee2e2)] border-[color:var(--o-xfca5a5)] text-[color:var(--t-xb91c1c)]")
                                : (T += "bg-[color:var(--b-xf8fafc)] border-[color:var(--o-xe2e8f0)] opacity-50")
                            : (T += B
                                ? "bg-[color:var(--b-xe0f2fe)] border-[color:var(--o-x0369a1)] text-[color:var(--t-x0369a1)]"
                                : "bg-[color:var(--b-white)] border-[color:var(--o-xbae6fd)] hover:bg-[color:var(--b-xf0f9ff)]"),
                          (
                            <button
                              disabled={y}
                              onClick={() => setActiveQuizAnswer((k) => ({ ...k, [d.id]: C }))}
                              className={T}
                              key={C}
                            >
                              {b}
                            </button>
                          )
                        );
                      })}
                    </div>
                    {!y && g !== void 0 && (
                      <button
                        onClick={() => setRevealedQuiz((b) => ({ ...b, [d.id]: true }))}
                        className="w-full py-2 rounded-xl bg-[color:var(--b-x0369a1)] text-white text-xs font-bold hover:bg-[color:var(--b-x0284c7)] transition-colors mt-2"
                      >
                        Verificar Respuesta
                      </button>
                    )}
                    {y && (
                      <div className="p-3 rounded-xl bg-[color:var(--b-xf0fdf4)] border border-[color:var(--o-x86efac)] text-xs text-[color:var(--t-x15803d)] font-semibold mt-2">
                        <strong>{"Explicación: "}</strong> {d.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {!a && msg.citations && msg.citations.length > 0 && <CitationChips citations={msg.citations} searched={msg.searched} />}
          <div
            className={`text-[10px] font-semibold mt-2.5 flex items-center gap-1 ${a ? "text-white/80 justify-end" : "text-[color:var(--t-x6f787e)] justify-start"}`}
          >
            <span className="material-symbols-outlined text-xs">schedule</span>
            <span>{msg.timestamp}</span>
          </div>
        </div>
      </div>
    );
  },
);
