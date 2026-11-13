// Leer documentos en voz alta, página por página.
import { frases, juntarLineas, paraVoz, partirTexto } from "./frases.mjs";

export function crearLector({ decir, sintetizar, reproducir, portal, enviarChat, log }) {
  const LECTURA_LITERAL = /^(literal|tal cual)$/i.test(process.env.LECTURA || "");
  // Página por página: mientras lee una, la IA prepara la siguiente (quita encabezados, nombre de la
  // universidad, números de página; une las líneas cortadas y dice las abreviaturas como se pronuncian).
  // Y mientras suena una frase, la voz ya está armando la siguiente: no quedan silencios entre frases.

  function prepararPagina(L, p) {
    if (p >= L.partes.length) return Promise.resolve([]);
    if (!L.cache[p])
      L.cache[p] = (async () => {
        const crudo = L.partes[p] || "";
        let texto = crudo;
        if (!L.literal && crudo.trim().length > 40)
          try {
            const r = await portal({ modo: "preparar-lectura", texto: crudo, titulo: L.titulo, pagina: p + 1, total: L.partes.length });
            if (typeof r.texto === "string") texto = r.texto;
          } catch (e) {
            log("⚠️  no pude preparar la página", p + 1, "→ la leo tal cual:", e.message);
          }
        L.listas[p] = true;
        L.preparado[p] = texto;
        return frases(juntarLineas(paraVoz(texto)), 300);
      })();
    return L.cache[p];
  }

  async function leerDesde(s, anunciar = false) {
    const L = s.lector;
    if (!L) return;
    const turno = ++s.turno;
    s.hablando = true;
    L.terminado = false;
    const primera = prepararPagina(L, L.p); // la IA trabaja mientras dice «Te leo…»
    prepararPagina(L, L.p + 1); // y la siguiente de una vez
    if (anunciar) await decir(s, `Te leo ${L.titulo}.${L.aviso ? " " + L.aviso : ""}`, { turno });
    void primera;
    let adelantada = null; // { p, pcm } primera frase de la página siguiente, ya sintetizada
    while (L.p < L.partes.length && s.turno === turno) {
      const lista = await prepararPagina(L, L.p);
      if (s.turno !== turno) return;
      prepararPagina(L, L.p + 1); // la siguiente, en paralelo
      const sint = (i) => (i < lista.length ? sintetizar(lista[i], s.velocidad).catch((e) => (log("⚠️ voz:", e.message), null)) : null);
      let sig = adelantada?.p === L.p && L.i === 0 ? adelantada.pcm : sint(L.i);
      adelantada = null;
      while (L.i < lista.length) {
        const pcm = await sig;
        if (s.turno !== turno) return;
        if (L.i + 1 < lista.length) sig = sint(L.i + 1);
        else if (L.p + 1 < L.partes.length) {
          // última frase de la página: deja lista la primera frase de la siguiente (apenas la IA la entregue)
          const pn = L.p + 1;
          adelantada = { p: pn, pcm: prepararPagina(L, pn).then((l) => (l.length ? sintetizar(l[0], s.velocidad).catch(() => null) : null)) };
        }
        L.dichaAhora = L.i;
        await reproducir(s, pcm, turno);
        L.dichas = [...L.dichas.filter((x) => x !== lista[L.i]), lista[L.i]].slice(-4); // para «explica eso», «repite esa parte»
        L.cuando = Date.now();
        if (s.turno !== turno) return; // la interrumpieron: L.i queda en la frase que iba diciendo
        L.i++;
      }
      L.p++;
      L.i = 0;
    }
    if (s.turno === turno) {
      L.terminado = true;
      await decir(s, "Eso es todo.", { turno });
    }
  }

  /** partes = una por página (PDF). Si viene un texto largo sin páginas, se corta en trozos de ~3000 letras. */
  function empezarLectura(s, titulo, texto, aviso, partes, literal = LECTURA_LITERAL) {
    partes = (partes?.length ? partes : partirTexto(texto || "")).map((t) => t || "");
    if (!partes.some((t) => t.trim())) return decir(s, "No encontré texto para leer ahí.");
    s.lector = { titulo, partes, literal, aviso, cache: [], listas: [], preparado: [], dichas: [], cuando: Date.now(), p: 0, i: 0, texto: texto || partes.join("\n\n") };
    const n = partes.length;
    enviarChat(s, `📖 Leyendo **${titulo}**${n > 1 ? ` (${n} páginas)` : ""}${literal ? " tal cual" : ""}. Di «para», «sigue», «repite», «salta», «vuelve», «siguiente página» o «página 3».`);
    return leerDesde(s, true);
  }

  /** Lo que se le manda a la IA cuando preguntan algo de lo que se está leyendo. */
  function contextoLectura(L, max = 28000) {
    const n = L.partes.length;
    const pag = (p) => `${n > 1 ? `Página ${p + 1}.\n` : ""}${L.preparado[p] ?? L.partes[p] ?? ""}`;
    // páginas alrededor de donde va (si el documento es muy largo)
    let ini = Math.max(0, L.p - 2), fin = ini, largo = 0;
    while (fin < n && largo + pag(fin).length < max) largo += pag(fin++).length + 2;
    while (ini > 0 && largo + pag(ini - 1).length < max) largo += pag(--ini).length + 2;
    const enPag = Math.min(L.p, n - 1) + 1;
    return {
      nombre: L.titulo,
      texto: Array.from({ length: fin - ini }, (_, k) => pag(ini + k)).join("\n\n"),
      posicion: `${L.terminado ? "Ya terminaste de leer el documento en voz alta." : `Estás leyendo en voz alta la página ${enPag} de ${n} y te pausaron para preguntarte.`}${L.dichas.length ? ` Lo último que leíste fue: «${L.dichas.join(" ").slice(-1200)}»` : ""}`,
    };
  }

  return { leerDesde, empezarLectura, prepararPagina, contextoLectura, LECTURA_LITERAL };
}
