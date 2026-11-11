/**
 * Crea public/visor/index.html a partir del Lector comparado (apps/lector/index.html).
 *
 * El visor es el mismo lector (subrayar, notas, original encima…) pero:
 *   - abre los PDF de la Biblioteca de documentos: /visor/?id=<id>&par=<id del original>&titulo=…
 *   - sin resumen, sin tablero y sin la conexión con Cinnabot: solo el documento y las anotaciones
 *   - las anotaciones son propias de cada documento (y se comparten entre Ale y Sophia)
 *   - carga los PDF por partes (la primera página aparece sin bajar todo el archivo)
 *
 * Uso: node scripts/visor-desde-lector.mjs   (volver a correrlo si cambia el lector)
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let s = fs.readFileSync(path.join(root, "apps/lector/index.html"), "utf8");

function swap(from, to, { all = false, optional = false } = {}) {
  const n = s.split(from).length - 1;
  if (!n && !optional) throw new Error("No encontré en el lector: " + String(from).slice(0, 80));
  s = all ? s.split(from).join(to) : s.replace(from, to);
}
function swapRe(re, to, optional = false) {
  if (!re.test(s) && !optional) throw new Error("No encontré en el lector: " + re);
  s = s.replace(re, to);
}

// 1) Qué documento abrir (antes que todo lo demás)
const params = `<script>
/* ═══════ Visor de la Biblioteca (Portal Sophia) ═══════ */
(function () {
  var q = new URLSearchParams(location.search);
  var clean = function (v) { return String(v || '').replace(/[^a-z0-9]/g, '').slice(0, 32); };
  var id = clean(q.get('id')), par = clean(q.get('par'));
  var titulo = (q.get('titulo') || 'Documento').slice(0, 120);
  var file = function (x) { return '/api/biblioteca/archivo/' + x + '/doc.pdf'; };
  window.VISOR_ID = id || 'sin-id';
  window.VISOR_HAS_ORIG = !!par;
  window.VISOR_TITLE = titulo;
  window.VISOR_DOCS = [{ title: titulo, translated: file(id), original: par ? file(par) : null }];
  document.title = titulo + ' · Biblioteca';
})();
</script>
`;
swap("<head>\n", "<head>\n" + params);

// 2) Nube y almacenamiento propios de cada documento
swap("var url = P + 'sophia-lector-' + name + '-v1';", "var url = P + 'sophia-visor-' + window.VISOR_ID + '-' + name + '-v1';");
swap("'lectorComparado.anotaciones.v1'", "('visorBiblioteca.' + window.VISOR_ID + '.anotaciones.v1')", { all: true });
swap("'lectorComparado.tablero.v1'", "('visorBiblioteca.' + window.VISOR_ID + '.tablero.v1')", { all: true });

// 3) Los documentos vienen de la Biblioteca
swapRe(/const DOCS = \[[^\n]*\];/, "const DOCS = window.VISOR_DOCS;");

// 4) Cargar por partes (rangos): la primera página aparece al tiro
swapRe(
  /function loadPdf\(url\) \{[\s\S]*?\n    return cache\[url\];\n  \}/,
  `function loadPdf(url) {
    if (!url) return Promise.resolve(null);
    if (!cache[url]) {
      progress[url] = 0;
      const task = pdfjsLib.getDocument({ url, rangeChunkSize: 262144 });
      task.onProgress = (p) => { if (p && p.total) { progress[url] = Math.min(1, p.loaded / p.total); setProgress(); } };
      cache[url] = task.promise.then((d) => { progress[url] = 1; setProgress(); return d; });
    }
    return cache[url];
  }`,
);

// 5) Sin original: nada de «original encima»
swap("if (n <= pdfs.og.numPages) {", "if (pdfs.og && n <= pdfs.og.numPages) {");
swap("  function setOverlay(v) {\n    overlay = v;", "  function setOverlay(v) {\n    if (v && !window.VISOR_HAS_ORIG) return;\n    overlay = v;");
swap("      setTimeout(() => toast((matchMedia", "      if (window.VISOR_HAS_ORIG) setTimeout(() => toast((matchMedia");

// 6) Sin resumen, sin tablero, sin conexión con Cinnabot
swapRe(/<template id="sum-\d+">[\s\S]*?<\/template>\s*/g, "");
swapRe(/<style id="cinna-sync-css">[\s\S]*?<\/style>\s*<button id="cinnaSync"[\s\S]*?<\/button>\s*<div id="cinnaPop"[^>]*><\/div>\s*<script>[\s\S]*?<\/script>\s*/, "");
swap('<script src="../_cinnabot.js" defer></script>', "", { all: true });

// 7) Encabezado: nombre del documento y botón para volver
swap(
  '<span class="brand-name">Lector comparado</span>',
  '<span class="brand-name" id="visorTitle">Documento</span>',
);
const extra = `
<style id="visor-css">
  #sumFab, #sumView, [data-open-board], #board, #boardFx { display: none !important; }
  body.solo #btnOverlay, body.solo #optool, body.solo #state { display: none !important; }
  body.solo #tabs { display: none !important; }
  #tabs:has(> button:only-child) { display: none; }
  .brand-name { max-width: 34vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: inline-block; vertical-align: middle; }
  #visorBack { display: none; align-items: center; gap: 6px; border: 0; border-radius: 999px; padding: 8px 14px 8px 10px; margin-right: 6px;
    background: linear-gradient(135deg, #4db6f2, #ff8fc3); color: #fff; font: 700 13px "Instrument Sans", system-ui, sans-serif; cursor: pointer; }
  body.en-portal #visorBack { display: inline-flex; }
  #visorFull { border: 0; background: rgba(255,255,255,.08); color: var(--ink); border-radius: 10px; width: 36px; height: 36px; display: grid; place-items: center; cursor: pointer; }
  #visorFull:hover { background: rgba(255,255,255,.16); }
</style>
<script>
(function () {
  if (!window.VISOR_HAS_ORIG) document.body.classList.add('solo');
  var t = document.getElementById('visorTitle'); if (t) t.textContent = window.VISOR_TITLE;
  var brand = document.querySelector('header .brand');
  var enPortal = window.parent !== window;
  if (enPortal) document.body.classList.add('en-portal');
  var back = document.createElement('button');
  back.id = 'visorBack'; back.type = 'button'; back.title = 'Volver a la biblioteca (Esc)';
  back.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>Biblioteca';
  back.addEventListener('click', function () { window.parent.postMessage({ type: 'visor:cerrar' }, '*'); });
  if (brand) brand.parentNode.insertBefore(back, brand);
  var full = document.createElement('button');
  full.id = 'visorFull'; full.type = 'button'; full.title = 'Pantalla completa'; full.setAttribute('aria-label', 'Pantalla completa');
  full.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  full.addEventListener('click', function () {
    full.blur();
    if (document.fullscreenElement) return document.exitFullscreen();
    var el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen().catch(function () { window.parent.postMessage({ type: 'visor:pantalla' }, '*'); });
    else window.parent.postMessage({ type: 'visor:pantalla' }, '*');
  });
  var ann = document.getElementById('annToggle');
  if (ann) ann.parentNode.insertBefore(full, ann);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && enPortal && !document.fullscreenElement && !document.querySelector('#selbar.on, .note-edit, textarea:focus, input:focus')) window.parent.postMessage({ type: 'visor:cerrar' }, '*');
  });
})();
</script>
`;
swap("</body>", extra + "</body>");

const out = path.join(root, "public/visor/index.html");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, s);
console.log(`Visor listo: ${path.relative(root, out)} (${(s.length / 1e6).toFixed(2)} MB)`);
