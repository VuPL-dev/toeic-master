import io
import threading
from collections import OrderedDict

import numpy as np
import soundfile as sf
import torch
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel

from kokoro import KPipeline

app = FastAPI(title="TOEIC Master - Kokoro-82M Japanese-Timbre English TTS")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
SAMPLE_RATE = 24000
GEN_LOCK = threading.Lock()
AUDIO_CACHE: OrderedDict[tuple[str, str], tuple[bytes, str]] = OrderedDict()
MAX_CACHE = 200

print(f"[Kokoro-82M] Loading model on device: {DEVICE} ...")
pipe_us = KPipeline(lang_code="a", device=DEVICE)
print("[Kokoro-82M] Model loaded and ready!")

# Pre-load blended voice tensors for 'gentle' and 'energetic'
v_tebu = pipe_us.load_voice("jf_tebukuro")
v_bella = pipe_us.load_voice("af_bella")
v_alpha = pipe_us.load_voice("jf_alpha")
v_sarah = pipe_us.load_voice("af_sarah")
VOICE_GENTLE = 0.55 * v_alpha + 0.45 * v_sarah
VOICE_ENERGETIC = 0.65 * v_tebu + 0.35 * v_bella
v_heart = pipe_us.load_voice("af_heart")
VOICE_PLAYFUL = 0.5 * v_heart + 0.3 * v_tebu + 0.2 * v_sarah  # soft, bright, playful

PRESET_VOICES = {
    "cool": {"voice": "jf_alpha", "label": "jf_alpha", "speed": 0.92},
    "oneesan": {"voice": "jf_gongitsune", "label": "jf_gongitsune", "speed": 0.93},
    "playful": {"voice": VOICE_PLAYFUL, "label": "af_heart+jf_tebukuro+af_sarah", "speed": 1.0},
    "gentle": {"voice": VOICE_GENTLE, "label": "jf_alpha+af_sarah", "speed": 0.93},
    "energetic": {"voice": VOICE_ENERGETIC, "label": "jf_tebukuro+af_bella", "speed": 1.08},
}

SAMPLE_TEXTS = {
    "cool": "Did you really think you could break me? Let us begin.",
    "oneesan": "Take your time. Tell me, what is on your mind today?",
    "playful": "Hehe, ready to practice English with me? It will be fun, I promise!",
    "gentle": "Hi there, I am Master. How are you feeling today?",
    "energetic": "Awesome! You are doing great, let us keep going!",
}


def generate_kokoro(text: str, preset_id: str) -> tuple[bytes, str]:
    key = (preset_id, text)
    if key in AUDIO_CACHE:
        AUDIO_CACHE.move_to_end(key)
        return AUDIO_CACHE[key]

    cfg = PRESET_VOICES.get("playful" if preset_id == "loli" else preset_id, PRESET_VOICES["cool"])

    with GEN_LOCK:
        if key in AUDIO_CACHE:
            AUDIO_CACHE.move_to_end(key)
            return AUDIO_CACHE[key]

        chunks = []
        for _, _, audio in pipe_us(text, voice=cfg["voice"], speed=cfg["speed"]):
            if audio is not None:
                chunks.append(audio.cpu().numpy() if torch.is_tensor(audio) else np.asarray(audio))

        if not chunks:
            raise RuntimeError("Empty audio generated")

        full_audio = np.concatenate(chunks)
        buf = io.BytesIO()
        sf.write(buf, full_audio, SAMPLE_RATE, format="WAV")
        result = (buf.getvalue(), "audio/wav")

        AUDIO_CACHE[key] = result
        if len(AUDIO_CACHE) > MAX_CACHE:
            AUDIO_CACHE.popitem(last=False)

        return result


print("[Kokoro-82M] Pre-warming all 5 Japanese-timbre English presets...")
for pid, stext in SAMPLE_TEXTS.items():
    try:
        generate_kokoro(stext, pid)
    except Exception as exc:
        print(f"[Warmup] {pid} skipped: {exc}")
print("[TTS Server] Ready!")


class TTSRequest(BaseModel):
    text: str
    presetId: str = "cool"


@app.get("/health")
def health():
    return {
        "ok": True,
        "model": "kokoro-82m-japanese-timbre",
        "device": DEVICE,
        "voices": {k: v["label"] for k, v in PRESET_VOICES.items()},
        "cached_items": len(AUDIO_CACHE),
    }


@app.post("/tts")
def synthesize(req: TTSRequest):
    clean = req.text.strip()
    if not clean:
        raise HTTPException(status_code=400, detail="Missing text")
    raw_bytes, mime = generate_kokoro(clean, req.presetId)
    return Response(content=raw_bytes, media_type=mime)
