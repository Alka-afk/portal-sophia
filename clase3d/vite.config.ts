import { defineConfig } from "vite";
// base "./": el programa se sirve desde app://local (Electron)
export default defineConfig({
  base: "./",
  server: { port: 5310, fs: { allow: [".."] }, proxy: { "/api": { target: process.env.PORTAL || "https://sophii.netlify.app", changeOrigin: true } } },
  build: { outDir: "dist", target: "es2022", chunkSizeWarningLimit: 1500 },
});
