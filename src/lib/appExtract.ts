/**
 * Convierte una página HTML de estudio en "pedacitos" de texto que Cinnabot puede buscar.
 *
 * 1. La página se abre a escondidas en un iframe aislado (sandbox sin acceso al portal), se deja
 *    correr su JavaScript 1,5 s para que dibuje su contenido (quiz, pestañas, tarjetas…) y se lee
 *    todo el texto, también el de pestañas ocultas y el que guarda dentro de su código.
 * 2. Ese texto se corta por títulos (h1–h4) en fragmentos de ~900 caracteres.
 */

export interface Block {
  h: number; // 0 = texto, 1–4 = título
  t: string;
}
export interface Fragmento {
  id: string;
  titulo: string;
  seccion: string;
  texto: string;
}
export interface Extraccion {
  title: string;
  blocks: Block[];
  modo: "completo" | "sin-js";
}

/**
 * Recorre el documento y devuelve títulos y bloques de texto.
 * OJO: se inyecta como texto dentro del iframe, así que no puede usar nada de fuera de la función.
 */
export function collectBlocks(doc: Document): { title: string; blocks: { h: number; t: string }[] } {
  const SKIP = /^(SCRIPT|STYLE|NOSCRIPT|SVG|TEMPLATE|IFRAME|CANVAS|VIDEO|AUDIO|OBJECT|HEAD|META|LINK)$/;
  const BLOCK =
    "div,p,li,ul,ol,section,article,main,header,footer,aside,nav,table,tr,td,th,dl,dt,dd,blockquote,pre,figure,figcaption,details,summary,form,fieldset,label,h1,h2,h3,h4,h5,h6,button";
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  // texto de un elemento separando sus partes con espacios ("1" + "¡Hola!" → "1 ¡Hola!")
  const textOf = (n: Node): string => {
    if (n.nodeType === 3) return n.textContent || "";
    if (n.nodeType !== 1 || SKIP.test((n as Element).tagName.toUpperCase())) return "";
    let t = "";
    for (const c of Array.from(n.childNodes)) t += c.nodeType === 1 ? " " + textOf(c) + " " : textOf(c);
    return t;
  };
  const out: { h: number; t: string }[] = [];
  const seen = new Set<string>();
  const push = (h: number, t: string) => {
    t = norm(t);
    if (!t || (h === 0 && t.length < 2)) return;
    const k = h + "|" + t;
    if (h === 0 && seen.has(k)) return;
    seen.add(k);
    out.push({ h, t: t.slice(0, 4000) });
  };
  const walk = (el: Element) => {
    if (SKIP.test(el.tagName.toUpperCase())) return;
    const tag = el.tagName.toUpperCase();
    const hm = /^H([1-6])$/.exec(tag);
    if (hm) return push(Math.min(4, +hm[1]), textOf(el));
    if (!el.querySelector(BLOCK)) return push(0, textOf(el));
    // Texto suelto mezclado con bloques (ej. <div>Texto <p>…</p></div>)
    let loose = "";
    for (const n of Array.from(el.childNodes)) {
      if (n.nodeType === 3) loose += n.textContent;
      else if (n.nodeType === 1) {
        const c = n as Element;
        if (SKIP.test(c.tagName.toUpperCase())) continue;
        if (c.matches(BLOCK) || c.querySelector(BLOCK)) {
          if (loose.trim()) push(0, loose);
          loose = "";
          walk(c);
        } else loose += " " + textOf(c) + " ";
      }
    }
    if (loose.trim()) push(0, loose);
  };
  if (doc.body) walk(doc.body);

  // Texto guardado dentro del código de la página (bancos de preguntas, datos de tarjetas, etc.)
  const domText = norm(out.map((b) => b.t).join(" "));
  const extra: string[] = [];
  const ES = /[áéíóúñ¿¡]|\b(de|la|el|los|las|que|en|por|con|una?|del|se|es|para)\b/i;
  const quoted = /"((?:\\.|[^"\\\n])*)"|'((?:\\.|[^'\\\n])*)'/g;
  const consider = (raw: string) => {
    if (raw.length < 30) return;
    let v = raw
      .replace(/\$\{[^{}`]*\}/g, " ")
      .replace(/\$\{\s*[\w.]+\(\s*$|^\s*\)?\s*\}/g, " ")
      .replace(/\\n/g, " ")
      .replace(/\\u([0-9a-f]{4})/gi, (_x, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\\(["'`\\])/g, "$1")
      .replace(/<\/(p|li|h\d|div|tr|br)>|<br\s*\/?>/gi, " \n ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&");
    v = norm(v);
    if (v.length < 30 || !/\s/.test(v) || !ES.test(v)) return;
    if (/^(https?:|data:)|=>|function\s*\(|\b(const|let|var|return|if|else)\s*[\s({]|\b[A-Z][A-Za-z]+\.[a-z]\w*\(|\.\w+\(\)|\w\[\w*\]/.test(v)) return;
    if ((v.match(/[{};=<>]/g) || []).length > v.length / 40) return;
    if (!domText.includes(v.slice(0, 60))) extra.push(v);
  };
  for (const s of Array.from(doc.querySelectorAll("script:not([src]):not([data-sophia])"))) {
    const code = s.textContent || "";
    if (code.length > 400000) continue; // librerías copiadas dentro de la página (three.js, etc.)
    // Plantillas `…` (pueden ir unas dentro de otras): se revisa cada tramo entre comillas invertidas
    for (const seg of code.split("`")) {
      consider(seg);
      let m: RegExpExecArray | null;
      quoted.lastIndex = 0;
      while ((m = quoted.exec(seg))) consider(m[1] ?? m[2] ?? "");
    }
  }
  if (extra.length) {
    out.push({ h: 2, t: "Contenido interno de la página" });
    for (const v of Array.from(new Set(extra)).slice(0, 3000)) out.push({ h: 0, t: v.slice(0, 4000) });
  }
  return { title: norm(doc.title || ""), blocks: out };
}

/**
 * Las páginas se abren aisladas (sin acceso al portal), y ahí el navegador no deja usar localStorage.
 * Muchas páginas de estudio lo usan para guardar el progreso, así que se les da uno de mentira en memoria.
 */
const STORAGE_SHIM = `<script data-sophia>(function(){function M(){var d={};return{getItem:function(k){return k in d?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}}["localStorage","sessionStorage"].forEach(function(n){try{window[n].getItem("x")}catch(e){try{Object.defineProperty(window,n,{configurable:true,value:M()})}catch(_){}}})})();<\/script>`;
export function withStorageShim(html: string): string {
  const m = /<head[^>]*>/i.exec(html);
  if (m) return html.slice(0, m.index + m[0].length) + STORAGE_SHIM + html.slice(m.index + m[0].length);
  return STORAGE_SHIM + html;
}

/** Asegura que la página declare UTF-8 (si no, las tildes se ven como «Ã¡»). */
export function ensureCharset(html: string): string {
  if (/<meta[^>]+charset/i.test(html)) return html;
  const m = /<head[^>]*>/i.exec(html);
  return m ? html.slice(0, m.index + m[0].length) + '<meta charset="utf-8">' + html.slice(m.index + m[0].length) : '<meta charset="utf-8">' + html;
}

/** Agrega la guía de Cinnabot (para que en las clases pueda abrir la app en la sección pedida). */
export function withCinnabotGuide(html: string): string {
  if (html.includes("_cinnabot.js")) return html;
  const tag = '<script src="../_cinnabot.js" defer></script>';
  const i = html.toLowerCase().lastIndexOf("</body>");
  return i >= 0 ? html.slice(0, i) + tag + "\n" + html.slice(i) : html + "\n" + tag + "\n";
}

/** Lee el texto de la página: primero con su JavaScript funcionando; si falla, solo el HTML. */
export function extractFromHtml(html: string, waitMs = 1500, timeoutMs = 12000): Promise<Extraccion> {
  const fallback = (): Extraccion => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return { ...collectBlocks(doc), modo: "sin-js" };
  };
  if (typeof document === "undefined") return Promise.resolve(fallback());
  return new Promise((resolve) => {
    const nonce = Math.random().toString(36).slice(2);
    const script = `<script data-sophia>(function(){var send=function(){try{var r=(${collectBlocks.toString()})(document);parent.postMessage({__sophiaExtract:"${nonce}",title:r.title,blocks:r.blocks},"*")}catch(e){parent.postMessage({__sophiaExtract:"${nonce}",error:String(e)},"*")}};var go=function(){setTimeout(send,${waitMs})};if(document.readyState==="complete")go();else addEventListener("load",go)})();<\/script>`;
    const srcdoc = withStorageShim(/<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => script + "</body>") : html + script);
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts"); // sin allow-same-origin: la página no puede tocar el portal
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;left:-10000px;top:0;width:1280px;height:900px;opacity:0;pointer-events:none;border:0";
    let done = false;
    const finish = (r: Extraccion) => {
      if (done) return;
      done = true;
      window.removeEventListener("message", onMsg);
      clearTimeout(timer);
      frame.remove();
      resolve(r);
    };
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frame.contentWindow || e.data?.__sophiaExtract !== nonce) return;
      if (e.data.error || !Array.isArray(e.data.blocks)) return finish(fallback());
      const r: Extraccion = { title: String(e.data.title || ""), blocks: e.data.blocks, modo: "completo" };
      // Si con JS salió menos texto que sin JS, se usa el que tenga más
      const fb = fallback();
      const len = (x: Extraccion) => x.blocks.reduce((n, b) => n + b.t.length, 0);
      finish(len(fb) > len(r) * 1.3 ? fb : r);
    };
    const timer = setTimeout(() => finish(fallback()), timeoutMs);
    window.addEventListener("message", onMsg);
    frame.srcdoc = srcdoc;
    document.body.appendChild(frame);
  });
}

