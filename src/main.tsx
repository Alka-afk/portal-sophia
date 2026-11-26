import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { applyTheme } from "./lib/theme";
import { App } from "./App";
import { iniciarReporteDeErrores } from "./lib/errores";
import { aplicarLiviano } from "./lib/rendimiento";

applyTheme();
aplicarLiviano();
iniciarReporteDeErrores();

// Reflejo "líquido" que sigue al cursor sobre tarjetas y botones de cristal (un único listener, sin re-renderizar React)
let glowFrame = 0;
let glowUltimo = 0;
document.addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType === "touch") return;
    // modo liviano (sin aceleración gráfica): 20 veces por segundo basta para que el reflejo siga al mouse
    if (document.documentElement.classList.contains("liviano")) {
      if (e.timeStamp - glowUltimo < 50) return;
      glowUltimo = e.timeStamp;
    }
    const el = (e.target as Element | null)?.closest?.(".liquid-glass-interactive, .materia-card, .glass-pill-btn") as HTMLElement | null;
    if (!el) return;
    cancelAnimationFrame(glowFrame);
    glowFrame = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
      if (document.documentElement.classList.contains("liviano")) {
        // el círculo del reflejo se recorta con la forma de la tarjeta (ver index.css, modo liviano)
        el.style.setProperty("--w", `${r.width}px`);
        el.style.setProperty("--h", `${r.height}px`);
        if (!el.style.getPropertyValue("--r")) el.style.setProperty("--r", getComputedStyle(el).borderTopLeftRadius || "24px");
      }
    });
  },
  { passive: true }
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
