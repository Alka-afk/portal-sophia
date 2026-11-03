import { mergeConfig } from "vite";
import path from "path";
import base from "./vite.config";

// Compilación SOLO para pruebas visuales: Firestore simulado con datos de ejemplo
export default mergeConfig((base as any)({ mode: "mock", command: "build" }), {
  resolve: { alias: { "firebase/firestore": path.resolve(__dirname, "test/mocks/firestoreShim.ts") } },
  build: { outDir: "dist-mock", emptyOutDir: true },
});
