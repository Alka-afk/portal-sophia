"""
Servicio local de voz de Cinnabot (corre en el PC, usa la tarjeta de video).

  POST /escuchar       audio PCM 16 kHz mono (int16)        -> {"texto": "..."}       (Whisper en la GPU)
  POST /hablar         {"texto", "velocidad"}               -> PCM 48 kHz estéreo     (voz Piper local o Edge)
  POST /leer-archivo   bytes del archivo (X-Nombre: nombre)  -> {"texto", "paginas", "avisos"}
  GET  /salud                                               -> estado

Solo escucha en 127.0.0.1 (nadie de fuera puede usarlo).
"""
import base64
import io
import json
import os
import re
import sys
import threading
import time
import urllib.request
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
            if not linea or linea.startswith("#") or "=" not in linea:
                continue
            k, v = linea.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


cargar_env()
PUERTO = int(os.environ.get("SERVICIO_PUERTO", "5310"))
PORTAL = os.environ.get("PORTAL_URL", "https://sophii.netlify.app").rstrip("/")
CLAVE = os.environ.get("VOZ_CLAVE", "")
MODELO = os.environ.get("WHISPER_MODELO", "large-v3-turbo")
MOTOR = os.environ.get("VOZ_MOTOR", "edge").lower()
VOZ_PIPER = os.environ.get("VOZ_PIPER", "es_AR-daniela-high")
VOZ_EDGE = os.environ.get("VOZ_EDGE", "es-CL-CatalinaNeural")
CARPETA_VOCES = os.path.join(AQUI, "voces")
PISTA = os.environ.get(
    "WHISPER_PISTA",
    "Cinnabot. Conversación de estudio de medicina en español: fisiología, bioquímica, gastroinmunología, "
    "linfocitos, citoquinas, potasio, repolarización, electrocardiograma, apunte, cuaderno, biblioteca, lector.",
)


def log(*a):
    print(time.strftime("[%H:%M:%S]"), *a, flush=True)


# ---------------------------------------------------------------- GPU (Windows)
def preparar_cuda():
    """Los paquetes nvidia-* de pip traen las DLL de CUDA/cuDNN; Windows hay que decirle dónde están."""
    try:
        import nvidia  # noqa
    except Exception:
        return
    for base in list(getattr(sys.modules["nvidia"], "__path__", [])):
        for sub in os.listdir(base):
            for carpeta in ("bin", "lib"):
                d = os.path.join(base, sub, carpeta)
                if os.path.isdir(d):
                    os.environ["PATH"] = d + os.pathsep + os.environ.get("PATH", "")
                    if hasattr(os, "add_dll_directory"):
                        try:
                            os.add_dll_directory(d)
                        except Exception:
                            pass


preparar_cuda()
import numpy as np  # noqa: E402

# ---------------------------------------------------------------- escuchar (Whisper)
_whisper = None
_whisper_info = "sin cargar"
_whisper_lock = threading.Lock()
ALUCINACIONES = re.compile(
    r"^(gracias( por ver(lo)?)?|subt[ií]tulos.*|suscr[ií]bete.*|m[uú]sica|amara\.org.*|\[.*\]|\(.*\)|\.+|…)\.?$", re.I
)


def whisper():
    global _whisper, _whisper_info
    if _whisper is not None:
        return _whisper
    from faster_whisper import WhisperModel

    try:
        _whisper = WhisperModel(MODELO, device="cuda", compute_type="float16")
        _whisper_info = f"{MODELO} en la tarjeta de video"
        # calentar (la primera vez tarda)
        list(_whisper.transcribe(np.zeros(16000, dtype=np.float32), language="es")[0])
    except Exception as e:
        log("No pude usar la tarjeta de video para escuchar:", str(e)[:300])
        log("Uso el procesador (más lento). Revisa el LEEME si quieres usar la GPU.")
        _whisper = WhisperModel("small", device="cpu", compute_type="int8")
        _whisper_info = "small en el procesador (sin GPU)"
    log("Escucha lista:", _whisper_info)
    return _whisper


def escuchar(pcm: bytes) -> str:
    audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0
    if audio.size < 16000 * 0.3:
        return ""
    with _whisper_lock:
        segs, _ = whisper().transcribe(
            audio,
            language="es",
            beam_size=5,
            vad_filter=True,
            initial_prompt=PISTA,
            condition_on_previous_text=False,
            no_speech_threshold=0.6,
        )
        partes = [s.text.strip() for s in segs if s.no_speech_prob < 0.8]
    t = " ".join(p for p in partes if p).strip()
    if not t or ALUCINACIONES.match(t):
        return ""
    # con ruido, Whisper a veces "repite" la pista (que nombra a Cinnabot): eso no es alguien hablando
    n = re.sub(r"[^a-záéíóúñ ]", " ", t.lower()).split()
    pista = set(re.sub(r"[^a-záéíóúñ ]", " ", PISTA.lower()).split())
    if len(n) >= 4 and sum(w in pista for w in n) / len(n) > 0.8:
        log("(descarté un eco de la pista:", t, ")")
        return ""
    return t


