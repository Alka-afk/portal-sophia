// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import mammoth from "mammoth/mammoth.browser";

export async function readFileAsDataUrl(t14) {
  return new Promise((e) => {
    const n = new FileReader();
    ((n.onload = (r) => {
      var s;
      const i = (s = r.target) == null ? void 0 : s.result,
        a = new Image();
      ((a.onload = () => {
        let l = a.width,
          c = a.height;
        (l > 1200 || c > 1200) &&
          (l > c ? ((c = Math.round((c * 1200) / l)), (l = 1200)) : ((l = Math.round((l * 1200) / c)), (c = 1200)));
        const h = document.createElement("canvas");
        ((h.width = l), (h.height = c));
        const d = h.getContext("2d");
        d ? (d.drawImage(a, 0, 0, l, c), e(h.toDataURL("image/jpeg", 0.85))) : e(i);
      }),
        (a.onerror = () => e(i)),
        (a.src = i));
    }),
      n.readAsDataURL(t14));
  });
}

export async function extractFileContent(t14) {
  var s;
  const e = t14.name || "archivo",
    n = ((s = e.split(".").pop()) == null ? void 0 : s.toLowerCase()) || "",
    r = t14.type || "";
  if (r === "application/pdf" || n === "pdf") {
    const o = new FileReader(),
      l = await new Promise((c) => {
        ((o.onload = (h) => {
          var d;
          return c((d = h.target) == null ? void 0 : d.result);
        }),
          o.readAsDataURL(t14));
      });
    return { fileName: e, fileType: "pdf", mimeType: "application/pdf", base64: l, previewUrl: "", rawFile: t14 };
  }
  if (n === "docx" || r === "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    try {
      const o = await t14.arrayBuffer(),
        l = await mammoth.extractRawText({ arrayBuffer: o }),
        c = l.value ? l.value.trim() : "";
      return {
        fileName: e,
        fileType: "docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        extractedText: c || "Documento Word (.docx) sin contenido legible.",
        rawFile: t14,
      };
    } catch (o) {
      console.warn("Error parsing docx with mammoth:", o);
      const l = await t14.text().catch(() => "");
      return {
        fileName: e,
        fileType: "docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        extractedText: l || "Documento Word (.docx)",
        rawFile: t14,
      };
    }
  if (["txt", "md", "csv", "json", "rtf", "tsv", "log"].includes(n) || r.startsWith("text/"))
    try {
      const o = await t14.text();
      return { fileName: e, fileType: "text", mimeType: "text/plain", extractedText: o.trim(), rawFile: t14 };
    } catch (o) {
      console.warn("Error reading text file:", o);
    }
  if (r.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "gif", "svg"].includes(n)) {
    const o = await readFileAsDataUrl(t14);
    return { fileName: e, fileType: "image", mimeType: "image/jpeg", base64: o, previewUrl: o, rawFile: t14 };
  }
  try {
    const o = await t14.text();
    if (o && o.trim().length > 0)
      return { fileName: e, fileType: "text", mimeType: "text/plain", extractedText: o.trim(), rawFile: t14 };
  } catch {}
  const i = new FileReader(),
    a = await new Promise((o) => {
      ((i.onload = (l) => {
        var c;
        return o((c = l.target) == null ? void 0 : c.result);
      }),
        i.readAsDataURL(t14));
    });
  return { fileName: e, fileType: "pdf", mimeType: "application/pdf", base64: a, rawFile: t14 };
}

export const Y5e = "modulepreload";

export const X5e = function (t14) {
  return "/" + t14;
};

export const jU = {};

export const er = function (e, n, r) {
  let i = Promise.resolve();
  if (n && n.length > 0) {
    let s = function (c) {
      return Promise.all(
        c.map((h) =>
          Promise.resolve(h).then(
            (d) => ({ status: "fulfilled", value: d }),
            (d) => ({ status: "rejected", reason: d }),
          ),
        ),
      );
    };
    document.getElementsByTagName("link");
    const o = document.querySelector("meta[property=csp-nonce]"),
      l = (o == null ? void 0 : o.nonce) || (o == null ? void 0 : o.getAttribute("nonce"));
    i = s(
      n.map((c) => {
        if (((c = X5e(c)), c in jU)) return;
        jU[c] = true;
        const h = c.endsWith(".css"),
          d = h ? '[rel="stylesheet"]' : "";
        if (document.querySelector(`link[href="${c}"]${d}`)) return;
        const p = document.createElement("link");
        if (
          ((p.rel = h ? "stylesheet" : Y5e),
          h || (p.as = "script"),
          (p.crossOrigin = ""),
          (p.href = c),
          l && p.setAttribute("nonce", l),
          document.head.appendChild(p),
          h)
        )
          return new Promise((g, y) => {
            (p.addEventListener("load", g), p.addEventListener("error", () => y(new Error(`Unable to preload CSS for ${c}`))));
          });
      }),
    );
  }
  function a(s) {
    const o = new Event("vite:preloadError", { cancelable: true });
    if (((o.payload = s), window.dispatchEvent(o), !o.defaultPrevented)) throw s;
  }
  return i.then((s) => {
    for (const o of s || []) o.status === "rejected" && a(o.reason);
    return e().catch(a);
  });
};
