/**
 * Cada noche (21:13 en Colombia): Cinnabot ordena lo que aprendió de Sophia en el día
 * (memoria consolidada) y, si está DISCORD_CANAL_RESUMEN, manda el resumen del día a ese canal.
 * El resumen no usa IA; la memoria usa un modelo chico, como mucho una vez al día.
 */
import { errorDelServidor } from "../../src/shared/errores";
import { tareaNocturna } from "../../src/shared/memoriaSophia";

export default async () => {
  try {
    const r = await tareaNocturna();
    console.log(`Cinnabot nocturno: memoria ${r.memoria ? "actualizada" : "sin cambios"}, resumen ${r.resumen ? "enviado" : "no enviado"}`);
    return new Response(JSON.stringify(r), { headers: { "content-type": "application/json" } });
  } catch (e: any) {
    await errorDelServidor("cinnabot-nocturno", e, undefined, "aviso", "servidor").catch(() => {});
    return new Response(JSON.stringify({ error: e?.message || String(e) }), { status: 500 });
  }
};

// 02:13 UTC = 21:13 en Colombia (UTC−5)
export const config = { schedule: "13 2 * * *" };
