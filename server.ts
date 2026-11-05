import express from "express";
import path from "node:path";
import dotenv from "dotenv";
import { createApp } from "./server/app";
import { aiStatus } from "./src/shared/ai/ai";

// Acepta tanto .env.local (como dice el README) como .env
dotenv.config({ path: ".env.local" });
dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const app = createApp();

async function start() {
  // Apps de estudio (en producción las sirve Cloudflare Pages; aquí, la carpeta apps/ para probar en tu PC)
  app.use("/a", express.static(path.join(process.cwd(), "apps"), { extensions: ["html"] }));
  if (process.env.NODE_ENV !== "production") {
    // Vite solo se carga en desarrollo (no se incluye en el build del servidor)
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(process.cwd(), "dist");
    app.use(express.static(dist, { maxAge: "1h", index: false }));
    app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🌸 Portal Sophia en http://localhost:${PORT}`);
    const s = aiStatus();
    const active = s.providers.filter((p) => p.configured);
    if (!active.length) console.warn("⚠️  Sin IA: agrega GROQ_API_KEY y/o GEMINI_API_KEY en .env (ambas gratis).");
    else console.log("🤖 IA gratuita activa (orden de uso):", s.order.filter((o) => active.some((a) => a.provider === o)).join(" → "));
  });
}
start();
