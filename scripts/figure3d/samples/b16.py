# 前 = the version in 7-10 (v2), 中 = 11-15, 後 = now
import sys,os,json
s=open('b11.py').read(); exec(s.split("side('11-B")[0])
NEW=lambda n: Image.open(f'/home/claude/lab/fin/{WHO}_{n}.png').convert('RGB'); MID=lambda n: Image.open(f'/home/claude/lab/fin_prev/B_{n}.png').convert('RGB'); WHO=sys.argv[1] if len(sys.argv)>1 else 'B'
cr=lambda i:i.crop((130,20,730,946))
def row(path,items,cw,ch,L):
    S=Image.new('RGB',(cw*len(items),ch+80),BG); d=ImageDraw.Draw(S)
    for i,(l,im) in enumerate(zip(L,items)): d.text((cw*i+cw//2,42),l,font=ft(36),fill='#23987C',anchor='mm'); S.paste(im.resize((cw,ch),Image.LANCZOS),(cw*i,80))
    S.save(O+path)
L3=('前（10の画像）','ひとつ前（11〜15）','今回')
row('16-B-face-front.png',[fc(v2('B_face_f')),fc(MID('face_f')),fc(NEW('face_f'))],760,796,L3); row('17-B-face-side.png',[fc(v2('B_face_q')),fc(MID('face_q')),fc(NEW('face_q'))],760,796,L3)
# the size it has in the app (380 points wide, 3 pixels to a point is what a phone shows; here at 2), then enlarged
def app(im,n): im=im.resize((760,836),Image.LANCZOS); x,y,w=(290,40,190) if n=='breath_0' else (300,190,190); return im.crop((x,y,x+w,y+w))
row('18-B-app-size-seated.png',[app(f('B_breath_0' if f is v2 else 'breath_0'),'breath_0') for f in (v2,MID,NEW)],700,700,L3)
N=['breath_0','stand-reach_0','reach-up_1','p-arm-cross_1','forward-fold_0.5','neck-tilt_1']; S=Image.new('RGB',(420*6,730),BG); d=ImageDraw.Draw(S)
for i,(n,h) in enumerate(zip(N,['座り姿','立ち姿','腕を上げる','腕を胸の前へ','前に倒す（途中）','首を横に倒す'])): d.text((420*i+210,42),h,font=ft(32),fill='#1E2D29',anchor='mm'); S.paste(cr(NEW(n)).resize((420,648),Image.LANCZOS),(420*i,80))
S.save(O+'19-B-body.png')
