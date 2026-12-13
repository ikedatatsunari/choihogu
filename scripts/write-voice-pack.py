# meta.json と m4a から assets/voice/<name>/ と src/lib/voice-pack-<name>.ts を作る
import json, shutil, sys, os
src, name, const = sys.argv[1], sys.argv[2], sys.argv[3]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
meta = json.load(open(f'{src}/meta.json'))
dst = f'{root}/assets/voice/{name}'
shutil.rmtree(dst, ignore_errors=True); os.makedirs(dst)
lines = ['// 自動生成（scripts/write-voice-pack.py）。クレジットは voice-packs.ts', '', f'export const {const}: Record<string, {{ s: number; ms: number }}> = {{']
for text, v in meta.items():
    shutil.copy(f'{src}/{v["f"]}.m4a', f'{dst}/{v["f"]}.m4a')
    lines.append(f'  {json.dumps(text, ensure_ascii=False)}: {{ s: require(\'../../assets/voice/{name}/{v["f"]}.m4a\'), ms: {v["ms"]} }},')
lines.append('};')
open(f'{root}/src/lib/voice-pack-{name}.ts', 'w').write('\n'.join(lines) + '\n')
print(len(meta))
