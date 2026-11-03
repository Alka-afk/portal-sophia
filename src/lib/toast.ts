/** Mini bus de notificaciones (toasts). Se usa desde cualquier módulo sin necesidad de contexto. */
export type ToastType = "success" | "error" | "info";
export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<(t: ToastItem[]) => void>();
const emit = () => listeners.forEach((l) => l(items));

export function dismissToast(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

function push(type: ToastType, message: string, ms = 4200) {
  const id = nextId++;
  items = [...items.slice(-3), { id, type, message }];
  emit();
  if (ms > 0) setTimeout(() => dismissToast(id), ms);
  return id;
}

export const toast = {
  success: (m: string, ms?: number) => push("success", m, ms),
  error: (m: string, ms?: number) => push("error", m, ms ?? 6000),
  info: (m: string, ms?: number) => push("info", m, ms),
};

export function subscribeToasts(fn: (t: ToastItem[]) => void) {
  listeners.add(fn);
  fn(items);
  return () => {
    listeners.delete(fn);
  };
}

/** Reemplazo de alert(): elige el tipo de aviso según el mensaje. */
export function notify(message: unknown) {
  const text = String(message ?? "");
  if (/^\s*(error|no se pudo|no se pudieron|fall[oó]|aviso:)/i.test(text) || /(error al|no se pudo)/i.test(text)) return toast.error(text);
  if (/(éxito|exito|guardad|importaron|listo|correctamente|¡)/i.test(text)) return toast.success(text);
  return toast.info(text);
}
