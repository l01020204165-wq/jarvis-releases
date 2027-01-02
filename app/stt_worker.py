# 이든 음성 인식 일꾼(PC 안에서만 동작): 폰이 녹음해 보낸 소리를 글자로 바꿉니다.
# - 인터넷으로 모델을 받지 않습니다. 이미 PC에 있는 faster-whisper 모델만 씁니다(local_files_only).
# - stt.js 가 줄 단위 JSON 으로 일을 시킵니다: {"id":1,"path":"...음성파일"} -> {"id":1,"text":"..."}
import json
import os
import sys


def out(o):
    sys.stdout.write(json.dumps(o, ensure_ascii=False) + "\n")
    sys.stdout.flush()


NAME = os.environ.get("JARVIS_STT_MODEL", "small")
PROMPT = "이든, 일정, 메일, 사무실, 브리핑, 회의록, 엑셀, 파워포인트, 보고서."

# Ollama 가 설치돼 있으면 그 안의 GPU 라이브러리를 빌려 씀 (없으면 지금처럼 CPU 로 인식)
CUDA = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Programs", "Ollama", "lib", "ollama", "cuda_v12")
if os.path.isfile(os.path.join(CUDA, "cublas64_12.dll")):
    os.environ["PATH"] = os.environ.get("PATH", "") + os.pathsep + CUDA

try:
    import numpy as np
    from faster_whisper import WhisperModel
except Exception as e:  # 모듈이 없으면 조용히 '사용 불가'로 알림
    out({"fatal": "faster_whisper 없음: " + str(e)[:150]})
    sys.exit(1)

model = None
dev = "cpu"
err = ""


def load(devices):
    global model, dev, err
    for d, ct in devices:
        try:
            m = WhisperModel(NAME, device=d, compute_type=ct, local_files_only=True)
            # 모델은 열려도 GPU 라이브러리가 없으면 실제 인식에서 실패하므로, 빈 소리로 한 번 돌려 확인
            list(m.transcribe(np.zeros(16000, dtype=np.float32), language="ko", beam_size=1)[0])
            model = m
            dev = d
            return True
        except Exception as e:  # 다음 장치로
            err = str(e)[:150]
    return False


if not load([("cuda", "float16"), ("cpu", "int8")]):
    out({"fatal": "모델을 열지 못했습니다: " + err})
    sys.exit(1)
out({"ready": True, "device": dev})


def run(path):
    segs, _info = model.transcribe(
        path,
        language="ko",
        beam_size=1,
        vad_filter=True,
        condition_on_previous_text=False,
        initial_prompt=PROMPT,
        no_speech_threshold=0.6,
    )
    return " ".join(s.text.strip() for s in segs if s.no_speech_prob < 0.6).strip()


for line in sys.stdin:
    req = {}
    try:
        req = json.loads(line)
        try:
            text = run(req["path"])
        except Exception as e:
            if dev == "cuda":  # GPU 쪽 문제면 CPU 로 바꿔 한 번 더
                load([("cpu", "int8")])
                text = run(req["path"])
            else:
                raise e
        out({"id": req.get("id"), "text": text})
    except Exception as e:
        out({"id": req.get("id"), "error": str(e)[:200]})
