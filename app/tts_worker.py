# 이든 목소리 일꾼(PC 안에서만 동작): 글을 받아 Supertonic 목소리로 wav 파일을 만듭니다.
# - 인터넷으로 모델을 받지 않습니다(이미 받아 둔 것만 사용).
# - tts.js 가 줄 단위 JSON 으로 일을 시킵니다: {"id":1,"text":"...","path":"...wav"} -> {"id":1,"ok":true}
import json
import os
import re
import sys


def out(o):
    sys.stdout.write(json.dumps(o, ensure_ascii=False) + "\n")
    sys.stdout.flush()


VOICE = os.environ.get("JARVIS_TTS_VOICE", "M2")

try:
    import soundfile as sf
    from supertonic import TTS

    # 스레드를 모두 쓰면 다른 프로그램이 도는 PC에서 3~5배 느려져서 3개로 제한
    tts = TTS(auto_download=False, intra_op_num_threads=3, inter_op_num_threads=1)
    style = tts.get_voice_style(VOICE)
except Exception as e:
    out({"fatal": "목소리 모델을 열지 못했습니다: " + str(e)[:150]})
    sys.exit(1)
out({"ready": True, "voice": VOICE})

DROP = re.compile(r"[^0-9A-Za-z\uac00-\ud7a3\u3131-\u318e\s.,!?~:;()'\"%\-+/·…]")

for line in sys.stdin:
    req = {}
    try:
        req = json.loads(line)
        text = " ".join(DROP.sub(" ", str(req.get("text", ""))).split())
        if not text:
            out({"id": req.get("id"), "error": "읽을 글이 없습니다."})
            continue
        wav, _ = tts.synthesize(text, voice_style=style, lang="ko", speed=1.05, total_steps=8)
        sf.write(req["path"], wav.squeeze(), tts.sample_rate, subtype="PCM_16")
        out({"id": req.get("id"), "ok": True})
    except Exception as e:
        out({"id": req.get("id"), "error": str(e)[:200]})