# ---------------------------------------------------------------- hablar
_piper = None
_piper_lock = threading.Lock()


def descargar(url: str, destino: str):
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    tmp = destino + ".part"
    log("Descargando", os.path.basename(destino), "…")
    req = urllib.request.Request(url, headers={"User-Agent": "cinnabot-voz"})
    with urllib.request.urlopen(req, timeout=120) as r, open(tmp, "wb") as f:
        while True:
            b = r.read(1 << 20)
            if not b:
                break
            f.write(b)
    os.replace(tmp, destino)


def voz_piper():
    global _piper
    if _piper is not None:
        return _piper
    from piper import PiperVoice

    nombre = VOZ_PIPER
    loc, persona, calidad = nombre.split("-", 2)
    onnx = os.path.join(CARPETA_VOCES, nombre + ".onnx")
    base = f"https://huggingface.co/rhasspy/piper-voices/resolve/main/{loc.split('_')[0]}/{loc}/{persona}/{calidad}/{nombre}.onnx"
    if not os.path.exists(onnx):
        descargar(base, onnx)
    if not os.path.exists(onnx + ".json"):
        descargar(base + ".json", onnx + ".json")
    try:
        _piper = PiperVoice.load(onnx, use_cuda=os.environ.get("PIPER_GPU", "no") == "si")
    except TypeError:
        _piper = PiperVoice.load(onnx)
    log("Voz lista:", nombre)
    return _piper


def a_48k_estereo(x: np.ndarray, sr: int) -> bytes:
    """float32 mono -> int16 estéreo a 48 kHz (lo que pide Discord)."""
    if sr != 48000:
        try:
            import soxr

            x = soxr.resample(x, sr, 48000)
        except Exception:
            n = int(round(len(x) * 48000 / sr))
            x = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)
    x = np.clip(x, -1.0, 1.0)
    i16 = (x * 32767).astype(np.int16)
    return np.repeat(i16, 2).tobytes()


def hablar_piper(texto: str, velocidad: float) -> bytes:
    from piper import SynthesisConfig

    v = voz_piper()
    cfg = SynthesisConfig(length_scale=max(0.6, min(1.6, 1.0 / max(0.5, velocidad))))
    trozos, sr = [], v.config.sample_rate
    with _piper_lock:
        for ch in v.synthesize(texto, syn_config=cfg):
            sr = ch.sample_rate
            trozos.append(np.frombuffer(ch.audio_int16_bytes, dtype=np.int16))
    if not trozos:
        return b""
    x = np.concatenate(trozos).astype(np.float32) / 32768.0
    return a_48k_estereo(x, sr)


def hablar_edge(texto: str, velocidad: float) -> bytes:
    import asyncio

    import edge_tts
    import miniaudio

    async def bajar():
        pct = int(round((velocidad - 1.0) * 100))
        com = edge_tts.Communicate(texto, VOZ_EDGE, rate=f"{pct:+d}%")
        out = bytearray()
        async for m in com.stream():
            if m["type"] == "audio":
                out += m["data"]
        return bytes(out)

    mp3 = asyncio.run(bajar())
    dec = miniaudio.decode(mp3, output_format=miniaudio.SampleFormat.SIGNED16, nchannels=2, sample_rate=48000)
    return dec.samples.tobytes()


PAUSA_MS = int(os.environ.get("PAUSA_ENTRE_FRASES_MS", "90"))


def recortar_silencio(pcm: bytes) -> bytes:
    """Quita el silencio del principio y del final (las voces lo traen) y deja una pausa corta y pareja."""
    a = np.frombuffer(pcm, dtype=np.int16).reshape(-1, 2)
    if not len(a):
        return pcm
    fuerte = np.nonzero(np.abs(a[:, 0].astype(np.int32)) > 400)[0]
    if not len(fuerte):
        return b""
    ini = max(0, fuerte[0] - int(48000 * 0.02))
    fin = min(len(a), fuerte[-1] + int(48000 * 0.04))
    return a[ini:fin].tobytes() + bytes(int(48000 * PAUSA_MS / 1000) * 4)


# ---- voz natural (Chatterbox) en su propio proceso
CB_PUERTO = int(os.environ.get("CHATTERBOX_PUERTO", "5311"))
_cb_proc = None


