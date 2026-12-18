# -*- coding: utf-8 -*-
"""单题试听合成：id=1052 / 线上id=601001002
文本：刚正不阿的阿[breath]<strong>读什么</strong>？（teacher_question，中文 0.85 速）
"""
import sys, os, time, subprocess
sys.path.insert(0, os.path.join(r'F:/Build/cosyvoice-runtime', 'third_party/Matcha-TTS'))
sys.path.insert(0, r'F:/Build/cosyvoice-runtime')

import torch, soundfile as sf
import torchaudio
_orig_load = torchaudio.load
def _load_compat(*a, **kw):
    kw.pop('backend', None)
    try:
        return _orig_load(*a, **kw)
    except Exception:
        path = a[0]
        data, sr = sf.read(path, dtype='float32', always_2d=True)
        return torch.from_numpy(data.T), sr
torchaudio.load = _load_compat
from cosyvoice.cli.cosyvoice import CosyVoice2

MODEL_DIR = r'F:/Build/models/CosyVoice2-0.5B'
OUT_DIR = r'F:/Build/跳跃答题体感游戏_v1.16_交付包/wittybird/tools/tts-samples/cosyvoice/questions'
REF_WAV = r'F:/Build/跳跃答题体感游戏_v1.16_交付包/wittybird/tools/tts-samples/cosyvoice/_qa_tmp/Z5_ref_clean.wav'
PROMPT_TEXT = '改良蒸汽机的是谁？水蒸气直接变成冰叫什么？「崭新」的反义词是什么？'
FF = r'C:/Users/Nicholas/.workbuddy/binaries/python/envs/default/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'

SPEED = 0.85
QID = '试听_601001002_定位版'
TEXT = '词语中[breath]第4个字<strong>读什么</strong>？'

t0 = time.time()
print('loading model...', flush=True)
model = CosyVoice2(MODEL_DIR, load_jit=False, load_trt=False, fp16=False)
sr = model.sample_rate
print(f'model loaded in {time.time()-t0:.0f}s', flush=True)

pieces = []
for j in model.inference_zero_shot(TEXT, PROMPT_TEXT, REF_WAV, speed=SPEED):
    pieces.append(j['tts_speech'])
speech = torch.cat(pieces, dim=1)
raw = os.path.join(OUT_DIR, f'{QID}.wav')
sf.write(raw, speech.squeeze(0).numpy(), sr)
mp3 = os.path.join(OUT_DIR, f'{QID}.mp3')
subprocess.run([FF, '-y', '-loglevel', 'error', '-i', raw, '-b:a', '96k', mp3], check=True)
os.remove(raw)
print(f'{QID}.mp3 ({speech.shape[1]/sr:.1f}s)', flush=True)
print('DONE', flush=True)
