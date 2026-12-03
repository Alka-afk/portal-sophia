import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
/**
 * «Cinnabot y el Reino Nublar»: el juego 3D se arma APARTE del portal mientras está en obra.
 * No es parte de `npm run build:web`, así que no se publica en sophii.netlify.app.
 *   npm run juego        → http://localhost:5180 (con recarga en vivo)
 *   npm run build:juego  → juego3d/dist/ (para probarlo como sitio estático)
 */
const raiz = fileURLToPath(new URL(".", import.meta.url));
const repo = fileURLToPath(new URL("..", import.meta.url));
export default defineConfig({
  root: raiz,
  base: "./",
  publicDir: "publico",
  server: { port: 5180, fs: { allow: [repo] } },
  build: { outDir: fileURLToPath(new URL("./dist", import.meta.url)), emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 },
});
