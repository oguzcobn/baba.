# Gemini klipleri: saydam yildizi geri hesapla, siraya diz, gecisli dongu yap.  python3 birlestir.py cikti.mp4 klip1[@ilk_kare_sayisi] klip2 ...
import cv2,numpy as np,subprocess,sys
X0,Y0,X1,Y1=1110,550,1210,650
def oku(v):
    c=cv2.VideoCapture(v);F=[]
    while 1:
        ok,f=c.read()
        if not ok:return F
        F.append(f)
REF='/mnt/user-data/uploads/e5a3a32b-gemini_generated_video_80fe02fc.mp4'
R=np.array([f[Y0:Y1,X0:X1] for f in oku(REF)]).astype(np.float32);mn=np.percentile(R,4,axis=0).mean(-1);bg=np.median(np.r_[mn[:18].ravel(),mn[82:].ravel()]);a=np.clip((mn-bg)/(255-bg),0,.5);a[a<.02]=0;m=cv2.dilate((a>.02).astype(np.uint8),np.ones((3,3)));a=np.where(m>0,np.clip((mn-bg)/(255-bg),0,.4),0);kn=((a>.03)&(a<.24)).astype(np.uint8)
def temiz(f):
    r=f[Y0:Y1,X0:X1].astype(np.float32);q=np.clip((r-a[...,None]*255)/(1-a[...,None]),0,255).astype(np.uint8);g=f.copy();g[Y0:Y1,X0:X1]=cv2.inpaint(q,kn,1,cv2.INPAINT_TELEA);return g
n=30;K=[]
for i,v in enumerate(sys.argv[2:]):
    v,_,s=v.partition('@');F=oku(v);F=F[:int(s)] if s else F;k=len(F)//4;cv2.imwrite(f'v{i}.png',np.hstack([cv2.resize(np.vstack([F[j][500:700,1050:1270],temiz(F[j])[500:700,1050:1270]]),None,fx=2,fy=2) for j in(k,2*k,3*k)]));K.append([temiz(f) for f in F])
L=[]
for i,F in enumerate(K):
    S=K[(i+1)%len(K)];L+=F[n:-n];L+=[cv2.addWeighted(F[len(F)-n+j],1-(j+1)/(n+1),S[j],(j+1)/(n+1),0) for j in range(n)]
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1280x720','-r','24','-i','-','-c:v','libx264','-crf','29','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[1]],stdin=-1)
for f in L:p.stdin.write(f.tobytes())
p.stdin.close();p.wait();print(len(L)/24,'sn')