/** Corta los bloques en fragmentos por título. */
export function chunkBlocks(blocks: Block[], id: string, pageTitle: string, max = 900): Fragmento[] {
  const frags: Fragmento[] = [];
  const stack: string[] = []; // títulos h1..h4
  let texto = "";
  const counts = new Map<string, number>();
  const seenTexts = new Set<string>();
  const section = () => stack.slice(0, 2).filter(Boolean).join(" · ") || pageTitle;
  // "Síndrome nefrótico › Lo confirma": el título lleva también el nivel de arriba para no quedar ambiguo
  const title = () => stack.slice(1).filter(Boolean).slice(-2).join(" › ") || stack[0] || pageTitle;
  const flush = () => {
    const t = texto.trim();
    texto = "";
    if (t.length < 15 || seenTexts.has(t)) return;
    seenTexts.add(t);
    const base = title();
    const key = section() + "|" + base;
    const n = (counts.get(key) || 0) + 1;
    counts.set(key, n);
    frags.push({ id: `${id}-${frags.length}`, titulo: n > 1 ? `${base} (parte ${n})` : base, seccion: section(), texto: t });
  };
  for (const b of blocks) {
    if (b.h > 0) {
      flush();
      stack.length = Math.max(0, b.h - 1);
      while (stack.length < b.h - 1) stack.push("");
      stack[b.h - 1] = b.t.slice(0, 140);
      continue;
    }
    if (texto && texto.length + b.t.length + 1 > max) flush();
    if (b.t.length > max) {
      // bloque gigante: se corta por oraciones
      const parts = b.t.match(new RegExp(`[\\s\\S]{1,${max}}(?=\\s|$)`, "g")) || [b.t];
      for (const p of parts) {
        texto = p;
        flush();
      }
      continue;
    }
    texto += (texto ? "\n" : "") + b.t;
  }
  flush();
  return frags.slice(0, 600);
}

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32)
    .replace(/-+$/, "");
}
