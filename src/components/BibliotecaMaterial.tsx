// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import React from "react";
import { AnimatePresence } from "motion/react";
import { motion } from "motion/react";
import { useApp } from "../context/AppContext";
import { BibliotecaPublica } from "./BibliotecaPublica";
import { clearDriveSession, gUe, getDriveEmail, getDriveToken, requestDriveToken, xUe, yUe } from "../lib/googleDrive";

export const BibliotecaMaterial = () => {
  const {
      library,
      addLibraryResource,
      deleteLibraryResource,
      triggerCelebration,
      setActiveTab,
    } = useApp(),
    [a, s] = React.useState("biblioteca"),
    [o, l] = React.useState(""),
    [c, h] = React.useState("Todas"),
    [d, p] = React.useState(false),
    [g, y] = React.useState(null),
    b = (J) => {
      var it, At;
      const Ne = {
        title: J.title,
        category: J.category || "Material de Estudio",
        description: J.description || "",
        url: J.url || "",
        fileType:
          J.type ||
          ((it = J.mimeType) != null && it.includes("pdf")
            ? "pdf"
            : (At = J.mimeType) != null && At.includes("image")
              ? "image"
              : J.title.endsWith(".docx")
                ? "docx"
                : "text"),
      };
      (localStorage.setItem("cinnabot_pending_document", JSON.stringify(Ne)), triggerCelebration(), setActiveTab("cinnabot"));
    },
    [C, B] = React.useState("semiolog\xEDa pedi\xE1trica soplos"),
    [w, T] = React.useState([]),
    [k, A] = React.useState(false),
    [N, _] = React.useState(true),
    [S, I] = React.useState(null),
    [R, H] = React.useState(
      () => getDriveEmail() || localStorage.getItem("sophia_drive_account_v2") || "alpakanintendo@gmail.com",
    ),
    [L, U] = React.useState(() => !!getDriveToken() || localStorage.getItem("sophia_drive_connected_v2") === "true"),
    [O, W] = React.useState(false),
    [j, X] = React.useState(null),
    [te, ne] = React.useState("Todos"),
    [q, P] = React.useState(() => {
      const J = localStorage.getItem("sophia_drive_folders_v2");
      return J
        ? JSON.parse(J)
        : ["Libros M\xE9dicos", "Pediatr\xEDa & Gu\xEDas", "Farmacolog\xEDa & LADME", "Ex\xE1menes & Pr\xE1cticas"];
    }),
    [Z, $] = React.useState(() => {
      const J = localStorage.getItem("sophia_drive_files_v2");
      if (J)
        try {
          return JSON.parse(J);
        } catch {}
      return [
        {
          id: "drv-1",
          name: "Harrison - Principios de Medicina Interna (21a Ed).pdf",
          size: "82.4 MB",
          mimeType: "application/pdf",
          category: "Cl\xEDnica M\xE9dica",
          folder: "Libros M\xE9dicos",
          modifiedTime: "14 Oct 2024",
          webViewLink: "https://drive.google.com",
        },
        {
          id: "drv-2",
          name: "Nelson - Tratado de Pediatr\xEDa (21a Ed).pdf",
          size: "95.1 MB",
          mimeType: "application/pdf",
          category: "Pediatr\xEDa",
          folder: "Pediatr\xEDa & Gu\xEDas",
          modifiedTime: "08 Oct 2024",
          webViewLink: "https://drive.google.com",
        },
        {
          id: "drv-3",
          name: "Goodman & Gilman - Las Bases Farmacol\xF3gicas de la Terap\xE9utica.pdf",
          size: "64.0 MB",
          mimeType: "application/pdf",
          category: "Farmacolog\xEDa",
          folder: "Farmacolog\xEDa & LADME",
          modifiedTime: "02 Oct 2024",
          webViewLink: "https://drive.google.com",
        },
      ];
    }),
    [pe, Ce] = React.useState(false),
    [xe, Se] = React.useState(R),
    [Ve, Ie] = React.useState(false),
    [Pe, nt] = React.useState(false),
    [xt, kt] = React.useState(""),
    [V, he] = React.useState(null),
    [de, ye] = React.useState(""),
    [ce, Ee] = React.useState("Libros M\xE9dicos"),
    [$e, st] = React.useState("Cl\xEDnica M\xE9dica"),
    [Ae, ae] = React.useState("12.5 MB");
  (React.useEffect(() => {
    localStorage.setItem("sophia_drive_files_v2", JSON.stringify(Z));
  }, [Z]),
    React.useEffect(() => {
      localStorage.setItem("sophia_drive_folders_v2", JSON.stringify(q));
    }, [q]),
    React.useEffect(() => {
      localStorage.setItem("sophia_drive_account_v2", R);
    }, [R]),
    React.useEffect(() => {
      localStorage.setItem("sophia_drive_connected_v2", String(L));
    }, [L]),
    React.useEffect(() => {
      a === "drive" && getDriveToken() && Te();
    }, [a]));
  const Te = async () => {
      try {
        (W(true), X(null));
        const J = await gUe();
        if (J && J.length > 0) {
          const Ne = J.map((it, At) => ({
            ...it,
            category: At % 2 === 0 ? "Cl\xEDnica M\xE9dica" : "Farmacolog\xEDa",
            folder: q[At % q.length] || "Libros M\xE9dicos",
          }));
          $(Ne);
        }
        U(true);
      } catch (J) {
        (console.warn("Aviso cargando Google Drive:", J), J.message && J.message.includes("expirada") && U(false));
      } finally {
        W(false);
      }
    },
    Fe = async () => {
      try {
        (W(true), X(null));
        const J = await requestDriveToken();
        (J.email && H(J.email), U(true), await Te(), triggerCelebration());
      } catch (J) {
        (console.error("Error conectando Google Drive:", J),
          X(
            "Google abri\xF3 la ventana de autorizaci\xF3n. Si fue cancelada o bloqueada, tus archivos se mantendr\xE1n seguros en tu espacio local.",
          ));
      } finally {
        W(false);
      }
    },
    Be = () => {
      (clearDriveSession(), U(false), triggerCelebration());
    },
    [He, F] = React.useState(""),
    [me, ke] = React.useState("Farmacolog\xEDa"),
    [Ge, fe] = React.useState("pdf"),
    [se, K] = React.useState("8.4 MB"),
    [we, Me] = React.useState(""),
    [je, Je] = React.useState(null),
    ht = ["Todas", "Anatom\xEDa", "Farmacolog\xEDa", "Patolog\xEDa", "Cl\xEDnica M\xE9dica", "Pediatr\xEDa"],
    Xe = library.filter((J) => {
      var At;
      const Ne = c === "Todas" || J.category === c,
        it =
          J.title.toLowerCase().includes(o.toLowerCase()) ||
          ((At = J.description) == null ? void 0 : At.toLowerCase().includes(o.toLowerCase()));
      return Ne && it;
    }),
    Bt = async (J, Ne = N) => {
      if (J.trim()) {
        A(true);
        try {
          T([]);
        } catch (it) {
          console.warn("PubMed search error:", it);
        } finally {
          A(false);
        }
      }
    };
  const bt = (J) => {
      var it;
      const Ne = (it = J.target.files) == null ? void 0 : it[0];
      if (Ne) {
        (Je(Ne), F(Ne.name));
        const At = (Ne.size / (1024 * 1024)).toFixed(1);
        (K(`${At} MB`),
          Ne.name.toLowerCase().endsWith(".pdf")
            ? fe("pdf")
            : (Ne.name.toLowerCase().endsWith(".doc") || Ne.name.toLowerCase().endsWith(".docx"), fe("doc")));
      }
    },
    et = (J) => {
      if ((J.preventDefault(), !He.trim())) return;
      let Ne;
      (je && (Ne = URL.createObjectURL(je)),
        addLibraryResource({
          title: He.trim(),
          category: me,
          type: Ge,
          fileSize: se,
          url: Ne,
          description: we || "Documento cl\xEDnico a\xF1adido a la biblioteca m\xE9dica.",
        }),
        F(""),
        Me(""),
        Je(null),
        p(false),
        triggerCelebration());
    },
    It = (J) => {
      var Ne;
      (addLibraryResource({
        title: J.name,
        category: J.category || "Cl\xEDnica M\xE9dica",
        type: (Ne = J.mimeType) != null && Ne.includes("pdf") ? "pdf" : "doc",
        fileSize: J.size || "10.0 MB",
        url: J.webViewLink || "#",
        description: `Importado desde Google Drive (Carpeta: ${J.folder || "General"}).`,
      }),
        triggerCelebration());
    },
    Xt = async (J) => {
      if ((J.preventDefault(), !xt.trim())) return;
      const Ne = xt.trim();
      if ((q.includes(Ne) || P((it) => [...it, Ne]), getDriveToken()))
        try {
          await xUe(Ne);
        } catch (it) {
          console.warn("Aviso creando carpeta en Drive API:", it);
        }
      (kt(""), nt(false), triggerCelebration());
    },
    xn = async (J) => {
      if ((J.preventDefault(), !de.trim() && !V)) return;
      const Ne = V ? V.name : de.trim(),
        it = V ? `${(V.size / (1024 * 1024)).toFixed(1)} MB` : Ae || "5.0 MB";
      let At = null;
      if (V && getDriveToken())
        try {
          At = await yUe(V);
        } catch (Ot) {
          console.warn("Aviso subiendo a Drive API:", Ot);
        }
      const Kt = {
        id: (At == null ? void 0 : At.id) || "drv-" + Date.now(),
        name: Ne,
        size: it,
        mimeType: (V == null ? void 0 : V.type) || "application/pdf",
        category: $e,
        folder: ce,
        modifiedTime: /* @__PURE__ */ new Date().toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" }),
        webViewLink: (At == null ? void 0 : At.webViewLink) || "https://drive.google.com",
      };
      ($((Ot) => [Kt, ...Ot]), ye(""), he(null), Ie(false), triggerCelebration());
    },
    tr = (J) => {
      $((Ne) => Ne.filter((it) => it.id !== J));
    },
    ue = (J) => {
      (addLibraryResource({
        title: J.title,
        category: "Cl\xEDnica M\xE9dica",
        type: "link",
        fileSize: "PubMed ID: " + J.id,
        url: J.url,
        description: `Autores: ${J.authors} (${J.pubdate}). Fuente: ${J.source}`,
      }),
        triggerCelebration());
    };
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-7xl mx-auto"
    >
      <div className="liquid-glass relative overflow-hidden px-5 py-5 sm:px-7 sm:py-6" style={{ isolation: "isolate" }}>
        <div className="lib-aurora" aria-hidden />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] opacity-60">Recursos y literatura médica</span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
              <span className="lib-gradient-text">Biblioteca médica</span>
              <motion.span aria-hidden className="text-2xl inline-block" animate={{ rotate: [0, -8, 8, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}>📚</motion.span>
            </h1>
            <p className="text-xs sm:text-sm font-semibold opacity-70 mt-1 max-w-xl">
              Tus documentos, la biblioteca pública de medicina en español (Europe PMC y MedlinePlus) y tu Google Drive en un solo lugar.
            </p>
          </div>
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => p(true)}
            className="bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] text-white font-extrabold text-xs sm:text-sm px-5 py-3 min-h-[46px] rounded-full shadow-lg shadow-sky-400/30 hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center gap-2 cursor-pointer self-start sm:self-auto"
          >
            <span className="material-symbols-outlined text-base">upload_file</span>
            <span className="whitespace-nowrap">Subir PDF / archivo</span>
          </motion.button>
        </div>
        <div className="relative mt-5 inline-flex max-w-full overflow-x-auto no-scrollbar p-1 rounded-full glass-pill-btn" role="tablist" aria-label="Secciones de la biblioteca">
          {[
            ["biblioteca", "local_library", `Mis documentos (${library.length})`],
            ["pubmed", "travel_explore", "Biblioteca pública"],
            ["drive", "add_to_drive", "Google Drive"],
          ].map(([id, icon, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={a === id}
              onClick={() => s(id)}
              className={`relative px-4 sm:px-5 py-2.5 min-h-[42px] rounded-full text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${a === id ? "text-white" : "opacity-75 hover:opacity-100"}`}
            >
              {a === id && (
                <motion.span layoutId="biblioteca-tab-pill" className="absolute inset-0 rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] shadow-md" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
              )}
              <span className="relative z-10 material-symbols-outlined text-sm">{icon}</span>
              <span className="relative z-10">{label}</span>
            </button>
          ))}
        </div>
      </div>
      {a === "biblioteca" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { name: "Anatom\xEDa", count: "Atlas & Cortes", icon: "accessibility_new", color: "bg-[color:var(--b-sky-100)] text-[color:var(--t-sky-700)]" },
              { name: "Farmacolog\xEDa", count: "Gu\xEDas & LADME", icon: "prescriptions", color: "bg-[color:var(--b-pink-100)] text-[color:var(--t-xec4899)]" },
              { name: "Patolog\xEDa", count: "Biopsias & H&E", icon: "microbiology", color: "bg-[color:var(--b-amber-100)] text-[color:var(--t-amber-700)]" },
              {
                name: "Cl\xEDnica M\xE9dica",
                count: "Semiolog\xEDa",
                icon: "stethoscope",
                color: "bg-[color:var(--b-emerald-100)] text-[color:var(--t-emerald-700)]",
              },
              { name: "Pediatr\xEDa", count: "Dosis & TEP", icon: "child_care", color: "bg-[color:var(--b-purple-100)] text-[color:var(--t-purple-700)]" },
            ].map((J) => {
              const Ne = c === J.name;
              return (
                <button
                  onClick={() => h(Ne ? "Todas" : J.name)}
                  className={`p-4 rounded-3xl text-left transition-all hover:scale-103 cursor-pointer ${Ne ? "bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] text-white shadow-md shadow-sky-400/25 border border-[color:var(--o-white)]/80" : "liquid-glass hover:bg-[color:var(--b-white)]/90 text-[color:var(--t-slate-700)]"}`}
                  key={J.name}
                >
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center mb-3 ${Ne ? "bg-[color:var(--b-white)]/20 text-white" : J.color}`}
                  >
                    <span className="material-symbols-outlined text-xl">{J.icon}</span>
                  </div>
                  <h4 className="text-sm font-black truncate">{J.name}</h4>
                  <span className={`text-[11px] font-bold ${Ne ? "text-white/80" : "text-[color:var(--t-x6f787e)]"}`}>{J.count}</span>
                </button>
              );
            })}
          </div>
          <div className="bg-[color:var(--b-white)] materia-card p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between items-center">
            <div className="relative w-full sm:w-80">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--t-x6f787e)] text-lg">
                search
              </span>
              <input
                type="text"
                placeholder="Buscar por título o materia..."
                value={o}
                onChange={(J) => l(J.target.value)}
                className="w-full input-soft pl-10 pr-4 py-2.5 rounded-2xl text-xs font-bold text-[color:var(--t-x181c1f)]"
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar w-full sm:w-auto">
              {ht.map((J) => (
                <button
                  onClick={() => h(J)}
                  className={`text-xs font-black px-3.5 py-1.5 rounded-full transition-all flex-shrink-0 ${c === J ? "bg-[color:var(--b-x0369a1)] text-white shadow-xs" : "bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xbae6fd)]"}`}
                  key={J}
                >
                  {J}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Xe.map((J) => (
              <div
                className="bg-[color:var(--b-white)] materia-card p-5 sm:p-6 flex flex-col justify-between space-y-4 hover:shadow-lg transition-all border-2 border-[color:var(--o-xbae6fd)]/40"
                key={J.id}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="px-3 py-1 bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] rounded-full text-[10px] font-black border border-[color:var(--o-xbae6fd)]">
                      {J.category}
                    </span>
                    <span className="text-[10px] font-bold text-[color:var(--t-x6f787e)]">{J.viewedAt || "Reciente"}</span>
                  </div>
                  <h3 className="text-base font-black text-[color:var(--t-x181c1f)] mt-3 line-clamp-2 leading-snug">{J.title}</h3>
                  <p className="text-xs text-[color:var(--t-x6f787e)] font-semibold mt-1.5 line-clamp-2">{J.description}</p>
                </div>
                <div className="pt-3 border-t border-[color:var(--o-xf1f5f9)] flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <span className="text-[11px] font-bold text-[color:var(--t-x0369a1)] flex items-center gap-1 whitespace-nowrap">
                    <span className="material-symbols-outlined text-sm">picture_as_pdf</span>
                    <span>{J.fileSize}</span>
                  </span>
                  <div className="flex items-center gap-2 flex-wrap justify-end ml-auto">
                    <button
                      onClick={() =>
                        b({
                          title: J.title,
                          category: J.category,
                          description: J.description,
                          fileSize: J.fileSize,
                          type: J.type,
                          url: J.url,
                        })
                      }
                      className="px-3 py-1.5 bg-gradient-to-r from-[var(--b-sky-400)] via-[var(--b-indigo-400)] to-[var(--b-pink-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-pink-500)] text-white text-xs font-black rounded-full transition-all flex items-center gap-1 shadow-xs hover:scale-105 cursor-pointer border border-[color:var(--o-white)]/60"
                      title="Preguntar a Cinnabot IA sobre este material"
                    >
                      <span>✨</span>
                      <span>Preguntar a Cinnabot</span>
                    </button>
                    <button
                      onClick={() => y(J)}
                      className="px-3 py-1.5 bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] text-white text-xs font-bold rounded-full transition-all flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-xs">visibility</span>
                      <span>Leer</span>
                    </button>
                    <button
                      onClick={() => deleteLibraryResource(J.id)}
                      className="text-[color:var(--t-xcbd5e1)] hover:text-[color:var(--t-xef4444)] p-1 transition-colors"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {L && Z.length > 0 && (
            <div className="space-y-4 pt-6 border-t border-[color:var(--o-slate-200)]/60">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[color:var(--b-sky-100)] text-[color:var(--t-x0284c7)] flex items-center justify-center text-base">
                    ☁️
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-bold text-[color:var(--t-slate-800)] flex items-center gap-1.5">
                      <span>Tus Archivos de Google Drive ({Z.length})</span>
                      <span className="px-2 py-0.2 bg-[color:var(--b-emerald-100)] text-[color:var(--t-emerald-700)] rounded-full text-[10px] font-extrabold">
                        Sincronizado ✨
                      </span>
                    </h3>
                    <span className="text-[11px] font-semibold text-[color:var(--t-slate-400)]">
                      Disponibles para lectura directa y consultas con Cinnabot IA
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => s("drive")}
                  className="text-xs font-bold text-[color:var(--t-x0284c7)] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Ver todas las carpetas</span>
                  <span className="material-symbols-outlined text-xs">arrow_forward</span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Z.map((J) => (
                  <div
                    className="liquid-glass p-5 flex flex-col justify-between space-y-3 hover:shadow-md transition-all border border-[color:var(--o-sky-200)]/60 rounded-3xl bg-[color:var(--b-white)]/80"
                    key={J.id}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="px-2.5 py-0.5 bg-[color:var(--b-sky-50)] text-[color:var(--t-x0284c7)] rounded-full text-[10px] font-black border border-[color:var(--o-sky-200)] flex items-center gap-1">
                          <span>☁️</span>
                          <span>{J.folder || "Google Drive"}</span>
                        </span>
                        <span className="text-[10px] font-bold text-[color:var(--t-slate-400)]">{J.size || "Drive"}</span>
                      </div>
                      <h4 className="text-sm font-black text-[color:var(--t-slate-800)] mt-2 line-clamp-2 leading-snug" title={J.name}>
                        {J.name}
                      </h4>
                    </div>
                    <div className="pt-2.5 border-t border-[color:var(--o-slate-100)] flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        {J.webViewLink && (
                          <a
                            href={J.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 bg-[color:var(--b-slate-100)] hover:bg-[color:var(--b-slate-200)] text-[color:var(--t-slate-700)] text-xs font-bold rounded-full transition-all flex items-center gap-1"
                            title="Abrir en Google Drive"
                          >
                            <span className="material-symbols-outlined text-xs">open_in_new</span>
                            <span>Abrir</span>
                          </a>
                        )}
                      </div>
                      <button
                        onClick={() =>
                          b({
                            title: J.name,
                            category: J.folder || "Google Drive",
                            description: `Archivo de Google Drive. Enlace: ${J.webViewLink || ""}`,
                            mimeType: J.mimeType,
                            url: J.webViewLink,
                          })
                        }
                        className="px-3 py-1 bg-gradient-to-r from-[var(--b-sky-400)] via-[var(--b-indigo-400)] to-[var(--b-pink-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-pink-500)] text-white text-[11px] font-black rounded-full transition-all flex items-center gap-1 shadow-xs hover:scale-105 cursor-pointer border border-[color:var(--o-white)]/60"
                        title="Preguntar a Cinnabot IA sobre este archivo de Drive"
                      >
                        <span>✨</span>
                        <span>Preguntar a Cinnabot</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {a === "pubmed" && <BibliotecaPublica />}
      {a === "drive" && (
        <div className="space-y-6">
          <div className="bg-[color:var(--b-white)] materia-card p-6 border-2 border-[color:var(--o-xbae6fd)] flex flex-col md:flex-row items-center justify-between gap-6 shadow-xs">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] flex items-center justify-center flex-shrink-0 shadow-inner">
                <span className="material-symbols-outlined text-3xl">add_to_drive</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-black text-[color:var(--t-x0369a1)]">Google Drive Médico de Sophia 🌸</h3>
                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${L ? "bg-[color:var(--b-xdcfce7)] text-[color:var(--t-x15803d)] border-[color:var(--o-x86efac)]" : "bg-[color:var(--b-xfef3c7)] text-[color:var(--t-xb45309)] border-[color:var(--o-xfde68a)]"}`}
                  >
                    {L ? "Conectado \u2728" : "Modo Local / Desconectado"}
                  </span>
                </div>
                <p className="text-xs font-bold text-[color:var(--t-x6f787e)] mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>
                    {"Cuenta: "}
                    <strong>{R}</strong>
                  </span>
                  <button
                    onClick={() => {
                      (Se(R), Ce(true));
                    }}
                    className="text-[color:var(--t-x0369a1)] hover:underline text-[11px] font-extrabold cursor-pointer"
                  >
                    (Cambiar cuenta / carpeta)
                  </button>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap">
              <button
                onClick={() => nt(true)}
                className="bg-[color:var(--b-xf0f9ff)] hover:bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] font-extrabold text-xs px-4 py-2.5 rounded-full transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">create_new_folder</span>
                <span>+ Nueva Carpeta</span>
              </button>
              <button
                onClick={() => Ie(true)}
                className="bg-[color:var(--b-xfdf2f8)] hover:bg-[color:var(--b-xfce7f3)] text-[color:var(--t-xdb2777)] border border-[color:var(--o-xfbcfe8)] font-extrabold text-xs px-4 py-2.5 rounded-full transition-all flex items-center gap-1.5 cursor-pointer shadow-xs hover:scale-105"
              >
                <span className="material-symbols-outlined text-sm">post_add</span>
                <span>+ Subir a Drive</span>
              </button>
              <button
                onClick={L ? Be : Fe}
                disabled={O}
                className={`font-extrabold text-xs px-5 py-2.5 rounded-full shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 ${L ? "bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] text-white shadow-[#0369a1]/30" : "bg-[color:var(--b-x10b981)] hover:bg-[color:var(--b-x059669)] text-white shadow-[#10b981]/30"}`}
              >
                <span className="material-symbols-outlined text-base">sync</span>
                <span>{O ? "Abriendo Google..." : L ? "Sincronizado \u2728 (Desconectar)" : "Vincular Google Drive Real"}</span>
              </button>
            </div>
          </div>
          {j && (
            <div className="p-3 bg-[color:var(--b-xfef2f2)] border border-[color:var(--o-xfca5a5)] rounded-2xl text-xs text-[color:var(--t-x991b1b)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-base text-[color:var(--t-xef4444)]">info</span>
                <span>{j}</span>
              </div>
              <button onClick={() => X(null)} className="text-[color:var(--t-x991b1b)] hover:text-black font-bold text-xs">
                ✕
              </button>
            </div>
          )}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <span className="text-xs font-black text-[color:var(--t-x6f787e)] mr-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">folder</span>Carpetas:
            </span>
            <button
              onClick={() => ne("Todos")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all ${te === "Todos" ? "bg-[color:var(--b-x0369a1)] text-white shadow-xs" : "bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] hover:bg-[color:var(--b-xf0f9ff)]"}`}
            >
              Todos ({Z.length})
            </button>
            {q.map((J) => {
              const Ne = Z.filter((it) => it.folder === J).length;
              return (
                <button
                  onClick={() => ne(J)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all flex items-center gap-1.5 whitespace-nowrap ${te === J ? "bg-[color:var(--b-x0369a1)] text-white shadow-xs" : "bg-[color:var(--b-white)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] hover:bg-[color:var(--b-xf0f9ff)]"}`}
                  key={J}
                >
                  <span className="material-symbols-outlined text-sm">folder_open</span>
                  <span>
                    {J}
                    {" ("}
                    {Ne})
                  </span>
                </button>
              );
            })}
          </div>
          {Z.filter((J) => te === "Todos" || J.folder === te).length === 0 ? (
            <div className="p-10 text-center bg-[color:var(--b-white)] materia-card border-2 border-dashed border-[color:var(--o-xbae6fd)] rounded-3xl">
              <span className="material-symbols-outlined text-4xl text-[color:var(--t-x7dd3fc)] mb-2">folder_off</span>
              <h4 className="text-sm font-black text-[color:var(--t-x0369a1)]">No hay archivos en esta carpeta de Google Drive</h4>
              <p className="text-xs text-[color:var(--t-x6f787e)] font-semibold mt-1">
                {"Haz clic en "}
                <strong>+ Subir a Drive</strong>
                {" para guardar tus libros, artículos o guías."}
              </p>
              <button
                onClick={() => Ie(true)}
                className="mt-4 bg-[color:var(--b-x0369a1)] text-white text-xs font-black px-5 py-2.5 rounded-full hover:bg-[color:var(--b-x0284c7)] transition-all cursor-pointer"
              >
                + Subir Primer Archivo
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Z.filter((J) => te === "Todos" || J.folder === te).map((J) => {
                var Ne;
                return (
                  <div
                    className="bg-[color:var(--b-white)] materia-card p-5 border-2 border-[color:var(--o-xbae6fd)]/40 hover:border-[color:var(--o-x0369a1)] transition-all flex flex-col gap-3 group shadow-xs min-w-0"
                    key={J.id}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                        <span className="material-symbols-outlined text-2xl">
                          {(Ne = J.mimeType) != null && Ne.includes("pdf") ? "picture_as_pdf" : "description"}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-black text-[color:var(--t-x181c1f)] truncate" title={J.name}>
                          {J.name}
                        </h4>
                        <p className="text-[11px] font-semibold text-[color:var(--t-x6f787e)] mt-0.5">
                          {J.size || "10.0 MB"}
                          {" • "}
                          <span className="text-[color:var(--t-x0369a1)] font-bold">{J.folder || "Google Drive"}</span>
                          {" • "}
                          {J.modifiedTime || "Sincronizado"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap pt-3 border-t border-[color:var(--o-xbae6fd)]/40">
                      <button
                        onClick={() =>
                          b({
                            title: J.name,
                            category: J.folder || "Google Drive",
                            description: `Archivo de Google Drive. Enlace: ${J.webViewLink || ""}`,
                            mimeType: J.mimeType,
                            url: J.webViewLink,
                          })
                        }
                        className="bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-pink-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-pink-500)] text-white font-black px-3.5 py-2 min-h-[36px] rounded-full text-xs transition-all flex items-center gap-1 hover:scale-105 cursor-pointer shadow-xs border border-[color:var(--o-white)]/60"
                        title="Preguntar a Cinnabot IA sobre este archivo"
                      >
                        <span>✨</span>
                        <span>Preguntar a Cinnabot</span>
                      </button>
                      {J.webViewLink && (
                        <a
                          href={J.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="w-9 h-9 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] hover:bg-[color:var(--b-xe0f2fe)] flex items-center justify-center transition-colors cursor-pointer"
                          title="Abrir en Google Drive"
                        >
                          <span className="material-symbols-outlined text-sm">open_in_new</span>
                        </a>
                      )}
                      <button
                        onClick={() => It(J)}
                        className="bg-[color:var(--b-xf0f9ff)] hover:bg-[color:var(--b-xe0f2fe)] text-[color:var(--t-x0369a1)] border border-[color:var(--o-xbae6fd)] px-3.5 py-2 min-h-[36px] rounded-full text-xs font-bold transition-all flex items-center gap-1 hover:scale-105 cursor-pointer"
                        title="Importar a Mis Documentos de estudio"
                      >
                        <span className="material-symbols-outlined text-sm">bookmark_add</span>
                        <span>Importar</span>
                      </button>
                      <button
                        onClick={() => tr(J.id)}
                        className="w-9 h-9 rounded-full bg-[color:var(--b-xfef2f2)] text-[color:var(--t-xef4444)] hover:bg-[color:var(--b-xfee2e2)] flex items-center justify-center transition-colors cursor-pointer"
                        title="Eliminar de vista"
                      >
                        <span className="material-symbols-outlined text-sm">delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      <AnimatePresence>
        {pe && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[28px] max-w-md w-full p-6 border-2 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xe0f2fe)] pb-3">
                <h3 className="text-base font-black text-[color:var(--t-x0369a1)] flex items-center gap-2">
                  <span className="material-symbols-outlined text-xl">manage_accounts</span>
                  <span>Configurar Cuenta de Google Drive</span>
                </h3>
                <button
                  onClick={() => Ce(false)}
                  className="w-7 h-7 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] flex items-center justify-center cursor-pointer"
                >
                  ×
                </button>
              </div>
              <div className="space-y-4 text-xs font-semibold">
                <div>
                  <label className="block text-[color:var(--t-x0369a1)] mb-1 font-bold">Correo electrónico de Google deseado:</label>
                  <input
                    type="email"
                    required
                    placeholder="ejemplo@gmail.com"
                    value={xe}
                    onChange={(J) => Se(J.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[color:var(--o-xbae6fd)] focus:outline-[color:var(--o-x0369a1)] text-xs font-bold"
                  />
                  <p className="text-[11px] text-[color:var(--t-x6f787e)] mt-1">
                    Puedes elegir la cuenta que prefieras para organizar tus libros y carpetas médicas.
                  </p>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => Ce(false)}
                    className="px-4 py-2 rounded-full text-xs font-bold text-[color:var(--t-x6f787e)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      xe.trim() && (H(xe.trim()), U(true), Ce(false), triggerCelebration());
                    }}
                    className="px-5 py-2 rounded-full bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    Guardar Cuenta
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {Pe && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[28px] max-w-md w-full p-6 border-2 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xe0f2fe)] pb-3">
                <h3 className="text-base font-black text-[color:var(--t-x0369a1)] flex items-center gap-2">
                  <span className="material-symbols-outlined text-xl">create_new_folder</span>
                  <span>Crear Nueva Carpeta en Drive</span>
                </h3>
                <button
                  onClick={() => nt(false)}
                  className="w-7 h-7 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] flex items-center justify-center cursor-pointer"
                >
                  ×
                </button>
              </div>
              <form onSubmit={Xt} className="space-y-4 text-xs font-semibold">
                <div>
                  <label className="block text-[color:var(--t-x0369a1)] mb-1 font-bold">Nombre de la Carpeta Médica:</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Cirugía Menor y Suturas"
                    value={xt}
                    onChange={(J) => kt(J.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[color:var(--o-xbae6fd)] focus:outline-[color:var(--o-x0369a1)] text-xs font-bold"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => nt(false)}
                    className="px-4 py-2 rounded-full text-xs font-bold text-[color:var(--t-x6f787e)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] text-white text-xs font-bold shadow-xs cursor-pointer"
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
        {Ve && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[28px] max-w-md w-full p-6 border-2 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xe0f2fe)] pb-3">
                <h3 className="text-base font-black text-[color:var(--t-x0369a1)] flex items-center gap-2">
                  <span className="material-symbols-outlined text-xl">upload_file</span>
                  <span>Subir / Registrar Archivo en Drive ☁️</span>
                </h3>
                <button
                  onClick={() => Ie(false)}
                  className="w-7 h-7 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] flex items-center justify-center cursor-pointer"
                >
                  ×
                </button>
              </div>
              <form onSubmit={xn} className="space-y-4 text-xs font-semibold">
                <div className="p-3 bg-[color:var(--b-xf0f9ff)] border-2 border-dashed border-[color:var(--o-xbae6fd)] rounded-2xl text-center space-y-1.5">
                  <span className="material-symbols-outlined text-2xl text-[color:var(--t-x0369a1)]">upload_file</span>
                  <p className="text-xs text-[color:var(--t-x0369a1)] font-bold">Subir archivo real a Google Drive</p>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.epub,.pptx"
                    onChange={(J) => {
                      var it;
                      const Ne = (it = J.target.files) == null ? void 0 : it[0];
                      if (Ne) {
                        (he(Ne), ye(Ne.name));
                        const At = (Ne.size / (1024 * 1024)).toFixed(1);
                        ae(`${At} MB`);
                      }
                    }}
                    className="w-full text-[11px] text-[color:var(--t-x6f787e)] file:mr-2 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[color:var(--b-x0369a1)] file:text-white hover:file:bg-[color:var(--b-x0284c7)] cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--t-x0369a1)] mb-1 font-bold">Nombre del Archivo / Libro PDF:</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Robbins Patología - Capítulo 5 (Inflamación).pdf"
                    value={de}
                    onChange={(J) => ye(J.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[color:var(--o-xbae6fd)] focus:outline-[color:var(--o-x0369a1)] text-xs font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[color:var(--t-x0369a1)] mb-1 font-bold">Carpeta Destino:</label>
                    <select
                      value={ce}
                      onChange={(J) => Ee(J.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[color:var(--o-xbae6fd)] text-xs"
                    >
                      {q.map((J) => (
                        <option value={J} key={J}>
                          {J}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[color:var(--t-x0369a1)] mb-1 font-bold">Tamaño:</label>
                    <input
                      type="text"
                      value={Ae}
                      onChange={(J) => ae(J.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[color:var(--o-xbae6fd)] text-xs"
                      placeholder="Ej: 15.4 MB"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[color:var(--t-x0369a1)] mb-1 font-bold">Especialidad / Materia:</label>
                  <select
                    value={$e}
                    onChange={(J) => st(J.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[color:var(--o-xbae6fd)] text-xs"
                  >
                    <option value="Clínica Médica">Clínica Médica</option>
                    <option value="Farmacología">Farmacología</option>
                    <option value="Pediatría">Pediatría</option>
                    <option value="Patología">Patología</option>
                    <option value="Anatomía">Anatomía</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => Ie(false)}
                    className="px-4 py-2 rounded-full text-xs font-bold text-[color:var(--t-x6f787e)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    Guardar en Drive
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {d && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[28px] max-w-md w-full p-6 border-2 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xe0f2fe)] pb-3">
                <h3 className="text-base font-black text-[color:var(--t-x0369a1)]">Subir Documento Médico (PDF / Guía) 📄</h3>
                <button
                  onClick={() => p(false)}
                  className="w-7 h-7 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] flex items-center justify-center cursor-pointer"
                >
                  ×
                </button>
              </div>
              <form onSubmit={et} className="space-y-4 text-xs font-semibold">
                <div className="p-4 bg-[color:var(--b-xf0f9ff)] border-2 border-dashed border-[color:var(--o-xbae6fd)] rounded-2xl text-center space-y-2">
                  <span className="material-symbols-outlined text-3xl text-[color:var(--t-x0369a1)]">upload_file</span>
                  <p className="text-xs text-[color:var(--t-x0369a1)] font-bold">Selecciona un archivo desde tu dispositivo</p>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.epub"
                    onChange={bt}
                    className="w-full text-[11px] text-[color:var(--t-x6f787e)] file:mr-2 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[color:var(--b-x0369a1)] file:text-white hover:file:bg-[color:var(--b-x0284c7)] cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[color:var(--t-x0369a1)] mb-1 font-bold">Título del Documento</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Guía de Dosificación Pediátrica 2024.pdf"
                    value={He}
                    onChange={(J) => F(J.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[color:var(--o-xbae6fd)] focus:outline-[color:var(--o-x0369a1)]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[color:var(--t-x0369a1)] mb-1 font-bold">Categoría</label>
                    <select
                      value={me}
                      onChange={(J) => ke(J.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[color:var(--o-xbae6fd)] text-xs"
                    >
                      <option value="Farmacología">Farmacología</option>
                      <option value="Anatomía">Anatomía</option>
                      <option value="Patología">Patología</option>
                      <option value="Clínica Médica">Clínica Médica</option>
                      <option value="Pediatría">Pediatría</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[color:var(--t-x0369a1)] mb-1 font-bold">Tamaño de Archivo</label>
                    <input
                      type="text"
                      value={se}
                      onChange={(J) => K(J.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[color:var(--o-xbae6fd)] text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[color:var(--t-x0369a1)] mb-1 font-bold">Breve Descripción o Resumen</label>
                  <textarea
                    rows={2}
                    placeholder="Resumen del capítulo o apuntes clave..."
                    value={we}
                    onChange={(J) => Me(J.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[color:var(--o-xbae6fd)] text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => p(false)}
                    className="px-4 py-2 rounded-full text-xs font-bold text-[color:var(--t-x6f787e)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-[color:var(--b-x0369a1)] hover:bg-[color:var(--b-x0284c7)] text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    Añadir a Biblioteca
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {g && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[color:var(--b-white)] rounded-[28px] max-w-2xl w-full p-6 sm:p-7 border-2 border-[color:var(--o-xbae6fd)] shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[color:var(--o-xe0f2fe)] pb-3">
                <div>
                  <span className="text-[10px] font-black uppercase text-[color:var(--t-x0369a1)] bg-[color:var(--b-xe0f2fe)] px-2.5 py-0.5 rounded-full">
                    {g.category}
                  </span>
                  <h3 className="text-base font-black text-[color:var(--t-x181c1f)] mt-1">{g.title}</h3>
                </div>
                <button
                  onClick={() => y(null)}
                  className="w-8 h-8 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0369a1)] flex items-center justify-center cursor-pointer"
                >
                  ×
                </button>
              </div>
              <div className="p-5 bg-[color:var(--b-xf8fafc)] rounded-2xl border border-[color:var(--o-xe2e8f0)] space-y-3 text-xs leading-relaxed text-[color:var(--t-x334155)]">
                <h4 className="font-bold text-sm text-[color:var(--t-x0369a1)]">Resumen del Documento Clínico:</h4>
                <p>{g.description}</p>
                {g.url && g.url.startsWith("blob:") && (
                  <div className="p-3 bg-[color:var(--b-xe0f2fe)] rounded-xl border border-[color:var(--o-xbae6fd)] flex items-center justify-between">
                    <span className="font-bold text-[color:var(--t-x0369a1)]">Archivo cargado localmente</span>
                    <a
                      href={g.url}
                      download={g.title}
                      className="px-3.5 py-1 bg-[color:var(--b-x0369a1)] text-white rounded-full text-xs font-bold hover:bg-[color:var(--b-x0284c7)]"
                    >
                      Descargar / Abrir
                    </a>
                  </div>
                )}
                <div className="p-4 bg-[color:var(--b-xf0f9ff)] rounded-xl border border-[color:var(--o-xbae6fd)] space-y-1 text-xs">
                  <p className="font-bold text-[color:var(--t-x0369a1)]">Capítulos y Perlas de Estudio:</p>
                  <ul className="list-disc list-inside space-y-1 text-[color:var(--t-x64748b)]">
                    <li>Fundamentos farmacocinéticos y mecanismos moleculares.</li>
                    <li>Tablas de dosificación por kilogramo de peso en pacientes pediátricos.</li>
                    <li>Guía de correlación fisiopatológica para el examen semestral.</li>
                  </ul>
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  onClick={() => y(null)}
                  className="px-5 py-2 rounded-full bg-[color:var(--b-x0369a1)] text-white text-xs font-bold shadow-xs hover:bg-[color:var(--b-x0284c7)] cursor-pointer"
                >
                  Cerrar Lector
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
