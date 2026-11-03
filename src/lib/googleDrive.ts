// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */

import { firebaseConfig } from "./firebase";

export const DRIVE_CLIENT_ID =
  firebaseConfig.oauthClientId ||
  firebaseConfig.oAuthClientId ||
  "638253607962-2i6po5fo0l9beflg0f5agv5h0stfil34.apps.googleusercontent.com";

export let driveToken = typeof window < "u" ? localStorage.getItem("g_drive_token") : null;

export let driveEmail = typeof window < "u" ? localStorage.getItem("g_drive_user_email") : null;

export function getDriveToken() {
  return driveToken;
}

export function getDriveEmail() {
  return driveEmail;
}

export function clearDriveSession() {
  ((driveToken = null),
    (driveEmail = null),
    localStorage.removeItem("g_drive_token"),
    localStorage.removeItem("g_drive_user_email"));
}

export function requestDriveToken(t14) {
  return new Promise((e, n) => {
    var r, i;
    if (typeof window > "u" || !((i = (r = window.google) == null ? void 0 : r.accounts) != null && i.oauth2)) {
      setTimeout(() => {
        var a, s;
        if (!((s = (a = window.google) == null ? void 0 : a.accounts) != null && s.oauth2)) {
          n(new Error("El script de Google Identity no est\xE1 disponible en este momento."));
          return;
        }
        initDriveTokenClient(e, n, t14);
      }, 600);
      return;
    }
    initDriveTokenClient(e, n, t14);
  });
}

export function initDriveTokenClient(t14, e, n) {
  try {
    window.google.accounts.oauth2
      .initTokenClient({
        client_id: DRIVE_CLIENT_ID,
        scope:
          "https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/tasks",
        hint: n || void 0,
        callback: async (i) => {
          if (i.error) {
            (console.warn("Aviso obteniendo token Google Drive:", i), e(i));
            return;
          }
          ((driveToken = i.access_token), localStorage.setItem("g_drive_token", i.access_token));
          let a = "";
          try {
            const s = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
              headers: { Authorization: `Bearer ${i.access_token}` },
            });
            if (s.ok) {
              const o = await s.json();
              o.email && ((a = o.email), (driveEmail = o.email), localStorage.setItem("g_drive_user_email", o.email));
            }
          } catch {}
          t14({ token: i.access_token, email: a });
        },
      })
      .requestAccessToken({ prompt: "select_account" });
  } catch (r) {
    e(r);
  }
}

export async function gUe(t14) {
  const e = driveToken || localStorage.getItem("g_drive_token");
  if (!e) throw new Error("No hay sesi\xF3n activa de Google Drive");
  const i = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent("trashed = false")}&fields=${encodeURIComponent("files(id, name, mimeType, size, webViewLink, webContentLink, iconLink, createdTime, modifiedTime, parents)")}&pageSize=50&orderBy=folder,modifiedTime desc`,
    a = await fetch(i, { headers: { Authorization: `Bearer ${e}` } });
  if (!a.ok) {
    if (a.status === 401) throw (clearDriveSession(), new Error("Sesi\xF3n de Google expirada. Vuelve a iniciar sesi\xF3n."));
    const l = await a.text();
    throw new Error(`Error de Google Drive API: ${l}`);
  }
  return ((await a.json()).files || []).map((l) => {
    let c = "";
    return (
      l.size
        ? (c = `${(parseInt(l.size, 10) / 1048576).toFixed(1)} MB`)
        : l.mimeType === "application/vnd.google-apps.folder" && (c = "Carpeta"),
      {
        id: l.id,
        name: l.name,
        mimeType: l.mimeType,
        size: c,
        webViewLink: l.webViewLink || `https://drive.google.com/file/d/${l.id}/view`,
        webContentLink: l.webContentLink,
        iconLink: l.iconLink,
        createdTime: l.createdTime,
        modifiedTime: l.modifiedTime,
        parents: l.parents,
      }
    );
  });
}

export async function xUe(t14, e) {
  const n = driveToken || localStorage.getItem("g_drive_token");
  if (!n) throw new Error("No hay sesi\xF3n activa de Google Drive");
  const r = { name: t14, mimeType: "application/vnd.google-apps.folder" },
    i = await fetch("https://www.googleapis.com/drive/v3/files", {
      method: "POST",
      headers: { Authorization: `Bearer ${n}`, "Content-Type": "application/json" },
      body: JSON.stringify(r),
    });
  if (!i.ok) throw new Error("No se pudo crear la carpeta en Google Drive");
  return await i.json();
}

export async function yUe(t14, e) {
  const n = driveToken || localStorage.getItem("g_drive_token");
  if (!n) throw new Error("No hay sesi\xF3n activa de Google Drive");
  const r = { name: t14.name, mimeType: t14.type || "application/octet-stream" },
    i = new FormData();
  (i.append("metadata", new Blob([JSON.stringify(r)], { type: "application/json" })), i.append("file", t14));
  const a = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink",
    { method: "POST", headers: { Authorization: `Bearer ${n}` }, body: i },
  );
  if (!a.ok) throw new Error("Error al subir archivo a Google Drive");
  return await a.json();
}
