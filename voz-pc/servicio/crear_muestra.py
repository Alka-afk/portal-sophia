"""
Crea muestra.wav (≈12 s de una voz de mujer de Edge) para que Chatterbox hable con ese timbre,
y deja VOZ_MUESTRA=muestra.wav en el .env.   Uso: python crear_muestra.py [voz-de-edge]
"""
import asyncio
import os
import re
import sys
import wave

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
VOZ = sys.argv[1] if len(sys.argv) > 1 else "es-CL-CatalinaNeural"
TEXTO = (
    "Hola, soy Cinnabot. Hoy vamos a repasar juntas el potencial de acción del corazón. "
    "Primero entra el sodio y la célula se despolariza; después viene la meseta, con la entrada de calcio, "
    "y al final sale el potasio. ¿Te parece si lo vemos con calma, paso a paso?"
)


async def bajar() -> bytes:
    import edge_tts

    out = bytearray()
    async for m in edge_tts.Communicate(TEXTO, VOZ).stream():
        if m["type"] == "audio":
            out += m["data"]
    return bytes(out)


def main():
    import miniaudio

    mp3 = asyncio.run(bajar())
    dec = miniaudio.decode(mp3, output_format=miniaudio.SampleFormat.SIGNED16, nchannels=1, sample_rate=24000)
    ruta = os.path.join(RAIZ, "muestra.wav")
    with wave.open(ruta, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(24000)
        w.writeframes(dec.samples.tobytes())
    # .env: VOZ_MUESTRA=muestra.wav
    env = os.path.join(RAIZ, ".env")
    txt = open(env, encoding="utf-8-sig").read() if os.path.exists(env) else ""
    if re.search(r"^VOZ_MUESTRA=.*$", txt, re.M):
        txt = re.sub(r"^VOZ_MUESTRA=.*$", "VOZ_MUESTRA=muestra.wav", txt, flags=re.M)
    else:
        txt = txt.rstrip("\r\n") + "\nVOZ_MUESTRA=muestra.wav\n"
    open(env, "w", encoding="utf-8").write(txt)
    print(f"Listo: muestra.wav con la voz {VOZ} ({dec.num_frames / 24000:.1f} s). VOZ_MUESTRA=muestra.wav en el .env")


if __name__ == "__main__":
    main()
