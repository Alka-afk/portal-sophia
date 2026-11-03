// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import React from "react";

export const EvaluacionRow = ({
  ev: t14,
  materia,
  index,
  totalEvals,
  onMove,
  onDelete,
  onSave,
}) => {
  const [o, l] = React.useState(t14.calificacion !== null && t14.calificacion !== void 0 ? String(t14.calificacion) : ""),
    [c, h] = React.useState(String(t14.pesoActual));
  (React.useEffect(() => {
    l(t14.calificacion !== null && t14.calificacion !== void 0 ? String(t14.calificacion) : "");
  }, [t14.calificacion]),
    React.useEffect(() => {
      h(String(t14.pesoActual));
    }, [t14.pesoActual]));
  const d =
    t14.calificacion !== null && t14.calificacion !== void 0 ? (t14.calificacion * (t14.pesoActual / 100)).toFixed(3) : "-";
  return (
    <tr className="hover:bg-[color:var(--b-xf0f9ff)] transition-colors group">
      <td className="py-2 px-1 text-[color:var(--t-xbae6fd)]">
        <div className="flex flex-col gap-0.5 opacity-60 group-hover:opacity-100">
          {index > 0 && (
            <button
              onClick={() => onMove(index, index - 1)}
              title="Subir"
              className="leading-none text-[9px] hover:text-[color:var(--t-x0369a1)] cursor-pointer"
            >
              ▲
            </button>
          )}
          {index < totalEvals - 1 && (
            <button
              onClick={() => onMove(index, index + 1)}
              title="Bajar"
              className="leading-none text-[9px] hover:text-[color:var(--t-x0369a1)] cursor-pointer"
            >
              ▼
            </button>
          )}
        </div>
      </td>
      <td className="py-2 px-1 font-bold text-[color:var(--t-x5a7184)]">
        <div className="flex items-center gap-1">
          <span>{t14.titulo}</span>
          {t14.isCustom && <span className="text-[9px] text-[color:var(--t-xf472b6)] font-extrabold bg-[color:var(--b-xfdf2f8)] px-1 rounded">custom</span>}
        </div>
      </td>
      <td className="py-2 px-1 text-center">
        <input
          type="number"
          step="0.1"
          min="0"
          max="5"
          value={o}
          onChange={(p) => l(p.target.value)}
          onBlur={() => onSave(o, c)}
          onKeyDown={(p) => {
            p.key === "Enter" && p.target.blur();
          }}
          placeholder=""
          className="w-12 text-center py-1.5 px-1 rounded-xl border-2 border-[color:var(--o-xbae6fd)] focus:border-[color:var(--o-xfbcfe8)] focus:bg-[color:var(--b-xfff0f6)] focus:outline-none bg-[color:var(--b-xf0f9ff)] font-extrabold text-[color:var(--t-x0369a1)] text-xs transition-all"
        />
      </td>
      <td className="py-2 px-1 text-center">
        <div className="inline-flex items-center gap-1 text-[color:var(--t-x7dd3fc)] font-extrabold">
          <input
            type="number"
            step="0.1"
            min="0"
            max="100"
            value={c}
            onChange={(p) => h(p.target.value)}
            onBlur={() => onSave(o, c)}
            onKeyDown={(p) => {
              p.key === "Enter" && p.target.blur();
            }}
            className="w-12 text-center py-1.5 px-1 rounded-xl border-2 border-[color:var(--o-xbae6fd)] focus:border-[color:var(--o-xfbcfe8)] focus:bg-[color:var(--b-xfff0f6)] focus:outline-none bg-[color:var(--b-xf0f9ff)] font-extrabold text-[color:var(--t-x0369a1)] text-xs transition-all"
          />
          <span>%</span>
        </div>
      </td>
      <td className="py-2 px-1 text-center font-black text-[color:var(--t-xf472b6)]">{d}</td>
      <td className="py-2 px-1 text-center">
        <button
          onClick={onDelete}
          title="Eliminar evaluación"
          className="text-[color:var(--t-xf9a8d4)] hover:text-[color:var(--t-xf472b6)] hover:scale-125 font-black text-xs transition-transform cursor-pointer"
        >
          ✕
        </button>
      </td>
    </tr>
  );
};
