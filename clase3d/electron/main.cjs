/**
 * Cinnabot Clases 3D — proceso principal (Electron).
 *  - Sirve el programa por app://local (así el micrófono y fetch funcionan como en una página segura).
 *  - app://local/api/...    → el portal (sophii.netlify.app): la IA, la voz del portal, apuntes, biblioteca, guardar clase.
 *  - app://local/local/tts  → voz de Edge (gratis, natural), generada aquí mismo.
 *  - app://local/local/ollama/... → IA local (Ollama en este PC), de respaldo o si se elige.
 * La configuración (portal, voz, IA) queda en config.json en la carpeta de datos del programa.
 */
const { app, BrowserWindow, protocol, net, session, shell, ipcMain } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");

protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

const DIST = path.join(__dirname, "..", "dist");
const CONFIG = () => path.join(app.getPath("userData"), "config.json");
const DEFAULTS = { portal: "https://sophii.netlify.app", ollama: "http://127.0.0.1:11434" };
function config() {
  try {
    return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(CONFIG(), "utf8")) };
  } catch {
    return { ...DEFAULTS };
  }
}

/* ---------------- voz de Edge ---------------- */
let edge = null;
let edgeVoz = "";
async function edgeTts(text, voz, rate) {
  const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");
  // una conexión que se reusa; si se cae, se arma de nuevo
  for (let intento = 0; intento < 2; intento++) {
    try {
      if (!edge || edgeVoz !== voz) {
        try {
          edge?.close();
        } catch {}
        edge = new MsEdgeTTS();
        await edge.setMetadata(voz, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        edgeVoz = voz;
      }
      const { audioStream } = edge.toStream(text, { rate });
      const partes = [];
      await new Promise((ok, mal) => {
        const t = setTimeout(() => mal(new Error("La voz de Edge tardó demasiado")), 15000);
        audioStream.on("data", (c) => partes.push(c));
        audioStream.on("end", () => (clearTimeout(t), ok()));
        audioStream.on("close", () => (clearTimeout(t), ok()));
        audioStream.on("error", (e) => (clearTimeout(t), mal(e)));
      });
      const buf = Buffer.concat(partes);
      if (buf.length < 200) throw new Error("La voz de Edge no devolvió audio");
      return buf;
    } catch (e) {
      edge = null;
      if (intento) throw e;
    }
  }
}

const escXml = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function manejar(req) {
  const u = new URL(req.url);
  const cfg = config();
  // IA y servicios del portal
  if (u.pathname.startsWith("/api/")) {
    const init = { method: req.method, headers: req.headers };
    if (req.method !== "GET" && req.method !== "HEAD") {
      init.body = req.body;
      init.duplex = "half";
    }
    try {
      return await net.fetch(cfg.portal.replace(/\/+$/, "") + u.pathname + u.search, init);
    } catch {
      return Response.json({ error: "Sin conexión con el portal. Revisa el internet (o usa la IA de este PC en ⚙️)." }, { status: 503 });
    }
  }
  if (u.pathname === "/local/tts" && req.method === "POST") {
    try {
      const { text, voz, velocidad } = await req.json();
      const rate = `${Math.round(((Number(velocidad) || 1) - 1) * 100)}%`;
      const mp3 = await edgeTts(escXml(String(text || "").slice(0, 1500)), voz || "es-MX-DaliaNeural", rate);
      return new Response(mp3, { headers: { "content-type": "audio/mpeg" } });
    } catch (e) {
      return Response.json({ error: e?.message || "Sin voz de Edge" }, { status: 502 });
    }
  }
  if (u.pathname.startsWith("/local/ollama/")) {
    const init = { method: req.method, headers: { "content-type": "application/json" } };
    if (req.method === "POST") {
      init.body = req.body;
      init.duplex = "half";
    }
    try {
      return await net.fetch(cfg.ollama.replace(/\/+$/, "") + u.pathname.replace("/local/ollama", ""), init);
    } catch {
      return Response.json({ error: "Ollama no está abierto en este PC" }, { status: 503 });
    }
  }
  if (u.pathname === "/local/config") {
    if (req.method === "POST") {
      const nuevo = { ...config(), ...(await req.json()) };
      fs.mkdirSync(path.dirname(CONFIG()), { recursive: true });
      fs.writeFileSync(CONFIG(), JSON.stringify(nuevo, null, 2));
      return Response.json(nuevo);
    }
    return Response.json(cfg);
  }
  // archivos del programa
  let rel = decodeURIComponent(u.pathname).replace(/^\/+/, "") || "index.html";
  const file = path.normalize(path.join(DIST, rel));
  if (!file.startsWith(DIST)) return new Response("no", { status: 403 });
  return net.fetch(pathToFileURL(fs.existsSync(file) ? file : path.join(DIST, "index.html")).toString());
}

function ventana() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: "#0f1530",
    title: "Cinnabot Clases 3D",
    icon: path.join(__dirname, "..", "public", "cinnabot.png"),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, "preload.cjs") },
  });
  win.loadURL("app://local/index.html");
  // enlaces externos (fuentes de imágenes, etc.) en el navegador
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  ipcMain.on("pantalla-completa", () => win.setFullScreen(!win.isFullScreen()));
}

app.whenReady().then(() => {
  protocol.handle("app", manejar);
  session.defaultSession.setPermissionRequestHandler((_wc, permiso, cb) => cb(["media", "audioCapture", "fullscreen"].includes(permiso)));
  // los cuadernos del portal se leen directo de Firestore: se le permite responder al programa (origen app://local)
  session.defaultSession.webRequest.onHeadersReceived({ urls: ["https://firestore.googleapis.com/*"] }, (d, cb) => {
    const h = { ...d.responseHeaders };
    for (const k of Object.keys(h)) if (k.toLowerCase().startsWith("access-control-allow-")) delete h[k];
    h["Access-Control-Allow-Origin"] = ["app://local"];
    h["Access-Control-Allow-Headers"] = ["*"];
    h["Access-Control-Allow-Methods"] = ["GET, POST, PATCH, OPTIONS"];
    cb({ responseHeaders: h });
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permiso) => ["media", "audioCapture"].includes(permiso));
  ventana();
});
app.on("window-all-closed", () => app.quit());
