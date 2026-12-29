# akici hareket paketi: insan/hareket6.json (30 kare/sn, 22 kemik). Kaynak: CMU mocap (serbest). python3 yeni.py
import json,base64,numpy as np,sys
import cok;from cok import *
cok.FPS=30
from scipy.ndimage import gaussian_filter1d as gf
def duzelt(q):
    q=q.copy()
    for t in range(1,len(q)):
        if q[t]@q[t-1]<0:q[t]*=-1
    s=gf(q,.7,axis=0,mode='nearest');return s/np.linalg.norm(s,axis=1)[:,None]
def ayna(out,pel):
    o=np.zeros_like(out)
    for i,n in enumerate(KM):
        m=('R_'+n[2:]) if n[:2]=='L_' else ('L_'+n[2:]) if n[:2]=='R_' else n;q=out[:,KM.index(m)].copy();q[:,1]*=-1;q[:,2]*=-1;o[:,i]=q
    p=pel.copy();p[:,0]*=-1;return o,p
def paket(out,pel,**k):
    F=len(out);z=np.round(np.clip(out,-1,1)*32767).astype(np.int16)
    return dict(F=F,pel=[round(float(x),3) for x in pel.ravel()],q=base64.b64encode(z.tobytes()).decode(),**k)
def tekkay(f,a,b,yon='yol',hava=None,bos=None):
    J,G,P,AL=cevir(f);h=P['Hips'];h_=np.stack([gf(h[:,0],5,mode='nearest'),gf(h[:,2],5,mode='nearest')],1);v=np.gradient(h_,axis=0)*30;r=np.arange(a,b+1)
    if yon=='yol':d=h_[b]-h_[a];yaw=np.arctan2(d[0],-d[1])
    else:
        hf=rot(G['Hips'],np.array([0,0,-1.]))[a:b+1].mean(0);yaw=np.arctan2(hf[0],-hf[2])
    yq=np.repeat(np.array([[0,np.sin(yaw/2),0,np.cos(yaw/2)]]),len(r),0);out=np.zeros((len(r),len(KM),4))
    for i,n in enumerate(KM):out[:,i]=duzelt(mul(yq,mul(G[M[n]][r],np.repeat(AL[n][None],len(r),0))))
    yr=np.minimum(P['LeftFoot'][:,1],P['RightFoot'][:,1]);y0=np.percentile(yr,6);pel=np.stack([h[r,0]-h_[r,0],h[r,1]-y0+.10,h[r,2]-h_[r,1]],1);pel=rot(yq,pel)
    sp=np.hypot(v[r,0],v[r,1]);ex=dict(T=round((len(r)-1)/30,3),yol=0,faz=0,tek=1,hz=[round(float(x),2) for x in sp])
    if hava:
        A,B=hava[0]-a,hava[1]-a;T=(B-A)/30;H=9.81*T*T/8
        for t in range(A,B+1):u=(t-A)/(B-A);pel[t,1]-=4*H*u*(1-u)
        pel[:,1]=gf(pel[:,1],.8,mode='nearest');ex['hv']=[A,B]
    return out,pel,ex
