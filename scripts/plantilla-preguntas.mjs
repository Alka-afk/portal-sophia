/**
 * Crea public/preguntas/jugar.html a partir de la plantilla del Banco de Fisiopatología
 * (apps/banco-de-fisiopatologia-75-pregu/index.html): mismo diseño y mismas funciones, pero las preguntas
 * llegan del portal (postMessage) y cada respuesta se le avisa al portal para guardarla en la nube.
 *
 *   node scripts/plantilla-preguntas.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";

const SRC = "apps/banco-de-fisiopatologia-75-pregu/index.html";
const OUT = "public/preguntas/jugar.html";
let s = readFileSync(SRC, "utf8");
const rep = (a, b) => {
  if (!s.includes(a)) throw new Error("No encontré en la plantilla: " + a.slice(0, 80));
  s = s.replace(a, b);
};
const repRe = (re, b) => {
  if (!re.test(s)) throw new Error("No encontré en la plantilla: " + re);
  s = s.replace(re, b);
};

// cabecera
repRe(/<title>[^<]*<\/title>/, "<title>Banco de preguntas</title>");
repRe(/<meta name="description"[^>]*>/, '<meta name="description" content="Banco de preguntas de Sophia, con pistas y explicación al responder.">');
rep('<div class="logo" aria-hidden="true">🩺</div>', '<div class="logo" aria-hidden="true" id="hIcon">❓</div>');
repRe(/<h1>Banco de <b>Fisiopatología<\/b><\/h1>/, '<h1 id="hTitle">Banco de preguntas</h1>');
repRe(/<small>[^<]*<\/small>/, '<small id="hSub">pistas y explicación en cada una ☁️</small>');
repRe(/<h2><span>[^<]*<\/span><\/h2>/, '<h2><span id="hHero">¿Le sabes?</span></h2>');
rep('<div class="stat glass"><b>7</b><span>temas</span></div>', '<div class="stat glass"><b id="sTemas">0</b><span>temas</span></div>');
repRe(/<b id="sTotal">\d+<\/b>/, '<b id="sTotal">0</b>');
s = s.replace(/<script src="\.\.\/_cinnabot\.js" defer><\/script>\s*/, "");

// las preguntas ya no van escritas en la página
repRe(/const PREGUNTAS = \[[\s\S]*?\n\];\n/, "var PREGUNTAS = [];\n");
rep('(function(){\n  "use strict";', 'function iniciar(B){\n  "use strict";\n  PREGUNTAS = B.preguntas || [];');
rep('  renderChips();countSel();refreshStart();\n})();', `  renderChips();countSel();refreshStart();
}

// ---- conexión con el portal ----
(function(){
  var iniciado=false;
  function avisar(o){try{parent.postMessage(o,"*")}catch(e){}}
  addEventListener("message",function(ev){
    if(ev.source!==parent)return;
    var d=ev.data||{};
    if(d.type==="preguntas:banco"&&!iniciado&&d.banco){iniciado=true;iniciar(d.banco)}
  });
  window.__avisarPortal=avisar;
  avisar({type:"preguntas:listo"});
})();`);

// datos que dependen del banco
repRe(/var KEY="[^"]*";/, 'var KEY="preguntas-"+(B.id||"banco")+"-v1";');
repRe(/var TEMAS=\[[^\]]*\];/, 'var TEMAS=[];PREGUNTAS.forEach(function(q){if(TEMAS.indexOf(q.t)<0)TEMAS.push(q.t)});');
repRe(/var EMO=\{[^}]*\};/, 'var EMO={};TEMAS.forEach(function(t){EMO[t]=(B.emojis&&B.emojis[t])||"📌"});\n  document.title=B.titulo||"Banco de preguntas";$("hTitle").textContent=B.titulo||"Banco de preguntas";$("hIcon").textContent=B.icono||"❓";$("hSub").textContent=PREGUNTAS.length+" preguntas · pistas y explicación en cada una ☁️";$("hHero").textContent=B.materia?"¿Le sabes a "+B.materia.toLowerCase()+"?":"¿Le sabes?";$("sTemas").textContent=TEMAS.length;');
rep('var FIGS={', 'var FIGS=B.figs||{};var FIGS_BASE={');
repRe(/var FLAGS=\{[^}]*\};/, 'var FLAGS={sin:"⚠️ Sin clave confirmada en el banco",revisar:"🔎 El banco la marcó para revisar",anulada:"🚫 Anulada en el examen",clase:"📒 Caso de clase · confírmala con tus apuntes",disc:"🤔 Clave del banco discutible · lee la explicación",ia:"🤖 Respuesta deducida por Cinnabot · revísala",gen:"🧩 Alternativas creadas por Cinnabot"};\n  for(var fk in FIGS_BASE)if(!FIGS[fk])FIGS[fk]=FIGS_BASE[fk];');
rep('  if(dark===undefined){', '  if(dark===undefined&&B.dark!==undefined)dark=!!B.dark;\n  if(dark===undefined){');
// imagen de la figura (página del documento)
rep(`    if(q.fig&&FIGS[q.fig])h+='<div class="fig">'+FIGS[q.fig]+"</div>";`, `    if(q.fig&&FIGS[q.fig])h+='<div class="fig">'+FIGS[q.fig]+"</div>";
    if(q.img)h+='<div class="fig"><img src="'+esc(q.img)+'" alt="Figura de la pregunta" loading="lazy" style="max-width:100%;border-radius:14px;display:block;margin:0 auto"></div>';`);
// cada respuesta se le avisa al portal (guarda en la nube cómo le va)
rep("    resp[n]=oi;store.ans[n]=oi;persistRun();", '    resp[n]=oi;store.ans[n]=oi;persistRun();\n    if(window.__avisarPortal)window.__avisarPortal({type:"preguntas:respuesta",banco:B.id,n:n,t:byN(n).t,ok:isOk(byN(n),oi),pista:!!hintOn[n]});');
rep("    store.run=null;save();", '    store.run=null;save();\n    if(window.__avisarPortal)window.__avisarPortal({type:"preguntas:fin",banco:B.id,ok:t.ok,total:tot});');
// el texto «queda guardado en este dispositivo»: ahora también en la nube
rep('"Tu avance queda guardado en este dispositivo · "', '"Tu avance queda guardado (y Cinnabot sabe cómo te va) · "');

writeFileSync(OUT, s.replace("<!DOCTYPE html>", `<!DOCTYPE html>\n<!-- GENERADO por scripts/plantilla-preguntas.mjs desde ${SRC}: no editar a mano -->`));
console.log("Listo:", OUT, Math.round(s.length / 1024) + " KB");
