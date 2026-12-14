# VOICEVOX エンジン(127.0.0.1:50021)で読み上げ文を録音する。既にある文は作り直さない
# 使い方: python3 scripts/gen-voice.py <speaker id> <出力dir> <lines.json>
import json, urllib.request, urllib.parse, subprocess, sys, os, hashlib, wave, io
H = 'http://127.0.0.1:50021'
op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
sp = int(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
lines = json.load(open(sys.argv[3] if len(sys.argv) > 3 else '/tmp/lines.json'))
mp = f'{out}/meta.json'
old = json.load(open(mp)) if os.path.exists(mp) else {}
meta = {}
for text, reading in lines:
    reading = reading.replace('こしはば', 'コシハバ')
    key = hashlib.sha1(text.encode()).hexdigest()[:10]
    # 読み（READINGS）が変わった文は作り直す。読みを記録する前の録音は「反対」の読み修正分だけ作り直す
    same = text in old and (old[text].get('r') == reading or ('r' not in old[text] and 'はんたい' not in reading))
    if same and os.path.exists(f'{out}/{key}.m4a'):
        meta[text] = old[text]; continue
    r = op.open(urllib.request.Request(f'{H}/audio_query?' + urllib.parse.urlencode({'text': reading, 'speaker': sp}), method='POST'))
    a = json.loads(r.read()); a.update(speedScale=0.95, pauseLengthScale=1.2, prePhonemeLength=0.05, postPhonemeLength=0.1, outputSamplingRate=24000, outputStereo=False)
    w = op.open(urllib.request.Request(f'{H}/synthesis?speaker={sp}', data=json.dumps(a).encode(), headers={'Content-Type': 'application/json'}, method='POST')).read()
    with wave.open(io.BytesIO(w)) as wf: dur = wf.getnframes() / wf.getframerate()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '-', '-c:a', 'aac', '-b:a', '48k', f'{out}/{key}.m4a'], input=w, check=True)
    meta[text] = {'f': key, 'ms': int(dur * 1000), 'kana': a['kana'], 'r': reading}
json.dump(meta, open(mp, 'w'), ensure_ascii=False, indent=0)
print(len(meta))
