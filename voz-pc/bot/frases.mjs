// Entender lo que dicen (ya pasado a texto): ¿llamaron a Cinnabot? ¿es una orden (para, sigue…)?

export const norm = (t) =>
  String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Whisper escribe el nombre de muchas formas: «Cinnabot», «Sinabot», «cina bot», «cinnamon bot»…
const NOMBRE = String.raw`(?:c|s|z|x)i+n+[ae]?(?:mon)?\s?(?:b|v)o+t?h?s?|cinnamoroll|sinamon|cinnamon`;
const NOMBRE_RE = new RegExp(String.raw`(^|\s)(?:oye\s+|hola\s+|ey\s+|hey\s+)?${NOMBRE}(?=\s|$)`, "");

export function llamado(texto, extra = "") {
  const n = norm(texto);
  if (NOMBRE_RE.test(n)) return true;
  return !!extra && n.split(" ").includes(norm(extra));
}

/** Quita «oye Cinnabot,» del principio (o del final) para dejar solo la pregunta. */
export function sinNombre(texto) {
  const re = new RegExp(String.raw`^\s*(?:(?:oye|hola|ey|hey)[\s,]+)?(?:${NOMBRE})[\s,.:;!?]*`, "i");
  let t = String(texto || "").trim();
  const plano = Array.from(t.toLowerCase(), (c) => c.normalize("NFD")[0] || c).join("");
  const m = re.exec(plano);
  if (m) t = t.slice(m[0].length);
  else {
    const fin = new RegExp(String.raw`[\s,]+(?:${NOMBRE})[\s.!?]*$`, "i").exec(plano.slice(0, t.length));
    if (fin) t = t.slice(0, fin.index);
  }
  return t.replace(/^[\s,.;:!?]+/, "").trim();
}

const NUM = { uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };

/** Órdenes cortas que se atienden al tiro, sin preguntarle a la IA. */
export function orden(texto) {
  const n = norm(sinNombre(texto)).replace(/^(oye|ya|ok|okay|ya ok|porfa|por favor)\s+/, "").replace(/\s+(porfa|por favor|gracias)$/, "");
  if (n.split(" ").length > 7) return null;
  if (/^(para|parale|detente|deten|alto|stop|silencio|callate|calla|basta|espera|pausa|pausalo|shh+|ya basta|ya para)$/.test(n)) return "parar";
  if (/^(sigue|siguele|continua|continua leyendo|sigue leyendo|dale|reanuda|segui|sigamos)$/.test(n)) return "seguir";
  if (/^(repite|repitelo|repite eso|otra vez|de nuevo|que dijiste|como|perdon que dijiste|no te escuche)$/.test(n)) return "repetir";
  if (/\b(mas lento|mas despacio|lento|despacio)\b/.test(n)) return "lento";
  if (/\b(mas rapido|rapido|apurate|acelera)\b/.test(n)) return "rapido";
  if (/^(salta(te)?( eso| esta parte)?|siguiente( parte)?|adelanta|avanza|saltate eso)$/.test(n)) return "saltar";
  if (/^(vuelve|vuelve atras|atras|retrocede|anterior|la parte anterior)$/.test(n)) return "atras";
  if (/\b(desde el (principio|inicio|comienzo))\b/.test(n)) return "inicio";
  if (/^(siguiente pagina|pasa (a )?la (siguiente|otra) pagina|otra pagina|pagina siguiente|sigue con la (siguiente|otra) pagina)$/.test(n)) return "pagina+1";
  if (/^(pagina anterior|la pagina anterior|vuelve a la pagina anterior|vuelve una pagina)$/.test(n)) return "pagina-1";
  const pag = /^(?:(?:ve|anda|pasa|salta(?:te)?|lee(?:me)?)\s+(?:a\s+)?(?:la\s+)?)?pagina\s+(\d{1,3}|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)$/.exec(n);
  if (pag) return "pagina:" + (NUM[pag[1]] || pag[1]);
  if (/^(vete|chao|chau|adios|sal(te)? de la llamada|sal del canal|desconectate|nos vemos|eso es todo|ya te puedes ir)$/.test(n)) return "salir";
  return null;
}

/** «léelo», «léeme el archivo que te mandé», «lee el pdf de recién». */
export function leerAdjunto(texto) {
  const n = norm(sinNombre(texto));
  return /^(lee(lo|la|melo|mela|nos)?|leemelo|leemela)( en voz alta| tal cual| literal(mente)?| completo| entero| todo| palabra por palabra)?$/.test(n) || (/\b(lee|leeme|leelo|leer)\b/.test(n) && /\b(archivo|documento|pdf|imagen|foto|lo que (te )?(mande|envie|pase|subi)|de recien|que mande|ese|eso|esto)\b/.test(n) && !/\b(biblioteca|lector|apunte|cuaderno|app)\b/.test(n));
}

/** ¿Habla del archivo que mandaron al chat? */
export const hablaDelAdjunto = (texto) => /\b(archivo|documento|pdf|esto|eso|este|esta|imagen|foto|lo que (te )?(mande|envie|pase|subi)|resumelo|resume|resumen|de que trata|que dice)\b/.test(norm(texto));

