/**
 * Recuperar desde el respaldo externo (Cloudflare R2). Se corre en el PC, con las mismas variables del respaldo:
 *
 *   npx tsx scripts/respaldo/restaurar.ts listar
 *   npx tsx scripts/respaldo/restaurar.ts firestore ultimo                 → muestra qué grupos trae
 *   npx tsx scripts/respaldo/restaurar.ts firestore 2026-11-26 apuntes cuadernos --si
 *   npx tsx scripts/respaldo/restaurar.ts biblioteca                        → devuelve los archivos que faltan
 *   npx tsx scripts/respaldo/restaurar.ts biblioteca --indice 2026-11-20 --si
 *
 * Restaurar Firestore primero guarda un respaldo «antes de restaurar» en la nube (se puede deshacer desde el panel).
 */
import { describe, restoreBackup } from "../../src/shared/backup.ts";
import { leerFirestore, leerManifiesto, restaurarBiblioteca } from "./externo.ts";
import { falta, netlifyBiblioteca, r2Bucket } from "./conexiones.ts";

const [cmd, ...args] = process.argv.slice(2);
const si = args.includes("--si");
const libres = args.filter((a) => !a.startsWith("--"));
const opt = (n: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};
if (falta(["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"]).length) {
  console.error("Faltan R2_ACCESS_KEY_ID y R2_SECRET_ACCESS_KEY (y R2_ACCOUNT_ID). Ver docs/10 Técnico/Respaldos.md.");
  process.exit(1);
}
const r2 = r2Bucket();

if (cmd === "listar") {
  const fs = (await r2.list("firestore/")).filter((k) => k.endsWith(".json.gz")).sort().reverse();
  console.log(`Firestore (${fs.length}):\n` + fs.map((k) => "  " + k.replace("firestore/", "").replace(".json.gz", "")).join("\n"));
  const ix = (await r2.list("biblioteca/indices/")).sort().reverse();
  console.log(`Índices de la biblioteca (${ix.length}):\n` + ix.slice(0, 15).map((k) => "  " + k.replace("biblioteca/indices/", "").replace(".json", "")).join("\n"));
  const man = await leerManifiesto(r2);
  const v = Object.values(man);
  console.log(`Biblioteca: ${v.filter((x) => !x.borrado).length} objetos vivos y ${v.filter((x) => x.borrado).length} borrados en Netlify (con copia aquí).`);
} else if (cmd === "firestore") {
  const [archivo = "ultimo", ...grupos] = libres;
  const todos = (await r2.list("firestore/")).filter((k) => k.endsWith(".json.gz")).sort();
  const elegido = archivo === "ultimo" ? "ultimo" : todos.reverse().find((k) => k.includes(archivo)) || archivo;
  const snap = await leerFirestore(r2, elegido);
  const g = describe(snap);
  if (!grupos.length || !si) {
    console.log(`Respaldo del ${snap.createdAt}. Grupos que se pueden restaurar:`);
    for (const [id, x] of Object.entries(g)) console.log(`  ${id.padEnd(14)} ${x.icon} ${x.label}  ${JSON.stringify(x.counts)}`);
    console.log("\nPara restaurar: … firestore <fecha> <grupo> [otro grupo] --si");
    process.exit(0);
  }
  const malos = grupos.filter((x) => !g[x]);
  if (malos.length) throw new Error(`Grupos que no existen: ${malos.join(", ")}`);
  const r = await restoreBackup(snap, grupos, [], (m) => console.log(m));
  console.log(`Listo: ${r.restored} documentos restaurados, ${r.removed} sobrantes borrados. Respaldo de seguridad: ${r.safety.id}.`);
} else if (cmd === "biblioteca") {
  if (falta(["NETLIFY_SITE_ID", "NETLIFY_TOKEN"]).length) throw new Error("Faltan NETLIFY_SITE_ID y NETLIFY_TOKEN.");
  if (opt("indice") && !si) {
    console.log("Cambiar el índice reemplaza la lista de documentos de la biblioteca por la de esa fecha. Agrega --si para hacerlo.");
    process.exit(0);
  }
  const r = await restaurarBiblioteca(r2, await netlifyBiblioteca(), { indice: opt("indice"), todo: args.includes("--todo"), log: console.log });
  console.log(`Listo: ${r.devueltos} archivos devueltos a Netlify${r.indice ? `; índice usado: ${r.indice}` : ""}.`);
} else {
  console.log("Uso: listar | firestore [fecha|ultimo] [grupos…] [--si] | biblioteca [--todo] [--indice <fecha> --si]");
}
