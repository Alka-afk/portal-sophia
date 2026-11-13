"""
Voz natural con Chatterbox (Resemble AI, licencia MIT) en la tarjeta de video.
Corre aparte (su propio Python en servicio/.venv-cb) porque usa PyTorch; servicio.py le pide la voz aquí.

  POST /hablar  {"texto"}  ->  audio PCM int16 mono (cabecera X-SR con la frecuencia)
  GET  /salud

Uso:  python chatterbox_srv.py            (servidor en 127.0.0.1:5311)
      python chatterbox_srv.py --prueba   (descarga el modelo y guarda voz-prueba.wav)
"""
import json
import os
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)


def cargar_env():
    ruta = os.path.join(RAIZ, ".env")
    if not os.path.exists(ruta):
        return
    with open(ruta, encoding="utf-8-sig") as f:
        for linea in f:
            linea = linea.strip()
            if linea and not linea.startswith("#") and "=" in linea:
                k, v = linea.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


cargar_env()
PUERTO = int(os.environ.get("CHATTERBOX_PUERTO", "5311"))
MUESTRA = os.environ.get("VOZ_MUESTRA", "").strip()
EXAGERACION = float(os.environ.get("VOZ_EMOCION", "0.5"))  # 0.25 tranquila · 0.5 normal · 0.8 muy expresiva
CFG = float(os.environ.get("VOZ_RITMO", "0.5"))  # más bajo = habla más pausado


def log(*a):
    print(time.strftime("[%H:%M:%S]"), *a, flush=True)


_modelo = None
_lock = threading.Lock()


def modelo():
    global _modelo
    if _modelo is not None:
        return _modelo
    import torch
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS

    dev = "cuda" if torch.cuda.is_available() else "cpu"
    if dev == "cpu":
        log("⚠️  PyTorch no ve la tarjeta de video: la voz natural va a ser MUY lenta.")
    log("Cargando Chatterbox (la primera vez descarga ~2 GB)…")
    m = ChatterboxMultilingualTTS.from_pretrained(device=dev)
    muestra = MUESTRA if os.path.isabs(MUESTRA) else os.path.join(RAIZ, MUESTRA) if MUESTRA else ""
    if muestra and os.path.exists(muestra):
        m.prepare_conditionals(muestra, exaggeration=EXAGERACION)
        log("Voz copiada de:", os.path.basename(muestra))
    elif MUESTRA:
        log("⚠️  No encontré la muestra de voz:", muestra, "→ uso la voz que trae Chatterbox")
    _modelo = m
    log("Voz natural lista (", dev, ")")
    return m


def hablar(texto: str):
    import numpy as np

    m = modelo()
    with _lock:
        wav = m.generate(texto, language_id="es", exaggeration=EXAGERACION, cfg_weight=CFG)
    x = wav.squeeze(0).detach().cpu().numpy().astype("float32")
    x = np.clip(x, -1.0, 1.0)
    return (x * 32767).astype("int16").tobytes(), m.sr


class Manejador(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        b = json.dumps({"ok": True, "cargado": _modelo is not None}).encode()
        self.send_response(200)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_POST(self):
        try:
            n = int(self.headers.get("content-length") or 0)
            d = json.loads(self.rfile.read(n) or b"{}")
            t0 = time.time()
            pcm, sr = hablar(str(d.get("texto", ""))[:600])
            log(f"Voz: {len(pcm) / 2 / sr:.1f} s de audio en {time.time() - t0:.1f} s")
            self.send_response(200)
            self.send_header("content-type", "application/octet-stream")
            self.send_header("x-sr", str(sr))
            self.send_header("content-length", str(len(pcm)))
            self.end_headers()
            self.wfile.write(pcm)
        except Exception as e:
            log("Error:", repr(e)[:300])
            b = json.dumps({"error": str(e)[:300]}).encode()
            self.send_response(500)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)


def prueba():
    import wave

    texto = "Hola, soy Cinnabot. Esta es mi voz nueva. ¿Repasamos el potencial de acción cardíaco?"
    t0 = time.time()
    pcm, sr = hablar(texto)
    # nombre nuevo cada vez (si la prueba anterior sigue abierta en el reproductor, Windows no deja reescribirla)
    ruta = os.path.join(RAIZ, f"voz-prueba-{time.strftime('%H%M%S')}.wav")
    for viejo in os.listdir(RAIZ):
        if viejo.startswith("voz-prueba") and viejo.endswith(".wav"):
            try:
                os.remove(os.path.join(RAIZ, viejo))
            except OSError:
                pass  # abierto en el reproductor: queda
    with wave.open(ruta, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm)
    log(f"Prueba lista: {len(pcm) / 2 / sr:.1f} s de audio en {time.time() - t0:.1f} s → {ruta}")
    if hasattr(os, "startfile"):
        os.startfile(ruta)  # se abre sola para escucharla


if __name__ == "__main__":
    if "--prueba" in sys.argv:
        prueba()
        sys.exit(0)
    srv = ThreadingHTTPServer(("127.0.0.1", PUERTO), Manejador)
    threading.Thread(target=modelo, daemon=True).start()
    log(f"Voz natural escuchando en http://127.0.0.1:{PUERTO}")
    srv.serve_forever()
