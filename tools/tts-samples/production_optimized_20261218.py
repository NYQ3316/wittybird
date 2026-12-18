# -*- coding: utf-8 -*-
"""题音连续生产：只复用同文本、同语气、同音色、同语速的可读音频。"""
import csv, hashlib, io, json, os, re, shutil, subprocess, sys, time, traceback
from collections import defaultdict, Counter
from pathlib import Path

ROOT = Path('F:/Build/跳跃答题体感游戏_v1.16_交付包')
CSV = ROOT / 'wittybird/tools/tts-samples/题库朗读转译对照表_v6.csv'
BASE = ROOT / 'wittybird/tools/tts-samples/cosyvoice'
OUT = ROOT / 'output/题音生产_优化续跑_20261218'
RUNTIME = 'F:/Build/cosyvoice-runtime'
FF = 'C:/Users/Nicholas/.workbuddy/binaries/python/envs/default/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'
MODEL = 'F:/Build/models/CosyVoice2-0.5B'
sys.path.insert(0, RUNTIME + '/third_party/Matcha-TTS')
sys.path.insert(0, RUNTIME)
import torch, soundfile as sf, torchaudio
original_load = torchaudio.load
def compat(*args, **kwargs):
    kwargs.pop('backend', None)
    try:
        return original_load(*args, **kwargs)
    except Exception:
        data, sr = sf.read(args[0], dtype='float32', always_2d=True)
        return torch.from_numpy(data.T), sr
torchaudio.load = compat
from cosyvoice.cli.cosyvoice import CosyVoice2

raw = CSV.read_bytes()
csv_hash = hashlib.sha256(raw).hexdigest()
rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'), newline='')))
groups = defaultdict(list)
for r in rows:
    if r['线上id'].strip(): groups[r['线上id'].strip()].append(r)
units = {}
for oid, group in groups.items():
    if not re.fullmatch(r'\d+', oid): continue
    if len({(r['原题目'], r['朗读转译文本'], r['语气配置']) for r in group}) != 1: continue
    row = group[0]
    text = row['朗读转译文本'].strip()
    if row['语音状态'] not in ('待重录', '待制作') or not text: continue
    clean = re.sub(r'</?strong>|\[breath\]', '', text)
    is_en = bool(clean) and clean.isascii()
    voice, speed = ('Ava', 0.78) if is_en else ('Z5', 0.85)
    units[oid] = (row, text, voice, speed)

OUT.mkdir(exist_ok=True)
log = OUT / '生产记录.jsonl'
def record(item):
    with log.open('a', encoding='utf-8') as f:
        f.write(json.dumps(item, ensure_ascii=False) + '\n')
        f.flush()
    print(json.dumps(item, ensure_ascii=False), flush=True)
def valid(path):
    try:
        info = sf.info(str(path))
        return info.duration if info.frames > 0 and info.samplerate > 0 and path.stat().st_size > 0 else 0
    except Exception:
        return 0

def key(text, tone, voice, speed): return (text, tone, voice, speed)
# 只接收有完整成功日志、原始题库哈希和可解码音频的产物。
completed = set()
cache = {}
for folder, logfile in [
    ('题音试产_完整有几画_20261218', '试产记录.jsonl'),
    ('题音生产_单字笔画补批_20261218', '试产记录.jsonl'),
    ('题音生产_中文首批_20261218', '试产记录.jsonl'),
    ('题音生产_连续输出_20261218', '试产记录.jsonl'),
    ('题音生产_优化续跑_20261218', '生产记录.jsonl'),
]:
    lp = ROOT / 'output' / folder / logfile
    if not lp.exists(): continue
    with lp.open(encoding='utf-8') as f:
        for line in f:
            try: rec = json.loads(line)
            except json.JSONDecodeError: continue
            if rec.get('status') not in ('generated_unverified', 'reused_unverified'): continue
            oid = str(rec.get('id', ''))
            if oid not in units or rec.get('csv_sha256') != csv_hash: continue
            row, text, voice, speed = units[oid]
            if (rec.get('text'), rec.get('voice'), rec.get('speed')) != (text, voice, speed): continue
            path = ROOT / 'output' / folder / ('Q' + oid + '.ogg')
            if not valid(path): continue
            completed.add(oid)
            cache.setdefault(key(text, row['语气配置'], voice, speed), path)

