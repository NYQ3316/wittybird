# -*- coding: utf-8 -*-
import csv, hashlib, json, os, re, sys, time, subprocess, traceback
from pathlib import Path
from collections import defaultdict

ROOT = Path('F:/Build/跳跃答题体感游戏_v1.16_交付包')
CSV = ROOT / 'wittybird/tools/tts-samples/题库朗读转译对照表_v6.csv'
BASE = ROOT / 'wittybird/tools/tts-samples/cosyvoice'
OUT = ROOT / 'output/题音生产_连续输出_20261218'
PREVIOUS = ROOT / 'output/题音试产_完整有几画_20261218'
FF = 'C:/Users/Nicholas/.workbuddy/binaries/python/envs/default/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'
RUNTIME = 'F:/Build/cosyvoice-runtime'
sys.path.insert(0, RUNTIME + '/third_party/Matcha-TTS')
sys.path.insert(0, RUNTIME)
import torch, soundfile as sf, torchaudio
_orig_load = torchaudio.load
def compat(*args, **kwargs):
    kwargs.pop('backend', None)
    try:
        return _orig_load(*args, **kwargs)
    except Exception:
        data, sr = sf.read(args[0], dtype='float32', always_2d=True)
        return torch.from_numpy(data.T), sr
torchaudio.load = compat
from cosyvoice.cli.cosyvoice import CosyVoice2

raw = CSV.read_bytes()
hashval = hashlib.sha256(raw).hexdigest()
rows = list(csv.DictReader(raw.decode('utf-8-sig').splitlines()))
by_id = defaultdict(list)
for r in rows:
    if r['线上id'].strip():
        by_id[r['线上id'].strip()].append(r)
selected = []
for oid, group in by_id.items():
    if not re.fullmatch(r'\d+', oid):
        continue
    if len({(r['原题目'], r['朗读转译文本'], r['语气配置']) for r in group}) != 1:
        continue
    r = group[0]
    text = r['朗读转译文本'].strip()
    clean = re.sub(r'</?strong>|\[breath\]', '', text)
    if r['语音状态'] not in ('待重录', '待制作') or not clean:
        continue
    if (ROOT / 'output/题音生产_中文首批_20261218' / ('Q' + oid + '.ogg')).exists() or (PREVIOUS / ('Q' + oid + '.ogg')).exists() or (ROOT / 'output/题音生产_单字笔画补批_20261218' / ('Q' + oid + '.ogg')).exists():
        continue
    selected.append((oid, r, text))
if not selected:
    print('No further candidates', flush=True)
    sys.exit(2)
OUT.mkdir(exist_ok=True)
log = OUT / '试产记录.jsonl'
def record(obj):
    with log.open('a', encoding='utf-8') as f:
        f.write(json.dumps(obj, ensure_ascii=False) + '\n')
        f.flush()
    print(json.dumps(obj, ensure_ascii=False), flush=True)

print('Pilot candidates:', len(selected), 'CSV SHA256:', hashval, 'CUDA:', torch.cuda.is_available(), flush=True)
print('Loading model...', flush=True)
model = CosyVoice2('F:/Build/models/CosyVoice2-0.5B', load_jit=False, load_trt=False, fp16=False)
prompt = '改良蒸汽机的是谁？水蒸气直接变成冰叫什么？「崭新」的反义词是什么？'
ref = str(BASE / '_qa_tmp/Z5_ref_clean.wav')
for index, (oid, row, text) in enumerate(selected, 1):
    wav = OUT / ('Q' + oid + '.wav')
    ogg = OUT / ('Q' + oid + '.ogg')
    clean = re.sub(r'</?strong>|\[breath\]', '', text)
    english = bool(clean) and clean.isascii()
    use_speed = 0.78 if english else 0.85
    use_prompt = 'How do you spell the word apple? Apple is a kind of fruit. I like to eat apples every day.' if english else prompt
    use_ref = str(BASE / 'host_ref/en_ref_Ava.wav') if english else ref
    entry = {'index': index, 'id': oid, 'text': text, 'grade': row['grade'], 'voice_status': row['语音状态'], 'voice': 'Ava' if english else 'Z5', 'speed': use_speed, 'csv_sha256': hashval, 'wav': str(wav), 'ogg': str(ogg), 'asr': 'pending', 'status': 'started'}
    if wav.exists() or ogg.exists():
        entry.update(status='stopped_existing_file', error='Output already exists; refusing overwrite')
        record(entry)
        sys.exit(3)
    record(entry)
    started = time.monotonic()
    try:
        pieces = [x['tts_speech'] for x in model.inference_zero_shot(text, use_prompt, use_ref, speed=use_speed)]
        if not pieces:
            raise ValueError('Model returned no audio')
        speech = torch.cat(pieces, dim=1).squeeze(0).detach().cpu().numpy()
        sf.write(str(wav), speech, model.sample_rate)
        subprocess.run([FF, '-n', '-loglevel', 'error', '-i', str(wav), '-c:a', 'libvorbis', '-q:a', '4', str(ogg)], check=True, timeout=120)
        info = sf.info(str(ogg))
        if info.frames <= 0 or info.samplerate <= 0 or ogg.stat().st_size <= 0:
            raise ValueError('Invalid or empty encoded audio')
        entry.update(status='generated_unverified', duration_seconds=round(info.duration, 3), exceeds_6_seconds=info.duration > 6, ogg_bytes=ogg.stat().st_size, wav_bytes=wav.stat().st_size, elapsed_seconds=round(time.monotonic()-started, 1))
        record(entry)
    except Exception as e:
        entry.update(status='failed', error=repr(e), elapsed_seconds=round(time.monotonic()-started, 1))
        record(entry)
        traceback.print_exc()
        sys.exit(1)
print('PILOT COMPLETE: all outputs require listening and ASR verification; formal audio unchanged.', flush=True)
