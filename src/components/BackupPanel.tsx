/**
 * Panel de admin → Respaldos: ver los respaldos de la nube, crear uno ahora y restaurar lo que se elija.
 * Antes de restaurar se guarda un respaldo de cómo está todo (así se puede deshacer).
 */
import React from "react";
import { useApp } from "../context/AppContext";
import { backupDetails, createBackup, describe, listBackups, loadBackup, restoreBackup, takeSnapshot, type BackupMeta, type DetailRow, type Snapshot } from "../shared/backup";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("es-CL", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const ago = (iso: string) => {
  const h = (Date.now() - Date.parse(iso)) / 3600_000;
  if (h < 1) return "hace un momento";
  if (h < 24) return `hace ${Math.round(h)} h`;
  return `hace ${Math.round(h / 24)} día${Math.round(h / 24) === 1 ? "" : "s"}`;
};
const kb = (n: number) => (n > 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);
const REASON: Record<string, string> = { automático: "🤖 automático", manual: "✋ manual", "antes de restaurar": "↩️ antes de restaurar" };

const STATUS: Record<string, { label: string; cls: string }> = {
  falta: { label: "ya no está · vuelve si restauras", cls: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200" },
  cambio: { label: "cambió", cls: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200" },
  nuevo: { label: "agregado después · se perdería", cls: "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200" },
};

/** Lista de lo que hay dentro de una parte del respaldo, comparado con hoy. */
function Detail({ snap, now, groupId }: { snap: Snapshot; now: Snapshot | null; groupId: string }) {
  const [q, setQ] = React.useState("");
  const [onlyDiff, setOnlyDiff] = React.useState(false);
  const sections = React.useMemo(() => backupDetails(snap, groupId, now), [snap, now, groupId]);
  const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const match = (r: DetailRow) => (!onlyDiff || (r.status && r.status !== "igual")) && (!q.trim() || norm(`${r.main} ${r.sub || ""} ${r.tag || ""}`).includes(norm(q.trim())));
  const diffs = sections.reduce((a, x) => a + x.rows.filter((r) => r.status && r.status !== "igual").length, 0);
  return (
    <div className="mt-2 space-y-2 rounded-xl bg-white/70 p-2.5 dark:bg-black/20">
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar (ej. Farmacología, Solemne 2…)" className="min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-semibold outline-none focus:border-indigo-300 dark:border-white/10 dark:bg-slate-800" />
        {now && (
          <label className="flex cursor-pointer items-center gap-1.5 text-[11.5px] font-bold text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={onlyDiff} onChange={() => setOnlyDiff(!onlyDiff)} className="accent-indigo-500" />
            Solo diferencias ({diffs})
          </label>
        )}
      </div>
      {sections.map((sec) => {
        const rows = sec.rows.filter(match);
        if (!rows.length) return null;
        return (
          <div key={sec.title}>
            <p className="px-1 pb-1 pt-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {sec.icon} {sec.title} ({rows.length})
            </p>
            <ul className="max-h-72 space-y-1 overflow-y-auto pr-1">
              {rows.map((r) => (
                <li key={sec.title + r.key} className={`flex items-start gap-2 rounded-lg px-2 py-1.5 ${r.status && r.status !== "igual" ? "bg-slate-50 dark:bg-white/5" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <p className={`text-[12.5px] font-bold leading-snug text-slate-800 dark:text-slate-100 ${r.status === "nuevo" ? "opacity-70" : ""}`}>{r.main}</p>
                    {(r.sub || (r.status && STATUS[r.status])) && (
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {r.sub && <span>{r.sub}</span>}
                        {r.status && STATUS[r.status] && <span className={`rounded-full px-1.5 py-px text-[10px] font-black ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>}
                        {r.status === "cambio" && r.now && <span className="text-sky-700 dark:text-sky-300">hoy: {r.now}</span>}
                      </p>
                    )}
                  </div>
                  {r.tag && <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[11.5px] font-black text-indigo-700 dark:bg-white/10 dark:text-indigo-200">{r.tag}</span>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {sections.every((sec) => !sec.rows.some(match)) && <p className="p-2 text-center text-[12px] font-semibold opacity-60">Nada que mostrar con ese filtro.</p>}
    </div>
  );
}

export default function BackupPanel() {
  const { spaceCode } = useApp() as any;
  const extra = spaceCode ? [String(spaceCode)] : [];
  const [items, setItems] = React.useState<BackupMeta[] | null>(null);
  const [err, setErr] = React.useState("");
  const [busy, setBusy] = React.useState("");
  const [open, setOpen] = React.useState<{ meta: BackupMeta; snap: Snapshot; now: Snapshot | null } | null>(null);
  const [pick, setPick] = React.useState<Set<string>>(new Set());
  const [confirm, setConfirm] = React.useState(false);
  const [done, setDone] = React.useState("");
  const [shown, setShown] = React.useState<Set<string>>(new Set());

  const refresh = React.useCallback(() => {
    setErr("");
    listBackups()
      .then(setItems)
      .catch((e) => (setItems([]), setErr(e?.message || "No pude leer los respaldos")));
  }, []);
  React.useEffect(refresh, [refresh]);

  const backupNow = async () => {
    setBusy("Respaldando todo lo de la nube…");
    setErr("");
    try {
      const m = await createBackup("manual", extra);
      setDone(`✅ Respaldo creado: ${m.docs} documentos (${kb(m.bytes)}).`);
      refresh();
    } catch (e: any) {
      setErr(e?.message || "No se pudo respaldar");
    } finally {
      setBusy("");
    }
  };

  const openBackup = async (meta: BackupMeta) => {
    setBusy("Abriendo el respaldo…");
    setErr("");
    setDone("");
    try {
      const [snap, now] = await Promise.all([loadBackup(meta), takeSnapshot(extra).catch(() => null)]);
      setOpen({ meta, snap, now });
      setPick(new Set());
      setShown(new Set());
      setConfirm(false);
    } catch (e: any) {
      setErr(e?.message || "No pude abrir el respaldo");
    } finally {
      setBusy("");
    }
  };

  const doRestore = async () => {
    if (!open || !pick.size) return;
    setErr("");
    try {
      const r = await restoreBackup(open.snap, [...pick], extra, setBusy);
      setBusy("");
      setOpen(null);
      setDone(
        `✅ Restaurado (${r.restored} documento${r.restored === 1 ? "" : "s"}${r.removed ? `, ${r.removed} agregado${r.removed === 1 ? "" : "s"} después se quitaron` : ""}). Recargando la página para ver los datos restaurados…`,
      );
      refresh();
      setTimeout(() => window.location.reload(), 2500);
    } catch (e: any) {
      setBusy("");
      setErr(e?.message || "No se pudo restaurar");
    }
  };

  const groups = open ? describe(open.snap) : {};
  const nowGroups = open?.now ? describe(open.now) : {};
  const last = items?.find((m) => m.reason !== "antes de restaurar");

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-sky-200/70 bg-sky-50/70 p-4 dark:border-white/10 dark:bg-white/5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-slate-800 dark:text-white">🛟 Respaldos de la nube</p>
            <p className="mt-0.5 text-[12px] font-semibold text-slate-500 dark:text-slate-300">
              Cada 3 días se guarda solo una copia de horario, calendario, apuntes, sesiones de Cinnabot, cartas, lector y calculadora de notas. Se guardan los últimos 10.
              {last ? ` Último: ${ago(last.createdAt)}.` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={backupNow}
            disabled={!!busy}
            className="cursor-pointer rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 text-xs font-black text-white shadow disabled:opacity-50"
          >
            Respaldar ahora
          </button>
        </div>
      </div>

      {busy && <p className="animate-pulse rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">⏳ {busy}</p>}
      {err && <p className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700 dark:bg-rose-500/10 dark:text-rose-200">⚠️ {err}</p>}
      {done && <p className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-200">{done}</p>}

      {!open && (
        <div className="space-y-2">
          {items === null && <p className="text-xs font-semibold opacity-60">Cargando respaldos…</p>}
          {items?.length === 0 && !err && <p className="text-xs font-semibold opacity-60">Aún no hay respaldos. El primero se crea solo, o puedes presionar «Respaldar ahora».</p>}
          {items?.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/70 bg-white/80 p-3 dark:border-white/10 dark:bg-white/5">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-extrabold capitalize text-slate-800 dark:text-white">
                  {fmtDate(m.createdAt)} <span className="ml-1 text-[11px] font-bold normal-case opacity-60">({ago(m.createdAt)})</span>
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-300">
                  {REASON[m.reason] || m.reason} · {Object.entries(m.counts)
                    .filter(([, v]) => v)
                    .map(([k, v]) => `${v} ${k}`)
                    .join(" · ")}{" "}
                  · {kb(m.bytes)}
                </p>
              </div>
              <button type="button" onClick={() => openBackup(m)} disabled={!!busy} className="cursor-pointer rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-black text-slate-700 hover:bg-slate-200 disabled:opacity-50 dark:bg-white/10 dark:text-white">
                Ver / restaurar
              </button>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="space-y-3 rounded-2xl border-2 border-indigo-200 bg-white/90 p-4 dark:border-white/10 dark:bg-slate-900/80">
          <div className="flex items-center gap-2">
            <p className="flex-1 text-sm font-extrabold capitalize text-slate-800 dark:text-white">Respaldo del {fmtDate(open.meta.createdAt)}</p>
            <button type="button" onClick={() => setOpen(null)} className="cursor-pointer rounded-full px-3 py-1 text-xs font-black text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10">
              ← Volver
            </button>
          </div>
          <p className="text-[12px] font-semibold text-slate-500 dark:text-slate-300">Elige qué quieres devolver a como estaba ese día. Lo que no marques no se toca.</p>
          {Object.entries(groups).map(([gid, g]) => {
            const now = nowGroups[gid];
            const on = pick.has(gid);
            const isShown = shown.has(gid);
            return (
              <div key={gid} className={`rounded-2xl border-2 p-3 transition ${on ? "border-indigo-400 bg-indigo-50/80 dark:bg-indigo-500/10" : "border-slate-200/70 dark:border-white/10"}`}>
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => {
                    const n = new Set(pick);
                    on ? n.delete(gid) : n.add(gid);
                    setPick(n);
                    setConfirm(false);
                  }}
                  className="mt-1 h-4 w-4 accent-indigo-500"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-extrabold text-slate-800 dark:text-white">
                    {g.icon} {g.label}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                    {Object.entries(g.counts).map(([k, v]) => {
                      const cur = now?.counts?.[k];
                      const diff = cur === undefined ? null : v - cur;
                      return (
                        <span key={k} className="text-[11.5px] font-semibold text-slate-600 dark:text-slate-300">
                          {k}: <b>{v}</b> en el respaldo
                          {cur !== undefined && (
                            <>
                              {" · "}
                              {cur} ahora
                              {diff ? <b className={diff > 0 ? "text-emerald-600" : "text-amber-600"}> ({diff > 0 ? `+${diff} vuelven` : `${diff}: se quitarían`})</b> : null}
                            </>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </label>
              <button
                type="button"
                onClick={() => {
                  const n = new Set(shown);
                  isShown ? n.delete(gid) : n.add(gid);
                  setShown(n);
                }}
                className="ml-7 mt-1.5 cursor-pointer rounded-full bg-white/80 px-3 py-1 text-[11.5px] font-black text-indigo-700 shadow-xs hover:bg-white dark:bg-white/10 dark:text-indigo-200"
              >
                {isShown ? "Ocultar detalle ▴" : "Ver detalle ▾"}
              </button>
              {isShown && <Detail snap={open.snap} now={open.now} groupId={gid} />}
              </div>
            );
          })}
          {pick.size > 0 && !confirm && (
            <button type="button" onClick={() => setConfirm(true)} className="w-full cursor-pointer rounded-2xl bg-indigo-500 py-2.5 text-sm font-black text-white shadow hover:bg-indigo-600">
              Restaurar lo marcado…
            </button>
          )}
          {confirm && (
            <div className="rounded-2xl bg-amber-50 p-3 text-[12.5px] font-semibold text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">
              <p>
                ⚠️ Lo marcado quedará <b>exactamente como estaba el {fmtDate(open.meta.createdAt)}</b>. Lo que se haya agregado después en esas partes se perderá, pero antes guardo un respaldo de cómo está ahora, así que se puede deshacer.
              </p>
              <p className="mt-1">El otro dispositivo verá lo restaurado la próxima vez que abra o recargue la página.</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => setConfirm(false)} className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-black text-slate-600 hover:bg-white/60">
                  Cancelar
                </button>
                <button type="button" onClick={doRestore} disabled={!!busy} className="flex-1 cursor-pointer rounded-full bg-amber-500 py-1.5 text-xs font-black text-white shadow disabled:opacity-50">
                  Sí, restaurar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