def iniciar_chatterbox():
    """Arranca chatterbox_srv.py con su propio Python (servicio/.venv-cb), si está instalado."""
    global _cb_proc
    import subprocess

    win = os.path.join(AQUI, ".venv-cb", "Scripts", "python.exe")
    nix = os.path.join(AQUI, ".venv-cb", "bin", "python")
    py = win if os.path.exists(win) else nix if os.path.exists(nix) else ""
    if not py:
        log("⚠️  VOZ_MOTOR=chatterbox pero falta instalarla: abre instalar-voz-natural.bat. Mientras, uso Edge.")
        return
    os.makedirs(os.path.join(RAIZ, "logs"), exist_ok=True)
    salida = open(os.path.join(RAIZ, "logs", "voz-natural.log"), "a", encoding="utf-8")
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    _cb_proc = subprocess.Popen([py, os.path.join(AQUI, "chatterbox_srv.py")], cwd=RAIZ, stdout=salida, stderr=subprocess.STDOUT, creationflags=flags)
    import atexit

    atexit.register(lambda: _cb_proc and _cb_proc.poll() is None and _cb_proc.kill())
    log("Voz natural (Chatterbox) iniciándose…")


def hablar_chatterbox(texto: str) -> bytes:
    req = urllib.request.Request(
        f"http://127.0.0.1:{CB_PUERTO}/hablar", data=json.dumps({"texto": texto}).encode(), method="POST", headers={"content-type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        sr = int(r.headers.get("x-sr") or 24000)
        x = np.frombuffer(r.read(), dtype=np.int16).astype(np.float32) / 32768.0
    return a_48k_estereo(x, sr)


def hablar(texto: str, velocidad: float = 1.0) -> bytes:
    # «Sophia» se pronuncia «Sofía» (acento en la í); lo escrito no cambia
    texto = re.sub(r"\bSo(?:ph|f)[ií]a\b", "Sofía", texto)
    texto = texto.strip()
    if not texto:
        return b""
    if MOTOR == "chatterbox":
        try:
            return recortar_silencio(hablar_chatterbox(texto))
        except Exception as e:
            log("La voz natural no respondió (¿todavía cargando?), uso Edge:", str(e)[:160])
        try:
            return recortar_silencio(hablar_edge(texto, velocidad))
        except Exception:
            pass
    if MOTOR == "edge":
        try:
            return recortar_silencio(hablar_edge(texto, velocidad))
        except Exception as e:
            log("La voz de Edge falló, uso la local:", str(e)[:200])
    return recortar_silencio(hablar_piper(texto, velocidad))


# ---------------------------------------------------------------- leer archivos
def transcribir_portal(png: bytes, mime="image/png") -> str:
    if not CLAVE:
        raise RuntimeError("falta VOZ_CLAVE en el .env")
    body = json.dumps({"modo": "transcribir", "imagen": {"mime": mime, "data": base64.b64encode(png).decode()}}).encode()
    req = urllib.request.Request(
        PORTAL + "/api/voz", data=body, method="POST", headers={"content-type": "application/json", "x-voz-clave": CLAVE}
    )
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode()).get("texto", "")


def limpiar_html(t: str) -> str:
    t = re.sub(r"(?is)<(script|style).*?</\1>", " ", t)
    t = re.sub(r"(?i)<br\s*/?>|</(p|div|li|h\d|tr)>", "\n", t)
    t = re.sub(r"<[^>]+>", " ", t)
    import html

    return re.sub(r"[ \t]+", " ", html.unescape(t))


MAX_OCR = int(os.environ.get("MAX_PAGINAS_ESCANEADAS", "25"))


def leer_archivo(nombre: str, datos: bytes) -> dict:
    ext = (nombre.rsplit(".", 1)[-1] if "." in nombre else "").lower()
    avisos: list[str] = []
    if ext == "pdf" or datos[:5] == b"%PDF-":
        try:
            import pymupdf as fitz
        except ImportError:
            import fitz

        doc = fitz.open(stream=datos, filetype="pdf")
        paginas, ocr = [], 0
        for i, p in enumerate(doc):
            if i >= 400:
                avisos.append("Solo leí las primeras 400 páginas.")
                break
            t = p.get_text("text").strip()
            if len(t) < 40 and (p.get_images() or p.get_drawings()):
                if ocr < MAX_OCR:
                    try:
                        pix = p.get_pixmap(dpi=140)
                        t = transcribir_portal(pix.tobytes("png")).strip() or t
                        ocr += 1
                    except Exception as e:
                        avisos.append(f"No pude leer la página {i + 1} escaneada ({str(e)[:80]}).")
                elif ocr == MAX_OCR:
                    avisos.append(f"Tiene muchas páginas escaneadas: leí las primeras {MAX_OCR}.")
                    ocr += 1
            paginas.append(t)
        return {
            "texto": "\n\n".join(f"Página {n + 1}.\n{t}" if len(paginas) > 1 else t for n, t in enumerate(paginas) if t),
            "partes": paginas,  # una por página: el bot prepara y lee de a una
            "paginas": len(paginas),
            "avisos": avisos,
        }
    if ext == "docx":
        import docx

        d = docx.Document(io.BytesIO(datos))
        return {"texto": "\n".join(p.text for p in d.paragraphs if p.text.strip()), "paginas": 1, "avisos": avisos}
    if ext in ("png", "jpg", "jpeg", "webp") or datos[:4] in (b"\x89PNG", b"\xff\xd8\xff\xe0", b"\xff\xd8\xff\xe1", b"RIFF"):
        mime = "image/png" if datos[:4] == b"\x89PNG" else "image/webp" if datos[:4] == b"RIFF" else "image/jpeg"
        return {"texto": transcribir_portal(datos, mime), "paginas": 1, "avisos": avisos}
    if ext in ("html", "htm"):
        return {"texto": limpiar_html(datos.decode("utf-8", "replace")), "paginas": 1, "avisos": avisos}
    if ext in ("txt", "md", "csv", "json", ""):
        try:
            return {"texto": datos.decode("utf-8"), "paginas": 1, "avisos": avisos}
        except UnicodeDecodeError:
            return {"texto": datos.decode("latin-1"), "paginas": 1, "avisos": avisos}
    return {"texto": "", "paginas": 0, "avisos": [f"No sé leer archivos .{ext} (sí PDF, Word, imágenes y texto)."]}


# ---------------------------------------------------------------- servidor HTTP
class Manejador(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("content-type", "application/json; charset=utf-8")
        self.send_header("content-length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def _cuerpo(self) -> bytes:
        n = int(self.headers.get("content-length") or 0)
        return self.rfile.read(n) if n else b""

    def do_GET(self):
        if self.path.startswith("/salud"):
            return self._json({"ok": True, "escucha": _whisper_info, "voz": MOTOR + ":" + (VOZ_EDGE if MOTOR == "edge" else os.environ.get("VOZ_MUESTRA", "voz por defecto") if MOTOR == "chatterbox" else VOZ_PIPER)})
        self._json({"error": "no existe"}, 404)

    def do_POST(self):
        try:
            if self.path == "/escuchar":
                t0 = time.time()
                texto = escuchar(self._cuerpo())
                if texto:
                    log(f"Oí ({time.time() - t0:.1f}s): {texto}")
                return self._json({"texto": texto})
            if self.path == "/hablar":
                d = json.loads(self._cuerpo() or b"{}")
                pcm = hablar(str(d.get("texto", ""))[:1500], float(d.get("velocidad") or 1.0))
                self.send_response(200)
                self.send_header("content-type", "application/octet-stream")
                self.send_header("content-length", str(len(pcm)))
                self.end_headers()
                self.wfile.write(pcm)
                return
            if self.path == "/leer-archivo":
                from urllib.parse import unquote

                nombre = unquote(self.headers.get("x-nombre") or "archivo")
                r = leer_archivo(nombre, self._cuerpo())
                log(f"Leí «{nombre}»: {r['paginas']} pág., {len(r['texto'])} letras")
                return self._json(r)
            self._json({"error": "no existe"}, 404)
        except Exception as e:
            log("Error en", self.path, ":", repr(e)[:300])
            self._json({"error": str(e)[:300]}, 500)


def preparar():
    """Para el instalador: descarga los modelos y prueba la tarjeta de video."""
    whisper()
    voz_piper()  # también con Edge: es la voz de respaldo si se cae internet
    pcm = hablar("Hola, soy Cinnabot.")
    log(f"Prueba de voz: {len(pcm) / 192000:.1f} s de audio. Todo listo.")


def main():
    if "--preparar" in sys.argv:
        return preparar()
    log("Cinnabot voz: preparando (la primera vez descarga los modelos, puede tardar unos minutos)…")
    srv = ThreadingHTTPServer(("127.0.0.1", PUERTO), Manejador)
    threading.Thread(target=whisper, daemon=True).start()
    threading.Thread(target=lambda: MOTOR in ("edge", "chatterbox") or voz_piper(), daemon=True).start()
    if MOTOR == "chatterbox":
        iniciar_chatterbox()
    log(f"Servicio de voz escuchando en http://127.0.0.1:{PUERTO}")
    srv.serve_forever()


if __name__ == "__main__":
    main()
