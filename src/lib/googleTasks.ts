// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */

import { firebaseConfig } from "./firebase";

export const TASKS_CLIENT_ID =
  firebaseConfig.oauthClientId ||
  firebaseConfig.oAuthClientId ||
  "638253607962-2i6po5fo0l9beflg0f5agv5h0stfil34.apps.googleusercontent.com";

export const TASKS_SCOPE = "https://www.googleapis.com/auth/tasks";

export let tasksToken = localStorage.getItem("g_tasks_token") || null;

export let tasksListId = null;

export function getTasksToken() {
  return tasksToken;
}

export function clearTasksToken() {
  ((tasksToken = null), (tasksListId = null), localStorage.removeItem("g_tasks_token"));
}

export function requestTasksToken(t14) {
  return new Promise((e, n) => {
    var r, i;
    if (typeof window > "u" || !((i = (r = window.google) == null ? void 0 : r.accounts) != null && i.oauth2)) {
      setTimeout(() => {
        var a, s;
        if (!((s = (a = window.google) == null ? void 0 : a.accounts) != null && s.oauth2)) {
          n(new Error("Google Identity Services script no est\xE1 disponible en la ventana actual."));
          return;
        }
        initTasksTokenClient(e, n, t14);
      }, 800);
      return;
    }
    initTasksTokenClient(e, n, t14);
  });
}

export function initTasksTokenClient(t14, e, n) {
  try {
    window.google.accounts.oauth2
      .initTokenClient({
        client_id: TASKS_CLIENT_ID,
        scope: TASKS_SCOPE,
        hint: n || void 0,
        callback: (i) => {
          if (i.error) {
            (console.warn("Aviso obteniendo token Google Tasks:", i), e(i));
            return;
          }
          ((tasksToken = i.access_token),
            (tasksListId = null),
            tasksToken && localStorage.setItem("g_tasks_token", tasksToken),
            t14(i.access_token));
        },
      })
      .requestAccessToken({ prompt: "select_account" });
  } catch (r) {
    e(r);
  }
}

export async function getTasksListId() {
  if (tasksListId) return tasksListId;
  if (!tasksToken) throw new Error("No hay token de Google Tasks");
  try {
    const t14 = await fetch("https://tasks.googleapis.com/tasks/v1/users/@me/lists", {
      headers: { Authorization: `Bearer ${tasksToken}` },
    });
    if (t14.status === 401) throw (clearTasksToken(), new Error("Token expirado"));
    if (t14.ok) {
      const e = await t14.json();
      if (e.items && e.items.length > 0) return ((tasksListId = e.items[0].id), tasksListId);
    }
  } catch (t14) {
    console.warn("Error fetching task lists from Google Tasks:", t14);
  }
  return ((tasksListId = "@default"), "@default");
}

export async function fetchGoogleTasks() {
  if (!tasksToken) throw new Error("No hay token de Google Tasks");
  const t14 = await getTasksListId(),
    e = await fetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${t14}/tasks?showCompleted=true&showHidden=true&maxResults=100`,
      { headers: { Authorization: `Bearer ${tasksToken}` } },
    );
  if (e.status === 401) throw (clearTasksToken(), new Error("Token expirado"));
  return ((await e.json()).items || []).map((r) => ({
    id: r.id,
    title: r.title || "Tarea sin t\xEDtulo",
    notes: r.notes,
    status: r.status === "completed" ? "completed" : "needsAction",
    due: r.due,
    updated: r.updated,
  }));
}

export async function createGoogleTask(t14, e, n) {
  if (!tasksToken) throw new Error("No hay token de Google Tasks");
  const r = await getTasksListId(),
    i = { title: t14.trim(), notes: e || "Creada desde Portal M\xE9dico Sophia \u{1F338}" };
  if (n)
    try {
      const o = n.split("T")[0];
      if (/^\d{4}-\d{2}-\d{2}$/.test(o)) i.due = `${o}T00:00:00.000Z`;
      else {
        const l = new Date(n);
        isNaN(l.getTime()) || (i.due = l.toISOString());
      }
    } catch {}
  console.log(`[Google Tasks API] Creando tarea en lista ${r}:`, i);
  const a = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${r}/tasks`, {
    method: "POST",
    headers: { Authorization: `Bearer ${tasksToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(i),
  });
  if (a.status === 401) throw (clearTasksToken(), new Error("Sesi\xF3n de Google Tasks expirada"));
  if (!a.ok) {
    const o = await a.text();
    throw (console.error("[Google Tasks API Error]", o), new Error(`Error en Google Tasks API: ${o}`));
  }
  const s = await a.json();
  return {
    id: s.id,
    title: s.title,
    notes: s.notes,
    status: s.status === "completed" ? "completed" : "needsAction",
    due: s.due,
    updated: s.updated,
  };
}

export async function setGoogleTaskCompleted(t14, e) {
  if (!tasksToken) return;
  const n = await getTasksListId();
  await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${n}/tasks/${t14}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${tasksToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      status: e ? "completed" : "needsAction",
      completed: e ? /* @__PURE__ */ new Date().toISOString() : null,
    }),
  });
}

export async function deleteGoogleTask(t14) {
  if (!tasksToken) return;
  const e = await getTasksListId();
  try {
    await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${e}/tasks/${t14}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${tasksToken}` },
    });
  } catch (n) {
    console.warn("Error deleting task on Google Tasks API:", n);
  }
}
