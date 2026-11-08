/*
 * Guía de Cinnabot dentro de cada app de estudio.
 * Cuando el portal (Clases con Cinnabot) le pide "ve a tal parte", busca esa sección, la muestra y la resalta.
 * Mensaje: { type: "cinnabot:ir", partes: ["Capítulo 1 · …", "Para qué sirve…"], doc?: "Documento 1" }
 * Responde: { type: "cinnabot:ir:ok", found: true|false }
 */
(function () {
  if (window.__cinnabotGuide) return;
  window.__cinnabotGuide = true;

  var norm = function (t) {
    return String(t || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/\(\d+\/\d+\)/g, "")
      .replace(/[^a-z0-9ñ]+/g, " ")
      .trim();
  };
  var sleep = function (ms) {
    return new Promise(function (r) {
      setTimeout(r, ms);
    });
  };
  var visible = function (el) {
    if (!el || !el.getClientRects().length) return false;
    var s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none";
  };

  function addStyle() {
    if (document.getElementById("cinnabot-guide-style")) return;
    var st = document.createElement("style");
    st.id = "cinnabot-guide-style";
    st.textContent =
      "@keyframes cinnabotGlow{0%{box-shadow:0 0 0 0 rgba(236,72,153,.0);background-color:rgba(253,224,71,.0)}25%{box-shadow:0 0 0 6px rgba(236,72,153,.35);background-color:rgba(253,224,71,.45)}100%{box-shadow:0 0 0 0 rgba(236,72,153,0);background-color:rgba(253,224,71,.0)}}" +
      ".cinnabot-aqui{animation:cinnabotGlow 2.6s ease 2;border-radius:6px;scroll-margin-top:80px}";
    document.head.appendChild(st);
  }

  /** Elementos que parecen títulos o bloques de texto. */
  function candidates(root) {
    return Array.prototype.slice.call(root.querySelectorAll("h1,h2,h3,h4,h5,summary,dt,strong,b,.title,.titulo,[class*=title],[class*=heading],li,p,button,a,[role=tab]"));
  }

  /** El elemento VISIBLE que mejor calza con el texto (los títulos primero). */
  function findVisible(text, root) {
    var want = norm(text);
    if (!want || want.length < 3) return null;
    var best = null,
      bestScore = 0;
    candidates(root || document).forEach(function (el) {
      if (!visible(el)) return;
      var t = norm(el.textContent);
      if (!t || t.length > want.length * 3 + 60) return;
      var score = 0;
      if (t === want) score = 100;
      else if (t.indexOf(want) >= 0) score = 80 - Math.min(30, (t.length - want.length) / 4);
      else if (want.indexOf(t) >= 0 && t.length > 12) score = 50 * (t.length / want.length);
      if (/^H[1-5]$/.test(el.tagName)) score += 15;
      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    });
    return bestScore >= 40 ? best : null;
  }

  function show(el) {
    addStyle();
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.classList.remove("cinnabot-aqui");
    void el.offsetWidth;
    el.classList.add("cinnabot-aqui");
    return true;
  }

  /** Apps con resúmenes en <template id="sum-N"> (como el lector): abrir el resumen en el documento correcto. */
  async function tryTemplates(partes) {
    var tpls = Array.prototype.slice.call(document.querySelectorAll("template[id^='sum-']"));
    if (!tpls.length) return false;
    for (var p = 0; p < partes.length; p++) {
      var want = norm(partes[p]);
      if (want.length < 4) continue;
      for (var k = 0; k < tpls.length; k++) {
        if (norm(tpls[k].innerHTML.replace(/<[^>]+>/g, " ")).indexOf(want) < 0) continue;
        var i = tpls[k].id.replace("sum-", "");
        var view = document.getElementById("sumView");
        if (view && !view.classList.contains("show")) {
          var fab = document.getElementById("sumFab");
          if (fab) fab.click();
          await sleep(250);
        }
        var tab = document.querySelector(".sum-tabs button[data-i='" + i + "']");
        if (tab) tab.click();
        await sleep(250);
        var body = document.getElementById("sumBody") || document;
        var el = findVisible(partes[p], body);
        if (el) return show(el);
      }
    }
    return false;
  }

  /** Pestañas o botones que nombran el capítulo / documento: se tocan para que aparezca el contenido. */
  async function tryTabs(partes) {
    for (var p = 0; p < partes.length; p++) {
      var bits = String(partes[p]).split(/[·→]/).map(function (x) { return x.trim(); }).filter(Boolean);
      for (var b = 0; b < bits.length; b++) {
        var want = norm(bits[b]);
        if (want.length < 4) continue;
        var clickables = Array.prototype.slice.call(document.querySelectorAll("button,a,[role=tab],summary,.tab,.chip,li[onclick],[data-tab],[data-i]"));
        for (var c = 0; c < clickables.length; c++) {
          var el = clickables[c];
          if (!visible(el)) continue;
          var t = norm(el.textContent);
          if (t && t.length < want.length + 40 && (t.indexOf(want) >= 0 || (want.indexOf(t) >= 0 && t.length > 8))) {
            if (el.tagName === "A" && el.getAttribute("href") && !/^#/.test(el.getAttribute("href"))) continue; // no salir de la app
            el.click();
            await sleep(350);
            for (var q = partes.length - 1; q >= 0; q--) {
              var found = findVisible(partes[q]);
              if (found) return show(found);
            }
          }
        }
      }
    }
    return false;
  }

  async function goTo(msg) {
    var partes = (msg.partes || []).filter(Boolean);
    if (!partes.length) return false;
    if (typeof window.cinnabotGoTo === "function") {
      try {
        if (await window.cinnabotGoTo(partes)) return true;
      } catch (e) {}
    }
    // si pidió un resumen, primero se busca en los resúmenes de la app
    if (msg.resumen && (await tryTemplates(partes))) return true;
    // 1) ya está a la vista
    for (var i = 0; i < partes.length; i++) {
      var el = findVisible(partes[i]);
      if (el) return show(el);
    }
    // 2) resúmenes guardados en plantillas
    if (await tryTemplates(partes)) return true;
    // 3) pestañas / capítulos que hay que abrir
    if (await tryTabs(partes)) return true;
    return false;
  }

  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || d.type !== "cinnabot:ir") return;
    goTo(d).then(function (found) {
      try {
        e.source && e.source.postMessage({ type: "cinnabot:ir:ok", found: !!found, id: d.id }, "*");
      } catch (x) {}
    });
  });
  // avisar que la guía está lista
  try {
    if (window.parent !== window) window.parent.postMessage({ type: "cinnabot:lista" }, "*");
  } catch (x) {}
})();
