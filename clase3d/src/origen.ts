/**
 * ¿De dónde saco los documentos? — 💻 de este dispositivo o 📚 de tu biblioteca del portal.
 * elegirDocumentos() muestra una ventanita y devuelve los File elegidos (o [] si cancela).
 * Los de la biblioteca se descargan de /api/biblioteca/archivo/:id/:nombre y se vuelven File, así el resto
 * (documentos.ts / archivos.ts) los trata igual que uno subido del PC.
 */
import { ACEPTA_INPUT } from "./archivos";

interface DocMeta {
  id: string;
  nombre: string;
  tipo: string;
  size: number;
  materia: string;
  creado: string;
  resumen?: string;
  pdf?: string;
  desde?: string;
}

const EXT_OK = /\.(pdf|pptx|docx|png|jpe?g|webp|txt|md)$/i;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const icono = (n: string) => (/\.pdf$/i.test(n) ? "📕" : /\.pptx$/i.test(n) ? "📙" : /\.docx$/i.test(n) ? "📘" : /\.(png|jpe?g|webp)$/i.test(n) ? "🖼️" : "📄");
const peso = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

let estilos = false;
function ponerEstilos() {
  if (estilos) return;
  estilos = true;
  const st = document.createElement("style");
  st.textContent = `
.og-fondo { position: fixed; inset: 0; z-index: 9999; background: rgba(40, 24, 80, .35); display: grid; place-items: center; backdrop-filter: blur(3px); font-family: inherit; }
.og { width: min(560px, 94vw); max-height: 86vh; display: flex; flex-direction: column; background: #fff; color: #33285c; border-radius: 24px; padding: 18px; box-shadow: 0 20px 60px rgba(60, 30, 120, .3); }
.og h2 { margin: 0 0 4px; font-size: 19px; }
.og .og-sub { margin: 0 0 12px; font-size: 13px; font-weight: 700; opacity: .6; }
.og-dos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.og-dos button { border: 2px solid #ece8ff; background: #faf8ff; border-radius: 18px; padding: 16px 10px; font: inherit; font-weight: 900; font-size: 15px; color: #33285c; cursor: pointer; display: grid; gap: 4px; }
.og-dos button span { font-size: 30px; }
.og-dos button small { font-weight: 700; opacity: .6; font-size: 12px; }
.og-dos button:hover { border-color: #b69cff; background: #f3eeff; }
.og-buscar { width: 100%; box-sizing: border-box; border: 2px solid #ece8ff; border-radius: 14px; padding: 9px 12px; font: inherit; font-weight: 700; margin-bottom: 8px; }
.og-lista { overflow: auto; flex: 1; min-height: 120px; display: grid; gap: 6px; align-content: start; padding: 2px; }
.og-doc { display: grid; grid-template-columns: auto auto 1fr; gap: 8px; align-items: center; border: 2px solid #f1edff; border-radius: 14px; padding: 8px 10px; cursor: pointer; }
.og-doc:hover { border-color: #d9ccff; }
.og-doc.sel { border-color: #ec4899; background: #fdf2f8; }
.og-doc b { display: block; font-size: 13.5px; word-break: break-word; }
.og-doc small { display: block; font-size: 11.5px; font-weight: 700; opacity: .6; }
.og-doc input { width: 18px; height: 18px; accent-color: #ec4899; }
.og-pie { display: flex; gap: 8px; justify-content: flex-end; align-items: center; margin-top: 12px; }
.og-pie .og-n { margin-right: auto; font-size: 13px; font-weight: 800; opacity: .7; }
.og-pie button { border: 0; border-radius: 999px; padding: 9px 16px; font: inherit; font-weight: 900; cursor: pointer; background: #f1edff; color: #5b4e8c; }
.og-pie button.og-ok { background: linear-gradient(135deg, #ec4899, #a855f7); color: #fff; }
.og-pie button:disabled { opacity: .5; cursor: default; }
.og-cuaderno { font: inherit; text-align: left; background: #fff; color: #33285c; border-left: 6px solid var(--c, #b69cff); }
.og-nota { font-size: 13px; font-weight: 700; opacity: .7; padding: 14px 4px; }`;
  document.head.appendChild(st);
}