/** Corta el texto en frases cortas para decirlas una por una (la primera suena al tiro). */
export function frases(texto, max = 260) {
  const out = [];
  for (const parrafo of String(texto || "").split(/\n+/)) {
    const p = parrafo.trim();
    if (!p) continue;
    const partes = p.match(/[^.!?¿¡;:]+[.!?;:]*|[¿¡][^?!]+[?!]?/g) || [p];
    let cur = "";
    for (const s0 of partes) {
      const s = s0.trim();
      if (!s) continue;
      if ((cur + " " + s).trim().length <= max) cur = (cur + " " + s).trim();
      else {
        if (cur) out.push(cur);
        if (s.length <= max) cur = s;
        else {
          // frase muy larga: corta por comas
          let c2 = "";
          for (const w of s.split(/(?<=,)\s+|\s+/)) {
            if ((c2 + " " + w).trim().length > max && c2) {
              out.push(c2);
              c2 = w;
            } else c2 = (c2 + " " + w).trim();
          }
          cur = c2;
        }
      }
    }
    if (cur) out.push(cur);
  }
  return out;
}

/** Para leer documentos: trozos de ~2-3 oraciones (sirven para «sigue», «salta», «vuelve»). */
export const trozosLectura = (texto) => frases(texto, 420);

/** Lo que no conviene decir en voz alta. */
export const paraVoz = (t) =>
  String(t || "")
    .replace(/^\s*\**IMAGEN\**\s*:.*$/gim, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\p{Extended_Pictographic}️?/gu, "")
    .replace(/[*_#`>|~]/g, "")
    .replace(/→/g, ", lleva a, ")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([,.])/g, "$1")
    .trim();

/** Saca del texto las frases ya terminadas. La primera se corta antes (en una coma) para empezar a hablar rápido. */
export function cortarListas(buf, primera) {
  const listas = [];
  for (;;) {
    const m = /[.!?…]+["»)]*(?=\s)|\n/.exec(buf);
    if (m && (m.index >= 12 || m[0] === "\n")) {
      const fin = m.index + m[0].length;
      const f = buf.slice(0, fin).trim();
      if (f) listas.push(f);
      buf = buf.slice(fin).replace(/^\s+/, "");
      continue;
    }
    if (primera && !listas.length && buf.length > 110) {
      const c = buf.lastIndexOf(",", 100);
      const cut = c > 40 ? c + 1 : buf.lastIndexOf(" ", 100);
      if (cut > 20) {
        listas.push(buf.slice(0, cut).trim());
        buf = buf.slice(cut).replace(/^\s+/, "");
        continue;
      }
    }
    return { listas, resto: buf };
  }
}


/** «léelo tal cual / literal / completo»: sin que la IA limpie la página. */
export const quiereLiteral = (t) => /\b(literal|literalmente|tal cual|tal como esta|palabra por palabra|todo todo)\b/.test(norm(t));

/**
 * Une las líneas cortadas de un PDF (formularios, columnas) para que la voz no pare en cada una:
 * «Nombre:\nJuan» → «Nombre: Juan»; «Antecedentes\nHTA» → «Antecedentes. HTA».
 */
export function juntarLineas(t) {
  let out = "";
  for (const l0 of String(t || "").split(/\n/)) {
    const l = l0.trim();
    if (!l) {
      if (out && !out.endsWith("\n\n")) out += "\n\n";
      continue;
    }
    if (!out || out.endsWith("\n\n")) {
      out += l;
      continue;
    }
    const prev = out.trimEnd();
    if (/[.!?;:]$/.test(prev) || /[,(\-–]$/.test(prev) || /^[a-zñáéíóúü(,]/.test(l)) out = prev + " " + l;
    else out = prev + ". " + l;
  }
  return out.trim();
}

/** Texto largo sin páginas → partes de ~3000 letras (cortando entre párrafos). */
export function partirTexto(t, max = 3000) {
  const out = [];
  let cur = "";
  for (const p of String(t || "").split(/\n{2,}/)) {
    if (cur && (cur + "\n\n" + p).length > max) out.push(cur), (cur = p);
    else cur = cur ? cur + "\n\n" + p : p;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

/** «adjunta este archivo al apunte de fisio de hoy» */
export function quiereAdjuntar(t) {
  const n = norm(sinNombre(t));
  return /\badjunt\w*/.test(n) || (/\b(archivo|documento|pdf|word)\b/.test(n) && /\bapuntes?\b/.test(n) && /\b(pega\w*|pon\w*|agrega\w*|mete\w*|guarda\w*|sube\w*|pasa\w*)\b/.test(n));
}
/** «guarda el archivo en la biblioteca (de fisio)» */
export function quiereGuardarArchivo(t) {
  const n = norm(sinNombre(t));
  if (quiereAdjuntar(t)) return false;
  return /\b(guarda\w*|sube\w*|agrega\w*|pon\w*|mete\w*|deja\w*)\b/.test(n) && (/\bbiblioteca\b/.test(n) || (/\b(archivo|documento|pdf|word)\b/.test(n) && !/\b(apuntes?|cuadernos?)\b/.test(n)));
}
