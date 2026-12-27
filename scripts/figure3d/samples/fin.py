# fin.py who samples w  jobs...   move:k (frame, named who_move_k.png) | clip:move:n (n pictures there) | face
import sys,os; sys.path.insert(0,'/home/claude/choihogu/scripts/figure3d')
import bpy, trainer, poses, develop
who,sm,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); D='/home/claude/lab/fin/'; f=trainer.Trainer(who,samples=sm,hair_strands=int(os.environ.get('HAIR',30000))); K=poses.moves(f.rig)
sc=bpy.context.scene; sc.render.threads_mode='FIXED'; sc.render.threads=int(os.environ.get('TH',2))
import time; T0=time.time(); print('ready',flush=True)
def save(n):
    print(n,round(time.time()-T0,1),flush=True)
    p=D+n; f.render(p+'.exr'); develop.save(develop.real(develop.load(p+'.exr')),p+'.png'); os.remove(p+'.exr')
for j in sys.argv[4:]:
    if j=='face':
        q=K['breath'][0][0]; f.scene('breath'); f.settle(q); f.step_show(q); P=q[1]['head']
        for o in f.chair+f.desk: o.hide_render=True
        for az,n in ((-6,'f'),(-36,'q')): f.camera(size=(w,round(w*1.5)),target=(0,P[1]+(0 if n=='f' else .02),P[2]-.02),height=.56,az=az,el=3,dist=2.4); save(f'{who}_face_{n}')
        continue
    a=j.split(':'); clip=a[0]=='clip'; m=a[1] if clip else a[0]; f.scene(m,(w,round(w*1.1))); f.settle(K[m][0][0]); T=lambda t:poses.between(K[m][0][0],K[m][1][0],K[m][1][1],t,f.rig)
    if clip:
        n=int(a[2]); hold=12; seq=[poses.ease(min(1,i/n)) for i in range(n+hold+1)]+[1-poses.ease(min(1,i/n)) for i in range(1,n+hold)]
        for i,t in enumerate(seq):
            if i: f.step(T((seq[i-1]+t)/2),show=False)
            f.step(T(t),show=False); f.step_show(T(t)); save(f'{who}_{m}_c{i:03d}')
    else:
        want=[float(x) for x in a[1].split(',')]; prev=0
        for i in range(0,97):
            t=poses.ease(min(1,i/48))
            f.step(T(t),show=False)
            while want and ((t>=want[0]-1e-6 and want[0]<1) or (want[0]==1 and i==96)):
                f.step_show(T(t)); save(f'{who}_{m}_{want.pop(0):g}')
