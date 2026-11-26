/** Conexiones reales del respaldo externo: Cloudflare R2 (API de S3) y Netlify Blobs desde fuera de Netlify. */
import { AwsClient } from "aws4fetch";
import type { Biblioteca, Bucket } from "./externo.ts";

export const falta = (vars: string[]) => vars.filter((v) => !process.env[v]);

export function r2Bucket(): Bucket {
  const cuenta = process.env.R2_ACCOUNT_ID || process.env.CF_ACCOUNT_ID;
  const bucket = process.env.R2_BUCKET || "portal-sophia-respaldos";
  const aws = new AwsClient({ accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!, service: "s3", region: "auto" });
  const base = `https://${cuenta}.r2.cloudflarestorage.com/${bucket}`;
  const url = (k: string) => `${base}/${k.split("/").map(encodeURIComponent).join("/")}`;
  const check = async (r: Response, que: string) => {
    if (!r.ok) throw new Error(`R2 ${que}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r;
  };
  return {
    async put(k, data, type = "application/octet-stream") {
      await check(await aws.fetch(url(k), { method: "PUT", body: data, headers: { "content-type": type } }), `subir ${k}`);
    },
    async get(k) {
      const r = await aws.fetch(url(k));
      if (r.status === 404) return null;
      await check(r, `leer ${k}`);
      return new Uint8Array(await r.arrayBuffer());
    },
    async list(prefix) {
      const out: string[] = [];
      let token = "";
      do {
        const q = new URLSearchParams({ "list-type": "2", prefix, ...(token ? { "continuation-token": token } : {}) });
        const xml = await (await check(await aws.fetch(`${base}?${q}`), `listar ${prefix}`)).text();
        for (const m of xml.matchAll(/<Key>([^<]+)<\/Key>/g)) out.push(m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'"));
        token = /<IsTruncated>true<\/IsTruncated>/.test(xml) ? /<NextContinuationToken>([^<]+)</.exec(xml)?.[1] || "" : "";
      } while (token);
      return out;
    },
    async delete(k) {
      await check(await aws.fetch(url(k), { method: "DELETE" }), `borrar ${k}`);
    },
  };
}

export async function netlifyBiblioteca(): Promise<Biblioteca> {
  const { getStore } = await import("@netlify/blobs");
  const s = getStore({ name: "biblioteca", siteID: process.env.NETLIFY_SITE_ID!, token: process.env.NETLIFY_TOKEN!, consistency: "strong" });
  return {
    async list() {
      const out: { key: string; etag: string }[] = [];
      for await (const page of s.list({ paginate: true })) out.push(...page.blobs.map((b) => ({ key: b.key, etag: b.etag })));
      return out;
    },
    async get(k) {
      const b = await s.get(k, { type: "arrayBuffer" });
      return b ? new Uint8Array(b) : null;
    },
    async set(k, d) {
      await s.set(k, d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer);
    },
  };
}

/**
 * Aviso de que algo falló: va al registro de errores del portal (panel → 🐞 Errores, y de ahí a #log-cinnabot)
 * y, si existe, también a un webhook de Discord.
 */
export async function avisarDiscord(texto: string, nivel: "error" | "aviso" = "error") {
  const portal = (process.env.PORTAL_URL || "https://sophii.netlify.app").replace(/\/+$/, "");
  const run = process.env.GITHUB_RUN_ID ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : "";
  await fetch(`${portal}/api/errores`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ origen: "respaldo", nivel, mensaje: texto.split("\n").find((l) => /❌|⚠️/.test(l))?.replace(/^[❌⚠️\s]+/u, "").slice(0, 400) || "El respaldo externo terminó con problemas", detalle: `${texto}\n${run}`, donde: "GitHub Actions · respaldo externo" }),
  }).catch(() => {});
  const hook = process.env.DISCORD_WEBHOOK_RESPALDOS;
  if (!hook) return;
  await fetch(hook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "Cinnabot · respaldos", content: texto.slice(0, 1900) }) }).catch(() => {});
}
