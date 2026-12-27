exec(open('sheets.py').read().split("sheet('1-faces")[0])
v1=lambda n: Image.open('/home/claude/lab/v1/'+n+'.png').convert('RGB'); A=[NAME[w] for w in W]
def fc(i): w,h=i.size; return i.crop((round(w*.12),round(h*.13),round(w*.88),round(h*.66)))
def pair(path,before,after,cw,ch,heads):
    n=len(before); S=Image.new('RGB',(cw*n+90,ch*2+90),BG); d=ImageDraw.Draw(S)
    for i,h in enumerate(heads): d.text((90+cw*i+cw//2,48),h,font=ft(32),fill='#1E2D29',anchor='mm')
    for r,(l,row) in enumerate((('前',before),('後',after))):
        d.text((45,90+ch*r+ch//2),l,font=ft(44),fill='#23987C',anchor='mm')
        for i,c in enumerate(row): S.paste(c.resize((cw,ch),Image.LANCZOS),(90+cw*i,90+ch*r))
    S.save(O+path)
pair('7-fixes-face-front.png',[fc(v1(w+'_face_f')) for w in W],[fc(op(w+'_face_f')) for w in W],560,586,A)
pair('8-fixes-face-side.png',[fc(v1(w+'_face_q')) for w in W],[fc(op(w+'_face_q')) for w in W],560,586,A)
N=['breath_0','stand-reach_0','reach-up_1','forward-fold_0.75','forward-fold_1']; cr=lambda i:i.crop((130,20,730,946))
pair('9-fixes-body-A.png',[cr(v1('A_'+n)) for n in N],[cr(op('A_'+n)) for n in N],420,648,['座り姿','立ち姿','腕を上げる','前に倒す（途中）','前に倒す'])
src2=open('sheets.py').read(); a=src2.index('# app screen'); b=src2.index('# old and new'); exec(src2[a:b].replace("2-app-screen","10-app-screen-fixed"))