pending = [(oid, *unit) for oid, unit in units.items() if oid not in completed]
counts = Counter(key(text, row['语气配置'], voice, speed) for oid,row,text,voice,speed in pending)
print('PLAN', json.dumps({'eligible':len(units),'verified_existing':len(completed),'pending':len(pending),'pending_distinct':len(counts),'cached_keys':len(cache),'csv_sha256':csv_hash,'cuda':torch.cuda.is_available()},ensure_ascii=False),flush=True)
if not pending: sys.exit(0)
model = CosyVoice2(MODEL, load_jit=False, load_trt=False, fp16=False)
prompts = {'Z5':'改良蒸汽机的是谁？水蒸气直接变成冰叫什么？「崭新」的反义词是什么？', 'Ava':'How do you spell the word apple? Apple is a kind of fruit. I like to eat apples every day.'}
refs = {'Z5':str(BASE / '_qa_tmp/Z5_ref_clean.wav'), 'Ava':str(BASE / 'host_ref/en_ref_Ava.wav')}
for voice in ('Z5', 'Ava'):
    normalized = model.frontend.text_normalize(prompts[voice], split=False)
    model.add_zero_shot_spk(normalized, refs[voice], 'cached_' + voice)
print('REFERENCE_CACHE_READY', flush=True)
for index, (oid, row, text, voice, speed) in enumerate(pending, 1):
    wav, ogg = OUT / ('Q' + oid + '.wav'), OUT / ('Q' + oid + '.ogg')
    rec = {'index':index,'total':len(pending),'id':oid,'text':text,'tone':row['语气配置'],'voice_status':row['语音状态'],'grade':row['grade'],'voice':voice,'speed':speed,'csv_sha256':csv_hash,'ogg':str(ogg),'asr':'pending'}
    k = key(text, row['语气配置'], voice, speed)
    started = time.monotonic()
    try:
        if wav.exists() or ogg.exists():
            raise FileExistsError('未记录或未核验的同名文件，保留并跳过')
        if k in cache:
            with cache[k].open('rb') as src, ogg.open('xb') as dst: shutil.copyfileobj(src,dst)
            status = 'reused_unverified'
            rec['reused_from'] = str(cache[k])
        else:
            pieces = [x['tts_speech'] for x in model.inference_zero_shot(text, prompts[voice], refs[voice], zero_shot_spk_id='cached_'+voice, speed=speed)]
            if not pieces: raise ValueError('模型没有返回音频')
            speech = torch.cat(pieces, dim=1).squeeze(0).detach().cpu().numpy()
            with wav.open('xb') as f: sf.write(f, speech, model.sample_rate, format='WAV')
            subprocess.run([FF,'-n','-loglevel','error','-i',str(wav),'-c:a','libvorbis','-q:a','4',str(ogg)],check=True,timeout=120)
            status = 'generated_unverified'
        duration = valid(ogg)
        if not duration: raise ValueError('音频为空或无法读取')
        cache[k] = ogg
        rec.update(status=status,duration_seconds=round(duration,3),exceeds_6_seconds=duration>6,ogg_bytes=ogg.stat().st_size,elapsed_seconds=round(time.monotonic()-started,2))
        record(rec)
    except Exception as exc:
        rec.update(status='failed',error=repr(exc),elapsed_seconds=round(time.monotonic()-started,2))
        record(rec)
        traceback.print_exc()
print('RUN_COMPLETE: 音频均为待核验，正式文件未覆盖',flush=True)