/** Muestra la ventanita y devuelve los archivos elegidos. `directo: "biblioteca"` salta la primera pregunta. */
export function elegirDocumentos(titulo = "¿De dónde saco los documentos?", directo?: "biblioteca"): Promise<File[]> {
  ponerEstilos();
  return new Promise((listo) => {
    const fondo = document.createElement("div");
    fondo.className = "og-fondo";
    fondo.innerHTML = `<div class="og" role="dialog" aria-label="${esc(titulo)}"></div>`;
    document.body.appendChild(fondo);
    const caja = fondo.firstElementChild as HTMLElement;
    let terminado = false;
    const fin = (fs: File[]) => {
      if (terminado) return;
      terminado = true;
      fondo.remove();
      document.removeEventListener("keydown", tecla);
      listo(fs);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && fin([]);
    document.addEventListener("keydown", tecla);
    fondo.addEventListener("mousedown", (e) => e.target === fondo && fin([]));

    const desdeDispositivo = () => {
      const inp = document.createElement("input");
      inp.type = "file";
      inp.multiple = true;
      inp.accept = ACEPTA_INPUT;
      inp.style.display = "none";
      document.body.appendChild(inp);
      inp.onchange = () => {
        const fs = [...(inp.files || [])];
        inp.remove();
        fin(fs);
      };
      // si cierra el diálogo sin elegir, el input queda colgando: lo quito al volver el foco
      const cancelar = () => {
        if (terminado || inp.files?.length) return;
        inp.remove();
        fin([]);
      };
      inp.addEventListener("cancel", cancelar);
      window.addEventListener("focus", () => setTimeout(cancelar, 1200), { once: true });
      inp.click();
      fondo.style.visibility = "hidden";
    };

    const portada = () => {
      caja.innerHTML = `<h2>${esc(titulo)}</h2><p class="og-sub">Puedes elegir varios: un banco de preguntas, un PDF del tema, un PowerPoint…</p>
<div class="og-dos"><button data-o="dis"><span>💻</span>Desde este dispositivo<small>PDF, PowerPoint, Word, imágenes</small></button><button data-o="bib"><span>📚</span>Desde tu biblioteca<small>Los archivos guardados en el portal</small></button></div>
<div class="og-pie"><button data-o="x">Cancelar</button></div>`;
      caja.querySelector<HTMLButtonElement>('[data-o="dis"]')!.onclick = desdeDispositivo;
      caja.querySelector<HTMLButtonElement>('[data-o="bib"]')!.onclick = () => void biblioteca();
      caja.querySelector<HTMLButtonElement>('[data-o="x"]')!.onclick = () => fin([]);
    };

    const biblioteca = async () => {
      caja.innerHTML = `<h2>📚 Tu biblioteca</h2><p class="og-sub">Marca los que quieras usar.</p>
<input class="og-buscar" placeholder="Buscar por nombre, materia o tema…" autocomplete="off">
<div class="og-lista"><p class="og-nota">Cargando tu biblioteca…</p></div>
<div class="og-pie"><span class="og-n"></span>${directo ? "" : '<button data-o="atras">← Atrás</button>'}<button data-o="x">Cancelar</button><button class="og-ok" data-o="ok" disabled>Usar</button></div>`;
      const lista = caja.querySelector<HTMLElement>(".og-lista")!;
      const buscar = caja.querySelector<HTMLInputElement>(".og-buscar")!;
      const ok = caja.querySelector<HTMLButtonElement>('[data-o="ok"]')!;
      const n = caja.querySelector<HTMLElement>(".og-n")!;
      caja.querySelector<HTMLButtonElement>('[data-o="atras"]')?.addEventListener("click", portada);
      caja.querySelector<HTMLButtonElement>('[data-o="x"]')!.onclick = () => fin([]);
      const elegidos = new Set<string>();
      let docs: DocMeta[] = [];
      let materias: Record<string, string> = {};
      try {
        const [r, ix] = await Promise.all([
          fetch("/api/biblioteca", { cache: "no-store" }),
          import("../../src/shared/cuadernos").then((m) => m.loadIndice()).catch(() => null),
        ]);
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || `No pude abrir la biblioteca (${r.status})`);
        // los PDF hechos desde un Word no se muestran aparte; Word con PDF se abre en su versión PDF
        docs = ((j.docs || []) as DocMeta[]).filter((d) => !d.desde && EXT_OK.test(d.nombre));
        for (const m of ix?.materias || []) materias[m.id] = `${m.icono || "📘"} ${m.nombre}`;
      } catch (e: any) {
        lista.innerHTML = `<p class="og-nota">⚠️ ${esc(e?.message || "No pude abrir la biblioteca")}. Revisa tu conexión o sube los archivos desde el dispositivo.</p>`;
        return;
      }
      const pintar = () => {
        const q = buscar.value.trim().toLowerCase();
        const vis = docs.filter((d) => !q || `${d.nombre} ${materias[d.materia] || d.materia} ${d.resumen || ""}`.toLowerCase().includes(q));
        lista.innerHTML = vis.length
          ? vis
              .map(
                (d) =>
                  `<label class="og-doc${elegidos.has(d.id) ? " sel" : ""}" data-id="${esc(d.id)}" title="${esc(d.resumen || d.nombre)}"><input type="checkbox"${elegidos.has(d.id) ? " checked" : ""}><span>${icono(d.nombre)}</span><span><b>${esc(d.nombre)}</b><small>${esc(materias[d.materia] || d.materia || "Sin materia")} · ${peso(d.size)}${d.resumen ? " · " + esc(d.resumen.slice(0, 70)) : ""}</small></span></label>`,
              )
              .join("")
          : `<p class="og-nota">${docs.length ? "No encontré nada con eso." : "Tu biblioteca está vacía (o no tiene PDF, PowerPoint, Word ni imágenes)."}</p>`;
        lista.querySelectorAll<HTMLInputElement>(".og-doc input").forEach((cb) => {
          cb.onchange = () => {
            const id = cb.closest<HTMLElement>(".og-doc")!.dataset.id!;
            cb.checked ? elegidos.add(id) : elegidos.delete(id);
            cb.closest(".og-doc")!.classList.toggle("sel", cb.checked);
            ok.disabled = !elegidos.size;
            n.textContent = elegidos.size ? `${elegidos.size} elegido${elegidos.size > 1 ? "s" : ""}` : "";
          };
        });
      };
      buscar.oninput = pintar;
      pintar();
      buscar.focus();
      ok.onclick = async () => {
        ok.disabled = true;
        const sel = docs.filter((d) => elegidos.has(d.id));
        const fs: File[] = [];
        for (const [i, d] of sel.entries()) {
          ok.textContent = `Descargando ${i + 1}/${sel.length}…`;
          // un Word que tiene su versión PDF: se usa el Word (se lee el texto con mammoth); el PDF es igual de válido
          try {
            const r = await fetch(`/api/biblioteca/archivo/${encodeURIComponent(d.id)}/${encodeURIComponent(d.nombre)}`);
            if (!r.ok) throw new Error(String(r.status));
            const b = await r.blob();
            fs.push(new File([b], d.nombre, { type: d.tipo || b.type }));
          } catch {
            n.textContent = `⚠️ No pude bajar «${d.nombre}»`;
          }
        }
        fin(fs);
      };
    };

    directo ? void biblioteca() : portada();
  });
}

