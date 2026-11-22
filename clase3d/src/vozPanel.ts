/**
 * Elegir la voz de Cinnabot: todas las voces (Edge en el programa de escritorio; Deepgram y Gemini del portal; la del navegador),
 * agrupadas por motor. Al tocar una, queda elegida y Cinnabot dice una frase de prueba con ella.
 */
import { ajustes, guardarAjustes, VOCES_DG, VOCES_EDGE, VOCES_GEMINI, type Motor } from "./ajustes";

const esc = (t: string) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const FRASE = "¡Hola, Sophia! Así sueno con esta voz. ¿Te gusta?";

export function montarPanelVoz(cont: HTMLElement, probar: (frase: string) => void) {
  const escritorio = !!(window as any).escritorio;
  const motores: { id: Motor; nombre: string; nota: string }[] = [
    ...(escritorio ? [{ id: "edge" as Motor, nombre: "Edge", nota: "Gratis y natural (solo en el programa)" }] : []),
    { id: "deepgram", nombre: "Deepgram", nota: "La más natural (usa créditos del portal)" },
    { id: "gemini", nombre: "Gemini", nota: "Natural y gratis (se acaba en el día)" },
    { id: "sistema", nombre: "Navegador", nota: "Gratis y sin límite, más robótica" },
  ];
  let viendo: Motor = ajustes.motor;
  const vocesDe = (m: Motor) => (m === "edge" ? VOCES_EDGE : m === "deepgram" ? VOCES_DG : m === "gemini" ? VOCES_GEMINI : [{ id: "sistema", nombre: "Voz del navegador", desc: "la que trae tu computador" }]);
  const elegida = (m: Motor) => (m === "edge" ? ajustes.vozEdge : m === "deepgram" ? ajustes.vozDg : m === "gemini" ? ajustes.vozGemini : "sistema");
  const pintar = () => {
    const nota = motores.find((m) => m.id === viendo)?.nota || "";
    cont.innerHTML = `<div class="vp">
      <div class="vp-motores" role="tablist">${motores.map((m) => `<button role="tab" data-m="${m.id}" aria-selected="${m.id === viendo}" class="${m.id === ajustes.motor ? "en-uso" : ""}">${esc(m.nombre)}</button>`).join("")}</div>
      <p class="vp-nota">${esc(nota)}</p>
      <div class="vp-lista">${vocesDe(viendo)
        .map((v) => {
          const activa = ajustes.motor === viendo && elegida(viendo) === v.id;
          return `<button class="vp-voz${activa ? " activa" : ""}" data-v="${esc(v.id)}"><b>${esc(v.nombre)}</b><small>${esc(v.desc)}</small><span>${activa ? "✓" : "▶"}</span></button>`;
        })
        .join("")}</div>
    </div>`;
    cont.querySelectorAll<HTMLButtonElement>("[data-m]").forEach((b) => (b.onclick = () => ((viendo = b.dataset.m as Motor), pintar())));
    cont.querySelectorAll<HTMLButtonElement>("[data-v]").forEach(
      (b) =>
        (b.onclick = () => {
          const v = b.dataset.v!;
          const p: any = { motor: viendo };
          if (viendo === "edge") p.vozEdge = v;
          if (viendo === "deepgram") p.vozDg = v;
          if (viendo === "gemini") p.vozGemini = v;
          guardarAjustes(p);
          pintar();
          probar(FRASE);
        }),
    );
  };
  pintar();
  return { pintar };
}
