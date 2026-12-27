import sys,os,json
s=open('b16.py').read(); exec(s.split("row('16-B")[0])
o={1:'/home/claude/lab/v2/B_',2:'/home/claude/lab/old_B/B_'}; I=lambda p:Image.open(p).convert('RGB'); H=['1（当時）','1＋今の首','2（当時）','2＋今の首']
G=lambda n:[I(o[1]+n+'.png'),I(f'fin1/B_{n}.png'),I(o[2]+n+'.png'),I(f'fin2/B_{n}.png')]
fw=lambda i:(lambda w,h:i.crop((round(w*.08),round(h*.13),round(w*.92),round(h*.78))))(*i.size)
row('24-faces-front-with-neck.png',[fw(i) for i in G('face_f')],560,650,H); row('25-faces-side-with-neck.png',[fw(i) for i in G('face_q')],560,650,H)
def box(i,x,y,w): i=i.resize((860,946),Image.LANCZOS); return i.crop((x,y,x+w,y+w))
row('26-faces-seated-standing.png',[box(I(f'fin{k}/B_{n}.png'),*b) for k in (1,2) for n,b in (('breath_0',(170,20,560)),('stand-reach_0',(150,160,560)))],560,560,['1 座り姿','1 立ち姿','2 座り姿','2 立ち姿'])
def app(i): i=i.resize((760,836),Image.LANCZOS); return i.crop((290,45,480,235))
row('27-faces-app-size.png',[app(i) for i in G('breath_0')],560,560,H)
