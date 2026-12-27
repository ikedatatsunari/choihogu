import sys,os,json
s=open('b16.py').read(); exec(s.split("row('16-B")[0]); L2=('ひとつ前（16〜20）','今回'); PV=lambda n: Image.open(f'/home/claude/lab/fin_prev/V6_{n}.png').convert('RGB')
fw=lambda i:(lambda w,h:i.crop((round(w*.08),round(h*.13),round(w*.92),round(h*.78))))(*i.size)
row('21-B-face-neck-gaze.png',[fw(PV('face_f')),fw(NEW('face_f'))],840,975,L2)
up=lambda i,n:(lambda i:i.crop((230,30,630,430)) if n=='breath_0' else i.crop((230,170,630,570)))(i.resize((860,946)))
a=[up(PV('breath_0'),'breath_0'),up(NEW('breath_0'),'breath_0'),up(PV('stand-reach_0'),''),up(NEW('stand-reach_0'),'')]; row('22-B-neck-seated-standing.png',a,560,560,L2*2)
