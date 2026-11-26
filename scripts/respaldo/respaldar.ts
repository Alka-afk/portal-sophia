/**
 * npx tsx scripts/respaldo/respaldar.ts
 * Lo corre GitHub Actions todos los días (.github/workflows/respaldo-externo.yml). Se puede correr a mano con las mismas variables.
 */
import { appendFileSync } from "node:fs";
import { takeSnapshot } from "../../src/shared/backup.ts";
import { respaldarBiblioteca, respaldarFirestore, sello, textoResumen, type Resumen } from "./externo.ts";
import { avisarDiscord, falta, netlifyBiblioteca, r2Bucket } from "./conexiones.ts";

const R2 = ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"];
const NETLIFY = ["NETLIFY_SITE_ID", "NETLIFY_TOKEN"];
const sinCuenta = !process.env.R2_ACCOUNT_ID && !process.env.CF_ACCOUNT_ID;

if (falta(R2).length || sinCuenta) {
  const msg = `El respaldo externo todavía no está configurado: faltan ${[...falta(R2), ...(sinCuenta ? ["R2_ACCOUNT_ID"] : [])].join(", ")}. Ver docs/10 Técnico/Respaldos.md.`;
  console.log(`::warning::${msg}`);
  process.exit(0);
}

const resumen: Resumen = { fecha: sello(), alertas: [] };
const r2 = r2Bucket();
let fallo: string | null = null;

try {
  console.log("1/2 Firestore…");
  await respaldarFirestore(r2, () => takeSnapshot(), resumen);
} catch (e: any) {
  fallo = `Firestore: ${e?.message || e}`;
}
if (falta(NETLIFY).length) {
  resumen.alertas.push(`La biblioteca no se respaldó: faltan ${falta(NETLIFY).join(", ")}.`);
} else {
  try {
    console.log("2/2 Biblioteca…");
    await respaldarBiblioteca(r2, await netlifyBiblioteca(), resumen, { log: console.log });
  } catch (e: any) {
    fallo = [fallo, `Biblioteca: ${e?.message || e}`].filter(Boolean).join(" · ");
  }
}

const texto = textoResumen(resumen) + (fallo ? `\n❌ ${fallo}` : "");
console.log(texto);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, texto.replace(/\n/g, "\n\n") + "\n");
if (fallo || resumen.alertas.length) {
  await avisarDiscord(`${fallo ? "❌ Falló el respaldo externo del portal." : "⚠️ El respaldo externo terminó con avisos."}\n${texto}`, fallo ? "error" : "aviso");
  process.exit(1); // GitHub le manda un correo a Ale cuando el trabajo falla
}