/** Ventanita para elegir en qué cuaderno del portal se guarda el apunte. Llama a `guardar(id)` y muestra el resultado. */
export function elegirCuaderno(titulo: string, sub: string, guardar: (cuaderno: string) => Promise<string>): Promise<boolean> {
  ponerEstilos();
  return new Promise((listo) => {
    const fondo = document.createElement("div");
    fondo.className = "og-fondo";
    fondo.innerHTML = `<div class="og" role="dialog"><h2>${esc(titulo)}</h2><p class="og-sub">${esc(sub)}</p><div class="og-lista og-cuadernos"><p class="og-nota">Cargando cuadernos…</p></div><div class="og-pie"><span class="og-n"></span><button data-o="x">Cerrar</button></div></div>`;
    document.body.appendChild(fondo);
    let ok = false;
    const fin = () => {
      fondo.remove();
      listo(ok);
    };
    fondo.querySelector<HTMLButtonElement>('[data-o="x"]')!.onclick = fin;
    fondo.addEventListener("mousedown", (e) => e.target === fondo && fin());
    const lista = fondo.querySelector<HTMLElement>(".og-lista")!;
    const n = fondo.querySelector<HTMLElement>(".og-n")!;
    import("../../src/shared/cuadernos")
      .then((m) => m.loadIndice())
      .catch(() => null)
      .then((ix) => {
        const ms = ix?.materias || [];
        if (!ms.length) return void (lista.innerHTML = `<p class="og-nota">⚠️ No pude cargar los cuadernos del portal. Revisa tu conexión.</p>`);
        lista.innerHTML = ms.map((m) => `<button class="og-doc og-cuaderno" data-id="${esc(m.id)}" style="--c:${esc(m.color || "#b69cff")}"><span>${esc(m.icono || "📘")}</span><span></span><span><b>${esc(m.nombre)}</b></span></button>`).join("");
        lista.querySelectorAll<HTMLButtonElement>("button").forEach(
          (b) =>
            (b.onclick = async () => {
              lista.querySelectorAll<HTMLButtonElement>("button").forEach((x) => (x.disabled = true));
              b.classList.add("sel");
              n.textContent = "✍️ Cinnabot está escribiendo el apunte…";
              try {
                const msg = await guardar(b.dataset.id!);
                ok = true;
                n.textContent = "";
                lista.innerHTML = `<p class="og-nota" style="font-size:15px">${esc(msg)}</p>`;
              } catch (e: any) {
                n.textContent = `⚠️ ${e?.message || "No se pudo guardar"}`;
                lista.querySelectorAll<HTMLButtonElement>("button").forEach((x) => (x.disabled = false));
                b.classList.remove("sel");
              }
            }),
        );
      });
  });
}
