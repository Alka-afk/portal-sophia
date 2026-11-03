// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */

export const SPOTIFY_CLIENT_ID = "77a41712dde24f38aa2a77ea406c738a";

export const SPOTIFY_SCOPES = ["user-read-currently-playing", "user-read-playback-state", "user-modify-playback-state"];

export function randomString(t14) {
  const e = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~",
    n = crypto.getRandomValues(new Uint8Array(t14));
  return Array.from(n)
    .map((r) => e[r % e.length])
    .join("");
}

export async function sha256(t14) {
  const n = new TextEncoder().encode(t14);
  return window.crypto.subtle.digest("SHA-256", n);
}

export function base64UrlEncode(t14) {
  return btoa(String.fromCharCode(...new Uint8Array(t14)))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

export async function startSpotifyLogin() {
  const t14 = window.location.origin,
    e = randomString(64),
    n = await sha256(e),
    r = base64UrlEncode(n);
  localStorage.setItem("spotify_code_verifier", e);
  const i = new URL("https://accounts.spotify.com/authorize");
  (i.searchParams.set("client_id", SPOTIFY_CLIENT_ID),
    i.searchParams.set("response_type", "code"),
    i.searchParams.set("redirect_uri", t14),
    i.searchParams.set("scope", SPOTIFY_SCOPES.join(" ")),
    i.searchParams.set("code_challenge_method", "S256"),
    i.searchParams.set("code_challenge", r),
    i.searchParams.set("show_dialog", "true"),
    (window.location.href = i.toString()));
}

export async function handleSpotifyRedirect() {
  const e = new URLSearchParams(window.location.search).get("code");
  if (e) {
    const r = localStorage.getItem("spotify_code_verifier"),
      i = window.location.origin;
    if (r)
      try {
        const a = await fetch("https://accounts.spotify.com/api/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: SPOTIFY_CLIENT_ID,
            grant_type: "authorization_code",
            code: e,
            redirect_uri: i,
            code_verifier: r,
          }),
        });
        if (a.ok) {
          const s = await a.json();
          if (s.access_token) {
            const o = Date.now() + (Number(s.expires_in) || 3600) * 1e3;
            return (
              localStorage.setItem("spotify_access_token", s.access_token),
              localStorage.setItem("spotify_token_expiry", String(o)),
              s.refresh_token && localStorage.setItem("spotify_refresh_token", s.refresh_token),
              localStorage.removeItem("spotify_code_verifier"),
              window.history.replaceState(null, "", window.location.pathname),
              s.access_token
            );
          }
        }
      } catch (a) {
        console.error("Spotify token exchange error:", a);
      }
  }
  const n = window.location.hash;
  if (n && n.includes("access_token")) {
    const r = new URLSearchParams(n.substring(1)),
      i = r.get("access_token"),
      a = r.get("expires_in");
    if (i) {
      const s = Date.now() + (Number(a) || 3600) * 1e3;
      return (
        localStorage.setItem("spotify_access_token", i),
        localStorage.setItem("spotify_token_expiry", String(s)),
        window.history.replaceState(null, "", window.location.pathname + window.location.search),
        i
      );
    }
  }
  return getSpotifyToken();
}

export function getSpotifyToken() {
  const t14 = localStorage.getItem("spotify_access_token"),
    e = localStorage.getItem("spotify_token_expiry");
  return !t14 || !e ? null : Date.now() > Number(e) ? (clearSpotifyToken(), null) : t14;
}

export function clearSpotifyToken() {
  (localStorage.removeItem("spotify_access_token"), localStorage.removeItem("spotify_token_expiry"));
}

export async function getSpotifyPlayback() {
  var e, n, r, i, a, s, o, l, c, h;
  const t14 = getSpotifyToken();
  if (!t14) return null;
  try {
    let d = await fetch("https://api.spotify.com/v1/me/player", { headers: { Authorization: `Bearer ${t14}` } });
    if (d.status === 401) return (clearSpotifyToken(), null);
    if (
      ((d.status === 403 || (!d.ok && d.status !== 204)) &&
        (d = await fetch("https://api.spotify.com/v1/me/player/currently-playing", {
          headers: { Authorization: `Bearer ${t14}` },
        })),
      d.status === 204 || d.status === 404 || !d.ok)
    )
      return null;
    const p = await d.json();
    if (!p || !p.item) return null;
    const g = p.item,
      y =
        ((r = (n = (e = g.album) == null ? void 0 : e.images) == null ? void 0 : n[0]) == null ? void 0 : r.url) ||
        ((s = (a = (i = g.album) == null ? void 0 : i.images) == null ? void 0 : a[1]) == null ? void 0 : s.url),
      b = ((o = g.artists) == null ? void 0 : o.map((C) => C.name).join(", ")) || "Artista Desconocido";
    return {
      id: g.id || "current-track",
      title: g.name || "Canci\xF3n en reproducci\xF3n",
      artist: b,
      album: ((l = g.album) == null ? void 0 : l.name) || "",
      albumArtUrl: y,
      isPlaying: !!p.is_playing,
      progressMs: p.progress_ms || 0,
      durationMs: g.duration_ms || 0,
      deviceName: (c = p.device) == null ? void 0 : c.name,
      volumePercent: ((h = p.device) == null ? void 0 : h.volume_percent) ?? 50,
    };
  } catch {
    return null;
  }
}

export async function setSpotifyPlayback(t14) {
  const e = getSpotifyToken();
  if (!e) return false;
  const n = t14 ? "https://api.spotify.com/v1/me/player/pause" : "https://api.spotify.com/v1/me/player/play";
  try {
    return (await fetch(n, { method: "PUT", headers: { Authorization: `Bearer ${e}` } })).ok;
  } catch (r) {
    return (console.warn("Spotify togglePlayback error:", r), false);
  }
}

export async function pauseSpotify() {
  const t14 = getSpotifyToken();
  if (!t14) return false;
  try {
    return (
      await fetch("https://api.spotify.com/v1/me/player/pause", { method: "PUT", headers: { Authorization: `Bearer ${t14}` } })
    ).ok;
  } catch (e) {
    return (console.warn("Spotify pausePlayback error:", e), false);
  }
}

export async function spotifyNext() {
  const t14 = getSpotifyToken();
  if (!t14) return false;
  try {
    return (
      await fetch("https://api.spotify.com/v1/me/player/next", { method: "POST", headers: { Authorization: `Bearer ${t14}` } })
    ).ok;
  } catch (e) {
    return (console.warn("Spotify skipNext error:", e), false);
  }
}

export async function spotifyPrevious() {
  const t14 = getSpotifyToken();
  if (!t14) return false;
  try {
    return (
      await fetch("https://api.spotify.com/v1/me/player/previous", {
        method: "POST",
        headers: { Authorization: `Bearer ${t14}` },
      })
    ).ok;
  } catch (e) {
    return (console.warn("Spotify skipPrevious error:", e), false);
  }
}

export async function setSpotifyVolume(t14) {
  const e = getSpotifyToken();
  if (!e) return false;
  const n = Math.max(0, Math.min(100, Math.round(t14)));
  try {
    return (
      await fetch(`https://api.spotify.com/v1/me/player/volume?volume_percent=${n}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${e}` },
      })
    ).ok;
  } catch (r) {
    return (console.warn("Spotify setVolume error:", r), false);
  }
}
