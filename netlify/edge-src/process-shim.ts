/** En la Edge Function (Deno) no existe el módulo "process" de Node: @netlify/blobs solo mira process.platform. */
const p: any = (globalThis as any).process ?? { platform: "linux", env: {} };
export default p;
