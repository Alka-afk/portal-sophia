// Audio: Discord manda 48 kHz estéreo; Whisper quiere 16 kHz mono.

/** PCM int16 48 kHz estéreo → int16 16 kHz mono (promedia canales y cada 3 muestras). */
export function a16kMono(buf) {
  const inp = new Int16Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 2));
  const frames = Math.floor(inp.length / 2);
  const n = Math.floor(frames / 3);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < 3; k++) {
      const f = (i * 3 + k) * 2;
      s += inp[f] + inp[f + 1];
    }
    out[i] = Math.max(-32768, Math.min(32767, Math.round(s / 6)));
  }
  return Buffer.from(out.buffer);
}

/** Volumen promedio (0–1) de PCM int16. */
export function rms(buf) {
  const a = new Int16Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 2));
  if (!a.length) return 0;
  let s = 0;
  for (let i = 0; i < a.length; i += 4) s += a[i] * a[i];
  return Math.sqrt(s / Math.ceil(a.length / 4)) / 32768;
}

export const segundos16k = (buf) => buf.byteLength / 2 / 16000;

/** Un "plin" suave (48 kHz estéreo) para avisar que escuchó y está pensando. */
export function plin(ms = 140, freqs = [880, 1320]) {
  const n = Math.round((48000 * ms) / 1000);
  const out = new Int16Array(n * 2);
  for (let i = 0; i < n; i++) {
    const t = i / 48000;
    const env = Math.sin((Math.PI * i) / n) ** 2;
    const f = i < n / 2 ? freqs[0] : freqs[1];
    const v = Math.round(Math.sin(2 * Math.PI * f * t) * env * 0.12 * 32767);
    out[i * 2] = v;
    out[i * 2 + 1] = v;
  }
  return Buffer.from(out.buffer);
}
