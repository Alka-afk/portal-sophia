/**
 * Respaldo automático de la nube del Portal Sophia, cada 3 días (Netlify lo ejecuta solo, en la versión publicada).
 * Si alguien hizo un respaldo hace poco (menos de 2,5 días), no repite.
 * Los respaldos se ven y se restauran en el panel de admin → pestaña "Respaldos".
 */
import { autoBackup } from "../../src/shared/backup";

export default async () => {
  try {
    const r = await autoBackup(60);
    console.log(r.skipped ? `Respaldo omitido: el último es de ${r.last}` : `Respaldo creado: ${r.meta?.id} (${r.meta?.docs} documentos)`);
    return new Response(JSON.stringify(r), { headers: { "content-type": "application/json" } });
  } catch (e: any) {
    console.error("No se pudo crear el respaldo automático:", e?.message || e);
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500 });
  }
};

// 09:00 UTC (≈ 6:00 en Chile) los días 1, 4, 7, 10… de cada mes
export const config = { schedule: "0 9 */3 * *" };
