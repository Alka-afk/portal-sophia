import React from "react";
import { reportarError } from "../lib/errores";

interface Props {
  children: React.ReactNode;
  /** Cambia (por ejemplo, al cambiar de pestaña) para reintentar automáticamente */
  resetKey?: string;
}
interface State {
  error: Error | null;
}

/** Evita la "pantalla en blanco": si una sección falla, el resto del portal sigue funcionando. */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State {
    return { error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Error en la interfaz:", error, info.componentStack);
    reportarError(error, { donde: `sección ${this.props.resetKey || "?"}`, detalle: `${error?.stack || ""}\n--- componentes:${(info.componentStack || "").split("\n").slice(0, 8).join("\n")}` });
  }
  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="liquid-glass mx-auto my-10 max-w-lg p-8 text-center space-y-4" role="alert">
        <div className="text-5xl">🌧️</div>
        <h2 className="font-display text-xl font-bold text-[color:var(--ink)]">Algo salió mal en esta sección</h2>
        <p className="text-sm font-semibold text-[color:var(--ink)]/70">
          No se perdió nada: tus datos siguen guardados. Puedes reintentar o recargar el portal.
        </p>
        <pre className="max-h-24 overflow-auto rounded-xl bg-black/5 dark:bg-white/5 p-3 text-left text-[11px] text-[color:var(--ink)]/60">
          {String(this.state.error?.message || this.state.error)}
        </pre>
        <div className="flex justify-center gap-3">
          <button onClick={() => this.setState({ error: null })} className="glass-pill-btn rounded-full px-5 py-2 text-sm font-black text-[color:var(--accent)] cursor-pointer">
            Reintentar
          </button>
          <button onClick={() => window.location.reload()} className="rounded-full bg-gradient-to-r from-sky-400 to-indigo-400 px-5 py-2 text-sm font-black text-white shadow-md cursor-pointer">
            Recargar
          </button>
        </div>
      </div>
    );
  }
}
