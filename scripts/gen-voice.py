import json, urllib.request, urllib.parse, subprocess, sys, os, hashlib, wave, io
H='http://127.0.0.1:50021'
op=urllib.request.build_opener(urllib.request.ProxyHandler({}))
sp=int(sys.argv[1]); out=sys.argv[2]; os.makedirs(out,exist_ok=True)
lines=json.load(open(sys.argv[3] if len(sys.argv)>3 else '/tmp/lines.json'))
meta={}
for text,reading in lines:
    reading=reading.replace('こしはば','コシハバ')
    key=hashlib.sha1(text.encode()).hexdigest()[:10]
    r=op.open(urllib.request.Request(f'{H}/audio_query?'+urllib.parse.urlencode({'text':reading,'speaker':sp}),method='POST'))
    a=json.loads(r.read()); a['speedScale']=0.95; a['pauseLengthScale']=1.2; a['prePhonemeLength']=0.05; a['postPhonemeLength']=0.1; a['outputSamplingRate']=24000; a['outputStereo']=False
    w=op.open(urllib.request.Request(f'{H}/synthesis?speaker={sp}',data=json.dumps(a).encode(),headers={'Content-Type':'application/json'},method='POST')).read()
    with wave.open(io.BytesIO(w)) as wf: dur=wf.getnframes()/wf.getframerate()
    subprocess.run(['ffmpeg','-v','error','-y','-i','-','-c:a','aac','-b:a','48k',f'{out}/{key}.m4a'],input=w,check=True)
    meta[text]={'f':key,'ms':int(dur*1000),'kana':a['kana']}
json.dump(meta,open(f'{out}/meta.json','w'),ensure_ascii=False,indent=0)
print(len(meta))
