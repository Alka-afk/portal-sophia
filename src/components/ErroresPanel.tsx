/**
 * Panel de admin → 🐞 Errores: lo que falló en la página, el servidor, Discord, la voz del PC, Cinnabot 3D y los respaldos.
 * Los errores iguales se juntan y cuentan cuántas veces pasaron. También avisan en Discord (#log-cinnabot).
 */
import React from "react";
import type { ErrorItem, Origen } from "../shared/errores";

const API_BASE = ((import.meta as any).env?.VITE_API_BASE || "").trim().replace(/\/+$/, "");
const ORIGEN: Record<Origen, { icono: string; label: string }> = {
  portal: { icono: "🌐", label: "Página" },
  servidor: { icono: "🖥️", label: "Servidor" },
  discord: { icono: "💬", label: "Discord" },
  "voz-pc": { icono: "📞", label: "Voz del PC" },
  cinnabot3d: { icono: "🧸", label: "Cinnabot 3D" },
  respaldo: { icono: "🛟", label: "Respaldo" },
  prueba: { icono: "🧪", label: "Prueba" },
};
const hace = (iso: string) => {
  const m = (Date.now() - Date.parse(iso)) / 60_000;
  if (m < 1) return "recién";
  if (m < 60) return `hace ${Math.round(m)} min`;
  if (m < 48 * 60) return `hace ${Math.round(m / 60)} h`;
  return `hace ${Math.round(m / 1440)} días`;
};
const fecha = (iso: string) => new Date(iso).toLocaleString("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function ErroresPanel({ pin }: { pin: string }) {
  const [lista, setLista] = React.useState<ErrorItem[] | null>(null);
  const [discord, setDiscord] = React.useState<string | null>(null);
  const [error, setError] = React.useState("");
  const [aviso, setAviso] = React.useState("");
  const [ver, setVer] = React.useState<"abiertos" | "resueltos" | "todos">("abiertos");
  const [origen, setOrigen] = React.useState<Origen | "">("");
  const [abierto, setAbierto] = React.useState<string | null>(null);
  const [ocupado, setOcupado] = React.useState(false);

  const llamar = React.useCallback(
    async (method: string, body?: unknown) => {
      const r = await fetch(`${API_BASE}/api/errores`, { method, headers: { "x-admin-pin": pin.trim(), "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
      if (r.status === 401) throw new Error("El servidor no aceptó el PIN. Si lo cambiaste, pon su huella en ADMIN_PIN_HASH en Netlify.");
      if (!r.ok && r.status !== 204) throw new Error(`El servidor respondió ${r.status}.`);
      return r.status === 204 ? null : r.json();
    },
    [pin],
  );
  const cargar = React.useCallback(async () => {
    setError("");
    try {
      const d = await llamar("GET");
      setLista(d.errores || []);
      setDiscord(d.discord);
    } catch (e: any) {
      setError(e?.message || "No pude cargar los errores.");
      setLista((l) => l || []);
    }
  }, [llamar]);
  React.useEffect(() => {
    cargar();
    const iv = setInterval(cargar, 60_000);
    return () => clearInterval(iv);
  }, [cargar]);

  const accion = async (fn: () => Promise<unknown>, msg?: string) => {
    setOcupado(true);
    try {
      await fn();
      if (msg) setAviso(msg);
      await cargar();
    } catch (e: any) {
      setError(e?.message || "No se pudo.");
    } finally {
      setOcupado(false);
    }
  };
  const probar = () =>
    accion(async () => {
      const r = await fetch(`${API_BASE}/api/errores`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-admin-pin": pin.trim() },
        body: JSON.stringify({ origen: "prueba", nivel: "aviso", mensaje: `Prueba del registro de errores (${new Date().toLocaleTimeString("es-CL")})`, donde: "panel de admin" }),
      });
      if (!r.ok) throw new Error(`No se pudo mandar la prueba (${r.status}).`);
      await new Promise((ok) => setTimeout(ok, 1500));
    }, discord ? "Mandé un error de prueba: debería aparecer aquí y en #log-cinnabot." : "Mandé un error de prueba. Para que llegue a Discord falta DISCORD_BOT_TOKEN en Netlify.");

  const items = (lista || []).filter((e) => (ver === "todos" || (ver === "abiertos" ? !e.resuelto : !!e.resuelto)) && (!origen || e.origen === origen));
  const abiertos = (lista || []).filter((e) => !e.resuelto);
  const origenes = [...new Set((lista || []).map((e) => e.origen))];
  const chip = (activo: boolean) => `rounded-full px-3 py-1 text-[11.5px] font-extrabold transition cursor-pointer border ${activo ? "bg-indigo-500 text-white border-indigo-500" : "bg-white/70 text-slate-600 border-slate-200 hover:bg-white dark:bg-white/5 dark:text-slate-300 dark:border-white/10"}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-black text-slate-800 dark:text-slate-100">🐞 Registro de errores</p>
          <p className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
            {lista ? `${abiertos.length} sin resolver · ${lista.length} en total` : "Cargando…"} · {discord ? "avisa en #log-cinnabot" : "sin aviso en Discord (falta DISCORD_BOT_TOKEN)"}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" disabled={ocupado} onClick={() => accion(cargar)} className={chip(false)}>↻ Actualizar</button>
          <button type="button" disabled={ocupado} onClick={probar} className={chip(false)}>🧪 Probar aviso</button>
          {(lista || []).some((e) => e.resuelto) && (
            <button type="button" disabled={ocupado} onClick={() => confirm("¿Borrar todos los errores resueltos?") && accion(() => llamar("DELETE", { resueltos: true }), "Borré los resueltos.")} className={chip(false)}>
              🧹 Borrar resueltos
            </button>
          )}
        </div>
      </div>

      {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">{error}</div>}
      {aviso && !error && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">{aviso}</div>}

      <div className="flex flex-wrap gap-1.5">
        {(["abiertos", "resueltos", "todos"] as const).map((v) => (
          <button key={v} type="button" onClick={() => setVer(v)} className={chip(ver === v)}>
            {v === "abiertos" ? `Sin resolver (${abiertos.length})` : v === "resueltos" ? "Resueltos" : "Todos"}
          </button>
        ))}
        {origenes.length > 1 && <span className="mx-1 self-center text-slate-300">|</span>}
        {origenes.length > 1 &&
          origenes.map((o) => (
            <button key={o} type="button" onClick={() => setOrigen(origen === o ? "" : o)} className={chip(origen === o)}>
              {ORIGEN[o]?.icono} {ORIGEN[o]?.label || o}
            </button>
          ))}
      </div>

      {lista && !items.length && (
        <div className="rounded-2xl border border-slate-200 bg-white/60 p-6 text-center text-sm font-bold text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
          {ver === "abiertos" ? "✨ No hay errores sin resolver." : "No hay errores aquí."}
        </div>
      )}

      <div className="space-y-2">
        {items.map((e) => {
          const o = ORIGEN[e.origen] || { icono: "❔", label: e.origen };
          const open = abierto === e.id;
          return (
            <div key={e.id} className={`rounded-2xl border p-3 transition ${e.resuelto ? "border-slate-200 bg-white/40 opacity-70 dark:border-white/10 dark:bg-white/5" : e.nivel === "aviso" ? "border-amber-200 bg-amber-50/70 dark:border-amber-500/30 dark:bg-amber-500/10" : "border-rose-200 bg-rose-50/70 dark:border-rose-500/30 dark:bg-rose-500/10"}`}>
              <button type="button" onClick={() => setAbierto(open ? null : e.id)} className="flex w-full cursor-pointer items-start gap-2 text-left">
                <span className="text-lg leading-none">{e.resuelto ? "✅" : e.nivel === "aviso" ? "⚠️" : "🐞"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-[13px] font-extrabold text-slate-800 dark:text-slate-100">{e.mensaje}</span>
                  <span className="mt-0.5 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {o.icono} {o.label}
                    {e.donde ? ` · ${e.donde}` : ""} · {hace(e.ultima)}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-black text-slate-700 dark:bg-black/30 dark:text-slate-200">×{e.veces}</span>
              </button>
              {open && (
                <div className="mt-2 space-y-2">
                  <div className="grid gap-x-4 gap-y-0.5 text-[11.5px] font-semibold text-slate-600 sm:grid-cols-2 dark:text-slate-300">
                    <span>Primera vez: {fecha(e.primera)}</span>
                    <span>Última vez: {fecha(e.ultima)}</span>
                    {e.dispositivo && <span>Dispositivo: {e.dispositivo}</span>}
                    {e.version && <span>Versión: {e.version}</span>}
                    {e.avisado && <span>Avisado en Discord: {fecha(e.avisado)}</span>}
                    {e.resuelto && <span>Resuelto: {fecha(e.resuelto)}</span>}
                  </div>
                  {e.detalle && <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-900/90 p-2.5 text-[11px] leading-snug text-slate-100">{e.detalle}</pre>}
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" disabled={ocupado} onClick={() => accion(() => llamar("PATCH", { id: e.id, resuelto: !e.resuelto }))} className={chip(false)}>
                      {e.resuelto ? "↩️ Reabrir" : "✅ Marcar resuelto"}
                    </button>
                    <button type="button" disabled={ocupado} onClick={() => accion(() => llamar("DELETE", { id: e.id }))} className={chip(false)}>
                      🗑️ Borrar
                    </button>
                    <button type="button" onClick={() => navigator.clipboard?.writeText(`${e.mensaje}\n${e.donde || ""}\n${e.detalle || ""}`)} className={chip(false)}>
                      📋 Copiar
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[11px] font-semibold text-slate-400">Un error que vuelve después de marcarlo resuelto se reabre solo y avisa de nuevo en Discord. Si sigue pasando, avisa como mucho cada 6 horas.</p>
    </div>
  );
}