def yon_dongu(f,hed,ad):
    # sabit gövde yönünde, hed derecesinde ilerleyen iki adımlık döngü
    J,G,P,AL=cevir(f);h=P['Hips'];F=len(h);hf=rot(G['Hips'],np.array([0,0,-1.]));yw=np.unwrap(np.arctan2(hf[:,0],-hf[:,2]));U=['LeftHand','RightHand','LeftFoot','RightFoot','Head'];best=None
    for a in range(6,F-60):
        for n in range(24,58,1):
            if a+n>=F-4:break
            d=h[a+n]-h[a];y=np.hypot(d[0],d[2])
            if y/(n/30)<.42:continue
            s=yw[a:a+n+1];m=s.mean()
            if s.max()-s.min()>np.radians(24) or abs(s[-1]-s[0])>np.radians(5):continue
            r=(np.degrees(np.arctan2(d[0],-d[2])-m)-hed+180)%360-180
            if abs(r)>16:continue
            e=sum(np.linalg.norm((P[k][a+n]-h[a+n])-(P[k][a]-h[a])) for k in U)+.12*sum(np.linalg.norm((P[k][a+n+1]-P[k][a+n])-(P[k][a+1]-P[k][a]))*30 for k in U[2:4])+abs(r)*.004+(s.max()-s.min())*.3-y/(n/30)*.12
            lf=P['LeftFoot'][a:a+n,1];rf=P['RightFoot'][a:a+n,1]
            if lf.max()-lf.min()<.03 or rf.max()-rf.min()<.03:continue
            if best is None or e<best[0]:best=(e,a,n,m,y,r)
    if not best:return None
    e,a,n,yaw,yol,r=best;print(ad,f,'hata',round(e,2),'kare',a,n,'hiz',round(yol/n*30,2),'sapma',round(r))
    fv=np.linalg.norm(np.gradient(P['LeftFoot'],axis=0),axis=1)[a:a+n]*30;# sol ayağın bastığı an = 0
    fv=np.convolve(np.r_[fv[-2:],fv,fv[:2]],np.ones(5)/5,'valid');bas=fv<fv.min()+.35*(fv.max()-fv.min());k=next((i for i in range(n) if bas[i] and not bas[i-1]),0)
    idx=np.array([a+(k+i)%n for i in range(n)]);lin=np.array([h[a]+(h[a+n]-h[a])*((i-a)/n) for i in idx]);yq=np.repeat(np.array([[0,np.sin(yaw/2),0,np.cos(yaw/2)]]),n,0);out=np.zeros((n,len(KM),4))
    for i,nm in enumerate(KM):out[:,i]=mul(yq,mul(G[M[nm]][idx],np.repeat(AL[nm][None],n,0)))
    yr=np.minimum(P['LeftFoot'][:,1],P['RightFoot'][:,1]);y0=np.percentile(yr,6);p=h[idx].copy();p[:,0]-=lin[:,0];p[:,2]-=lin[:,2];p=rot(yq,p);p[:,0]-=p[:,0].mean();p[:,2]-=p[:,2].mean();p[:,1]+=.10-y0
    for i in range(len(KM)):
        q=out[:,i]
        for t in range(1,n):
            if q[t]@q[t-1]<0:q[t]*=-1
    dk=(-k)%n;W=5
    def kr(x,y,w):
        y=np.where((x*y).sum(1,keepdims=True)<0,-y,y);q=x*(1-w)+y*w;return q/np.linalg.norm(q,axis=1)[:,None]
    for t in range(1,W+1):
        i0=(dk-t)%n;i1=(dk+t-1)%n;A_,B_=out[i0].copy(),out[i1].copy();pa,pb=p[i0].copy(),p[i1].copy();w=.5*(1-(t-.5)/W);out[i0]=kr(A_,B_,w);out[i1]=kr(B_,A_,w);p[i0]=pa*(1-w)+pb*w;p[i1]=pb*(1-w)+pa*w
    return e,out,p,dict(T=round(n/30,3),yol=round(float(yol),3),faz=0,tek=0)
if __name__=='__main__':
    K={}
    def ek(ad,o,p,x,ay=None):
        K[ad]=paket(o,p,**x)
        if ay:o2,p2=ayna(o,p);K[ay]=paket(o2,p2,**x)
    ek('kbas',*tekkay('104_54',22,60),'kbasA');ek('kdur1',*tekkay('104_56',2,72),'kdur1A');ek('kdur2',*tekkay('104_57',2,74),'kdur2A')
    ek('zipY',*tekkay('16_02',40,96,'g',(56,73)));ek('zipK',*tekkay('127_22',12,46,'yol',(17,35)),'zipKA')
    for ad,h,L in(('yanR',90,['69_48','69_49','69_56','69_57']),('yanL',-90,['69_42','69_43','69_44']),('geri',180,['69_34','69_35','69_36','69_51'])):
        b=[r for f in L if __import__('os').path.exists(f'/tmp/cmu/b/{f}.bvh') and (r:=yon_dongu(f,h,ad))];b.sort(key=lambda r:r[0]);ek(ad,*b[0][1:])
    s=json.dumps({'n':KM,'k':K},separators=(',',':'));open('/home/claude/vira21/games/trabzon-bisiklet/insan/hareket6.json','w').write(s);print(len(s)//1024,'KB',{k:(v['F'],v['T'],v['yol'],v.get('hv')) for k,v in K.items()})
