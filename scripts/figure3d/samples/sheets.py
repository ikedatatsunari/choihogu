import json, os, subprocess
from PIL import Image, ImageDraw, ImageFont
O='/mnt/project-files/choihogu/realistic-figure/trainer/'; os.makedirs(O,exist_ok=True); D='/home/claude/lab/fin/'
src=open('/home/claude/out/screens.py').read().split("if __name__")[0]
FP=[p for p in subprocess.run(['fc-list',':family=IPAPGothic','file'],capture_output=True,text=True).stdout.replace(':','').split() if p][0]; ft=lambda s: ImageFont.truetype(FP,s); BG='#F2F8F5'
NAME={'A':'A：前髪なし・すっきり','B':'B：前髪あり・やわらかい','C':'C：黒髪・日焼け肌','old':'いまの人物'}
def sheet(path,cells,cols,cw,ch,heads=None,rows=None):
    r=-(-len(cells)//cols); top=90 if heads else 0; cap=46 if rows else 0; ih=ch; ch=ch+cap; S=Image.new('RGB',(cw*cols,ch*r+top),BG); d=ImageDraw.Draw(S)
    for i,h in enumerate(heads or []): d.text((cw*i+cw//2,48),h,font=ft(34),fill='#1E2D29',anchor='mm')
    for i,c in enumerate(cells):
        x,y=cw*(i%cols),top+ch*(i//cols); S.paste(c.resize((cw,ih),Image.LANCZOS),(x,y))
        if rows and rows[i]: d.text((x+cw//2,y+ch-22),rows[i],font=ft(26),fill='#1E2D29',anchor='mm')
    S.save(O+path)
op=lambda n: Image.open(D+n+'.png').convert('RGB'); W='ABC'
def face(n): i=op(n); w,h=i.size; return i.crop((round(w*.1),round(h*.11),round(w*.9),round(h*.62)))
sheet('1-faces.png',[face(f'{w}_face_{n}') for n in 'fq' for w in W],3,680,650,[NAME[w] for w in W])
sheet('3-full-body.png',[op(f'{w}_{p}_0').crop((150,0,710,946)) for p in('stand-reach','breath') for w in W],3,560,946,[NAME[w] for w in W])
mv=[('reach-up_0.5','腕を上げる（途中）'),('reach-up_1','腕を上げる'),('neck-tilt_0.5','首を横に倒す（途中）'),('neck-tilt_1','首を横に倒す'),('forward-fold_0.4','前に倒す（途中）'),('forward-fold_0.75','前に倒す（途中）'),('forward-fold_1','前に倒す')]
sheet('4-moves-A.png',[op('A_'+m) for m,_ in mv[:4]]+[op('A_'+m) for m,_ in mv[4:]],4,560,616,None,[t for _,t in mv])
# app screen
def P(who):
    fr='/home/claude/fr'
    if who!='old':
        fr=f'/home/claude/lab/fr{who}'; os.makedirs(fr+'/reach-up',exist_ok=True); op(f'{who}_reach-up_1').save(fr+'/reach-up/000.png'); json.dump(dict(loop=0,plan=[0,0]),open(fr+'/reach-up/plan.json','w'))
    g={}; exec(src.replace('/home/claude/fr',fr) if who!='old' else src,g); return g['play'](440,956,62,34,'reach-up','','',secs='12')
I=[P(k) for k in('old','A','B','C')]; w,h=I[0].size; S=Image.new('RGB',((w+50)*4+50,h+170),'white'); d=ImageDraw.Draw(S)
for i,(k,im) in enumerate(zip(('old','A','B','C'),I)): x=50+(w+50)*i; d.text((x+w//2,65),NAME[k],font=ft(44),fill='#1E2D29',anchor='mm'); S.paste(im,(x,120)); d.rectangle((x-2,118,x+w+1,121+h),outline='#B8C8C1',width=3)
S.save(O+'2-app-screen.png')
# old and new, near
def old(): 
    p=json.load(open('/home/claude/fr/breath/plan.json')); return Image.open(f"/home/claude/fr/breath/{p['plan'][0]:03d}.png").convert('RGB')
sheet('5-before-after.png',[i.crop((230,30,640,440)) for i in (old(),op('A_breath_0'),op('B_breath_0'),op('C_breath_0'))],4,600,600,[NAME[k] for k in('old','A','B','C')])
