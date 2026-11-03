import { useCallback, useSyncExternalStore } from "react";

export type ThemeChoice = "light" | "dark" | "system";
const KEY = "sophia_theme";
const EVENT = "sophia-theme-change";

export function getThemeChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" || v === "system" ? v : "system";
  } catch {
    return "system";
  }
}

export function resolveTheme(choice: ThemeChoice = getThemeChoice()): "light" | "dark" {
  if (choice === "system") return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  return choice;
}

export function applyTheme(choice: ThemeChoice = getThemeChoice()) {
  const resolved = resolveTheme(choice);
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#0a0f1f" : "#eef3fa");
}

export function setThemeChoice(choice: ThemeChoice) {
  try {
    localStorage.setItem(KEY, choice);
  } catch {}
  applyTheme(choice);
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  const onSystem = () => {
    if (getThemeChoice() === "system") {
      applyTheme("system");
      cb();
    }
  };
  mq?.addEventListener?.("change", onSystem);
  return () => {
    window.removeEventListener(EVENT, cb);
    mq?.removeEventListener?.("change", onSystem);
  };
};

/** Tema actual (claro/oscuro) + funciones para cambiarlo. */
export function useTheme() {
  const choice = useSyncExternalStore(subscribe, getThemeChoice, () => "system" as ThemeChoice);
  const resolved = useSyncExternalStore(subscribe, () => resolveTheme(), () => "light" as const);
  const toggle = useCallback(() => setThemeChoice(resolveTheme() === "dark" ? "light" : "dark"), []);
  return { choice, resolved, toggle, setTheme: setThemeChoice };
}
