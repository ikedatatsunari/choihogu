import numpy as np, wave, os, sys
SR=44100
def env(n, a=0.005, decay=0.4):
    t=np.arange(n)/SR
    e=np.exp(-t/decay)
    k=int(a*SR); e[:k]*=np.linspace(0,1,k)
    return e
def tone(f, dur, decay, parts=((1,1),), a=0.005):
    n=int(dur*SR); t=np.arange(n)/SR
    x=sum(g*np.sin(2*np.pi*f*m*t)*np.exp(-t/(decay/ (1+0.6*(m-1)))) for m,g in parts)
    k=int(a*SR); x[:k]*=np.linspace(0,1,k)
    return x
def place(total, items):
    out=np.zeros(int(total*SR))
    for at,x in items:
        i=int(at*SR); out[i:i+len(x)]+=x[:len(out)-i]
    return out
def sweep(f0,f1,dur,decay):
    n=int(dur*SR); t=np.arange(n)/SR
    f=f0*(f1/f0)**(t/dur); ph=2*np.pi*np.cumsum(f)/SR
    x=np.sin(ph)*np.exp(-t/decay); k=int(0.003*SR); x[:k]*=np.linspace(0,1,k)
    return x
def save(path,x,peak=0.5):
    peak*=SCALE.get(path.split('/')[-2],1)
    x=x/np.max(np.abs(x))*peak
    n=int(0.01*SR); x[-n:]*=np.linspace(1,0,n)
    os.makedirs(os.path.dirname(path),exist_ok=True)
    w=wave.open(path,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x*32767).astype(np.int16).tobytes()); w.close()
root=sys.argv[1]
SCALE={'bell':0.62,'wood':0.62,'pop':0.45}
# おりん（シンギングボウル風）
bowl=((1,1),(2.71,0.35),(5.1,0.12))
save(f'{root}/bell/start.wav', tone(528,2.2,0.9,bowl))
save(f'{root}/bell/end.wav', place(2.6,[(0,tone(440,2.0,0.8,bowl)),(0.35,tone(660,2.2,0.8,bowl)*0.8)]))
save(f'{root}/bell/up.wav', tone(784,0.7,0.22,bowl),0.4)
save(f'{root}/bell/down.wav', tone(587,0.7,0.22,bowl),0.4)
# 木琴
mar=((1,1),(4.0,0.25),(10.0,0.05))
N={'C5':523.25,'E5':659.25,'G5':783.99,'C6':1046.5,'A4':440.0}
save(f'{root}/wood/start.wav', place(1.0,[(0,tone(N['C5'],0.7,0.18,mar)),(0.14,tone(N['G5'],0.8,0.2,mar))]))
save(f'{root}/wood/end.wav', place(1.3,[(0,tone(N['G5'],0.7,0.18,mar)),(0.14,tone(N['E5'],0.7,0.18,mar)),(0.28,tone(N['C5'],0.9,0.25,mar))]))
save(f'{root}/wood/up.wav', tone(N['E5'],0.4,0.1,mar),0.4)
save(f'{root}/wood/down.wav', tone(N['A4'],0.4,0.1,mar),0.4)
# ぽこっ（泡）
save(f'{root}/pop/start.wav', place(0.6,[(0,sweep(300,700,0.14,0.06)),(0.16,sweep(420,980,0.16,0.07))]))
save(f'{root}/pop/end.wav', place(0.8,[(0,sweep(900,420,0.16,0.07)),(0.18,sweep(700,320,0.18,0.08)),(0.38,sweep(520,240,0.22,0.1))]))
save(f'{root}/pop/up.wav', sweep(320,760,0.14,0.06),0.4)
save(f'{root}/pop/down.wav', sweep(700,300,0.14,0.06),0.4)
print('ok')
