import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { applyTheme } from "./lib/theme";
import { App } from "./App";
import { iniciarReporteDeErrores } from "./lib/errores";

applyTheme();
iniciarReporteDeErrores();

// Reflejo "líquido" que sigue al cursor sobre tarjetas y botones de cristal (un único listener, sin re-renderizar React)
let glowFrame = 0;
document.addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType === "touch") return;
    const el = (e.target as Element | null)?.closest?.(".liquid-glass-interactive, .materia-card, .glass-pill-btn") as HTMLElement | null;
    if (!el) return;
    cancelAnimationFrame(glowFrame);
    glowFrame = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  },
  { passive: true }
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
