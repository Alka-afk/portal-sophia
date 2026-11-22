import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
// Cinnabot 3D dentro de la página: se publica en sophii.netlify.app/cinnabot3d/ (las /api/ son las del mismo portal)
const raiz = fileURLToPath(new URL(".", import.meta.url));
export default defineConfig({
  root: raiz,
  base: "/cinnabot3d/",
  publicDir: "public",
  build: { outDir: fileURLToPath(new URL("../dist/cinnabot3d", import.meta.url)), emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 1500 },
});
