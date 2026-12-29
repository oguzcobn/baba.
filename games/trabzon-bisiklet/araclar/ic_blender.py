# VİRA iç mekân takımı: yemekler, market ürünleri, spor salonu aletleri
exec(open('taban.py').read());SC.cycles.samples=32
def yuv(s,r,renk,x,y,z,sc=(1,1,1)):return s.kure(r,renk,x,y,z,sc,14,8)
def tabak(s,r=.13,c='#f1efe8'):
    s.sil(r*.62,r*.62,.008,c,n=28).sil(r*.62,r,.018,c,z=.008,n=28,pah=.002);s.yay((0,0,.027),r*.985,.0035,c,n=28,eks='Z',k=5)
    for k in(.80,.45,.12):s.sil(r*k,r*k,.0007,c,z=.026+.0004*(1-k),n=22)
    return s
R=random.Random(5)
W.light_settings.distance=.12
# köfte tabağı (Akçaabat usulü yassı köfte, piyaz, biber, domates)
s=tabak(N('kofte'),.145)
for i in range(6):a=i*.55-1.5;s._ek((lambda b:(bmesh.ops.create_uvsphere(b,u_segments=14,v_segments=8,radius=.03),b)[1])(bmesh.new()),['#5b3420','#6a3f26','#4f2c1a'][i%3],Matrix.Translation((math.cos(a)*.062-.035,math.sin(a)*.062,.030))@Matrix.Rotation(a,4,'Z')@Matrix.Diagonal((1.05,.72,.42,1)),0,1)
for i in range(26):yuv(s,.0075,['#efe6cf','#e6dabb'][i%2],.062+R.uniform(-.03,.032),R.uniform(-.045,.045),.026+R.uniform(0,.014),(1.3,.9,.9))
for i in range(7):s.sil(.012,.012,.002,'#8a3a5a',x=.062+R.uniform(-.03,.03),y=R.uniform(-.04,.04),z=.042,n=10)
for i in range(3):s._ek((lambda b:(bmesh.ops.create_cone(b,cap_ends=True,segments=16,radius1=.022,radius2=.022,depth=.006),b)[1])(bmesh.new()),'#c23422',Matrix.Translation((-.01+i*.03,.092-i*.008,.030))@Matrix.Rotation(.35,4,'X'),0,0)
s.boru((-.10,-.07,.03),(-.02,-.105,.034),.009,'#4f7a2c',10).boru((-.02,-.105,.034),(.01,-.11,.032),.004,'#5d7a3a',6);s.bit(0)
# kapalı-açık pide
s=N('pide');s.kutu(.52,.20,.016,'#8a5c38',z=0,pah=.005)
P=[]
for i in range(41):
    t=i/40*6.2832;P.append((math.cos(t)*.235,math.sin(t)*.062*(1-abs(math.cos(t))**3*.75)))
bm=bmesh.new();v=[bm.verts.new((x,y,.02)) for x,y in P[:-1]];u=[bm.verts.new((x*.97,y*.95,.034)) for x,y in P[:-1]];bm.faces.new(v[::-1]);bm.faces.new(u)
for i in range(40):bm.faces.new((v[i],v[(i+1)%40],u[(i+1)%40],u[i]))
s._ek(bm,'#d59a52',Matrix(),0,0)
for i in range(40):s.boru((P[i][0]*.96,P[i][1]*.93,.036),(P[i+1][0]*.96,P[i+1][1]*.93,.036),.0125,['#c98542','#b8722f','#d59a52'][i%3],8)
bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=24,v_segments=8,radius=1);s._ek(bm,'#e6b84a',Matrix.Translation((0,0,.033))@Matrix.Diagonal((.205,.043,.011,1)),0,1)
for i in range(46):x=R.uniform(-.18,.18);yuv(s,.0085,['#6b3a22','#7d4a2c','#5a2e1a'][i%3],x,R.uniform(-.034,.034)*(1-abs(x)*3),.044,(1.2,1,.6))
for x in(-.07,.08):yuv(s,.020,'#f0972a',x,0,.046,(1,1,.55))
s.bit(0)
# kuymak: bakır sahan
s=N('kuymak');s.sil(.012,.012,.006,'#7a4a24',n=8).sil(.11,.135,.045,'#b5672f',z=.004,n=32,pah=.003).sil(.128,.128,.004,'#e9b93e',z=.042,n=32)
for q in(-1,1):s.yay((q*.15,0,.040),.022,.005,'#b5672f',n=10,eks='Z')
for i in range(26):a=R.uniform(0,6.28);r=R.uniform(0,.10);yuv(s,R.uniform(.010,.026),['#f2cb58','#e2a92e','#f7dc84','#d99a24'][i%4],math.cos(a)*r,math.sin(a)*r,.045,(1,1,.28))
s.bit(0)
# hamsi tava
s=N('hamsi');s.sil(.13,.15,.030,'#2a2c2f',n=32,pah=.002).boru((.15,0,.024),(.30,0,.034),.010,'#1b1c1e',10)
for i in range(26):
    a=i/26*6.2832;m=Matrix.Translation((math.cos(a)*.078,math.sin(a)*.078,.038))@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(R.uniform(-.25,.25),4,'X')
    bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=12,v_segments=7,radius=1);s._ek(bm,['#b9782e','#a5662a','#c98a3c'][i%3],m@Matrix.Diagonal((.052,.0098,.0075,1)),0,1)
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=4,radius1=.010,radius2=.001,depth=.016);s._ek(bm,'#8a5220',Matrix.Translation((math.cos(a)*.020,math.sin(a)*.020,.040))@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(1.57,4,'Y')@Matrix.Diagonal((.3,1,1,1)),0,0)
for i in range(2):s._ek((lambda b:(bmesh.ops.create_uvsphere(b,u_segments=14,v_segments=8,radius=.019),b)[1])(bmesh.new()),'#e8d04a',Matrix.Translation((.03*(-1)**i,.0,.052))@Matrix.Diagonal((1.25,1,.6,1)),0,1)
s.bit(0)
# döner porsiyon
s=tabak(N('doner'),.145)
for i in range(150):a=R.uniform(0,6.28);r=R.uniform(0,.045);s.kure(.0042,'#f2ebd6',-.055+math.cos(a)*r,math.sin(a)*r,.026+.028*(1-r/.045)+R.uniform(0,.004),(2.0,.8,.8),6,4)
for i in range(22):s.kutu(R.uniform(.035,.065),.016,.0035,['#7a4a2a','#8f5a34','#6a3b20'][i%3],x=.045+R.uniform(-.03,.03),y=R.uniform(-.06,.06),z=.024+i*.0014,rz=R.uniform(-.6,.6),rx=R.uniform(-.3,.3),pah=.001)
s.sil(.021,.021,.007,'#c23422',x=-.02,y=.088,z=.024,n=16);s.boru((-.08,-.085,.03),(.0,-.10,.032),.008,'#4f7a2c',10);s.bit(0)
# laz böreği dilimi ve sütlaç
s=tabak(N('lazboregi'),.105,'#e9eef0');
for i in range(9):s.kutu(.082,.075,.0024,['#d99a4a','#e6b45e','#c9832f'][i%3],z=.024+i*.0036+(.012 if i>4 else 0),pah=0)
s.kutu(.080,.073,.013,'#f4e2a4',z=.042,pah=.002).kutu(.083,.076,.003,'#b9702a',z=.071,pah=.001);
for i in range(16):yuv(s,.0035,'#6f8a3a',R.uniform(-.035,.035),R.uniform(-.03,.03),.075)
s.bit(0)
s=N('sutlac');s.sil(.040,.055,.045,'#a4582f',n=26,pah=.003).sil(.050,.050,.004,'#f3ead2',z=.040,n=26)
for i in range(14):a=R.uniform(0,6.28);r=R.uniform(0,.04);yuv(s,R.uniform(.005,.012),['#8a5220','#b9782e','#5a3214'][i%3],math.cos(a)*r,math.sin(a)*r,.0435,(1,1,.16))
s.bit(0)
# karalahana çorbası
s=N('corba');s.sil(.045,.045,.008,'#f1efe8',n=24).sil(.05,.095,.045,'#f1efe8',z=.006,n=30,pah=.002).sil(.086,.086,.003,'#7d8a3c',z=.044,n=30)
for i in range(34):a=R.uniform(0,6.28);r=R.uniform(0,.075);yuv(s,R.uniform(.005,.011),['#3f5a22','#e2c25a','#a5482c','#55702c'][i%4],math.cos(a)*r,math.sin(a)*r,.047,(1.3,1,.35))
s.bit(0)
# baklava
s=tabak(N('baklava'),.12,'#e9eef0')
for i in range(5):
    x,y=[(-.04,-.03),(.04,-.03),(-.04,.035),(.04,.035),(0,0)][i]
    for k in range(6):s.kutu(.050,.050,.0032,['#d38d36','#c27a28'][k%2],x=x,y=y,z=.022+k*.0042+(.03 if i==4 else 0),rz=.785,pah=0)
    yuv(s,.009,'#6f9a3a',x,y,.049+(.03 if i==4 else 0),(1,1,.5))
s.bit(0)
# çay, ayran, ekmek sepeti, çatal-bıçak
s=N('caybardak');s.sil(.052,.058,.006,'#f1efe8',n=26);pr=[(.0,.022),(.03,.0235),(.05,.018),(.068,.0185),(.088,.0265)]
for i in range(4):s.sil(pr[i][1],pr[i+1][1],pr[i+1][0]-pr[i][0],'#a8321a' if i<3 else '#c9563a',z=.008+pr[i][0],n=20)
s.boru((.035,.02,.010),(.065,-.02,.012),.0022,'#c9cdd0',6).kutu(.013,.013,.011,'#ffffff',x=-.04,y=.01,z=.007,pah=.001).bit(0)
s=N('ayranb');s.sil(.028,.034,.115,'#f4f4f0',n=22,pah=.002).sil(.032,.032,.006,'#ffffff',z=.112,n=22)
for i in range(12):a=i*.52;yuv(s,.006,'#ffffff',math.cos(a)*.022,math.sin(a)*.022,.119)
s.sil(.0292,.0335,.05,'#2f7f9e',z=.035,n=22).bit(0)
s=N('ekmekler');
for k in range(3):s.yay((0,0,.012+k*.018),.10+k*.006,.009,['#a8794a','#8f6238'][k%2],n=24,eks='Z',k=6)
s.sil(.10,.10,.006,'#a8794a',n=24)
for i in range(7):s._ek((lambda b:(bmesh.ops.create_cube(b,size=1),b)[1])(bmesh.new()),['#e2b878','#d9a862'][i%2],Matrix.Translation((-.06+i*.02,R.uniform(-.01,.01),.050))@Matrix.Rotation(.25,4,'Y')@Matrix.Diagonal((.014,.095,.062,1)),.008,0)
s.bit(0)
s=N('servis')
for q in(-1,1):s.kutu(.012,.095,.0022,'#c9cdd0',x=q*.17,y=-.05,pah=.0008)
s.kutu(.022,.10,.002,'#c9cdd0',x=.17,y=.045,pah=.0008)
for i in range(4):s.kutu(.0028,.045,.002,'#c9cdd0',x=-.1762+i*.0042,y=.040,pah=0)
s.kutu(.022,.02,.0022,'#c9cdd0',x=-.17,y=.008,pah=.0008).kutu(.065,.14,.003,'#f4f1ea',x=.175,z=-.003,pah=.001).bit(0)
# ---- market ürünleri
W.light_settings.distance=.2
def paket(ad,c,c2,w=.17,h=.23):
    s=N(ad);n=10;bm=bmesh.new();V={}
    for sg in(-1,1):
        for i in range(n+1):
            for j in range(n+1):
                u,v=i/n,j/n;d=.040*(math.sin(u*math.pi)**.55)*(math.sin(v*math.pi)**.5) if 0<i<n and 0<j<n else 0
                V[sg,i,j]=bm.verts.new(((u-.5)*w,sg*(d+.0012+.0025*math.sin(u*19+v*13)*(1 if d else 0)),v*h))
        for i in range(n):
            for j in range(n):f=[V[sg,i,j],V[sg,i+1,j],V[sg,i+1,j+1],V[sg,i,j+1]];bm.faces.new(f if sg<0 else f[::-1])
    s._ek(bm,c,Matrix(),0,1);me=s.o[-1].data;a=me.color_attributes['Color'];k=hexc(c2);k3=hexc('#fff2d0')
    for p in me.polygons:
        z=p.center.z/h
        if .30<z<.42 or z>.9 or z<.07:
            for l in p.loop_indices:a.data[l].color=(*k,1)
        elif abs(p.center.x)<w*.26 and .5<z<.75:
            for l in p.loop_indices:a.data[l].color=(*k3,1)
    s.bit(0,.6)
paket('cips0','#c9341f','#f2c230');paket('cips1','#2f8a46','#f4efe0');paket('cips2','#e09a1c','#7a1c30');paket('cekirdek','#2b2d31','#e0a52a',.12,.17)
for ad,c,c2 in(('cikolata0','#4a2413','#d9b45a'),('cikolata1','#7a1c30','#f0ddb0'),('cikolata2','#1f4f9a','#e9ecec')):N(ad).kutu(.155,.076,.010,c,pah=.002).kutu(.10,.077,.0104,c2,z=-.0002,pah=0).kutu(.168,.070,.002,'#c9cdd0',z=.004,pah=0).bit(0)
for ad,c in(('gazoz0','#c9341f'),('gazoz1','#e09a1c'),('gazoz2','#2c6e9c')):
    s=N(ad);s.sil(.026,.033,.008,'#c9cdd0',n=22).sil(.033,.033,.095,c,z=.008,n=22).sil(.0333,.0333,.022,'#f4efe0',z=.045,n=22).sil(.033,.027,.010,'#c9cdd0',z=.103,n=22).sil(.025,.025,.001,'#b9bec2',z=.113,n=22).kutu(.010,.022,.0015,'#9aa0a4',z=.114,pah=0).bit(0)
s=N('susise');s.sil(.031,.032,.14,'#bfe0ec',n=20,pah=.004).sil(.032,.014,.035,'#cfe8f0',z=.14,n=20).sil(.0145,.0145,.018,'#2c6e9c',z=.175,n=16).sil(.0326,.0326,.045,'#2c6e9c',z=.055,n=20).bit(0)
for ad,c,r,sc in(('elma','#b3281e',.040,(1,1,.90)),('portakal','#e2801c',.041,(1,1,.95)),('seftali','#e89a5a',.038,(1,1,.95)),('armut','#b9b83c',.036,(1,1,1.15)),('nar','#a5282c',.044,(1,1,.95)),('domatesm','#c9321c',.040,(1,1,.80))):
    s=N(ad);yuv(s,r,c,0,0,r*sc[2],sc);s.boru((0,0,r*sc[2]*1.92),(.006,0,r*sc[2]*1.92+.016),.0022,'#5a3a1c',6)
    if ad=='armut':yuv(s,.021,c,0,0,.088)
    if ad in('nar','domatesm'):
        for i in range(5):a=i*1.257;s.boru((0,0,r*sc[2]*1.95),(math.cos(a)*.014,math.sin(a)*.014,r*sc[2]*2.02),.0026,'#5f7a30' if ad=='domatesm' else '#8a2020',5)
    s.bit(0,.5)
s=N('muzm')
for k in range(4):
    for i in range(6):
        f=lambda t:((t-.5)*.17,(k-1.5)*.026,.035+.055*(2*t-1)**2);t0,t1=i/6,(i+1)/6;s.boru(f(t0),f(t1),.016-.006*abs(t0+t1-1)**3,'#e2bd35',9)
s.boru((.085,-.03,.09),(.085,.03,.09),.010,'#7a6a24',7).bit(0,.5)
s=N('uzum')
for i in range(34):z=.01+i*.0042;r=.034*(1-abs(i/34-.72)*1.0);a=i*2.4;yuv(s,.011,['#5a2a5e','#6a356e','#4a2050'][i%3],math.cos(a)*r*.8,math.sin(a)*r*.8,z)
s.boru((0,0,.14),(.01,0,.18),.003,'#5a4a24',6).bit(0,.6)
s=N('kasam') # ahşap manav kasası
for z in(.02,.085,.15):
    for q in(-1,1):s.kutu(.56,.012,.050,'#b98a52',y=q*.19,z=z,pah=.002).kutu(.012,.38,.050,'#a87a44',x=q*.274,z=z,pah=.002)
for x in(-.26,.26):
    for y in(-.175,.175):s.kutu(.03,.03,.215,'#8f6238',x=x,y=y,pah=.003)
s.kutu(.55,.37,.01,'#a87a44',z=.012,pah=0).bit(0)
# ---- mühimmat kutusu
N('fisekk').kutu(.12,.07,.045,'#7a1c22',pah=.002).kutu(.121,.071,.014,'#e0b23a',z=.016,pah=0).bit(0)
# ---- spor salonu
W.light_settings.distance=.8;D='#23262a';G='#8f959a';K='#b3261e'
def plaka(s,x,y,z,r,c,w=.035):
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=28,radius1=r,radius2=r,depth=w);s._ek(bm,c,Matrix.Translation((x,y,z))@Matrix.Rotation(math.pi/2,4,'Y'),.005,0)
    bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=18,radius1=r*.42,radius2=r*.42,depth=w+.008);s._ek(bm,G,Matrix.Translation((x,y,z))@Matrix.Rotation(math.pi/2,4,'Y'),0,0)
s=N('halter');s.boru((-1.05,0,0),(1.05,0,0),.014,'#c9cdd0',14)
for q in(-1,1):s.boru((q*.70,0,0),(q*1.08,0,0),.025,'#c9cdd0',14).boru((q*.685,0,0),(q*.70,0,0),.034,G,14);plaka(s,q*.745,0,0,.215,'#1d1f22',.045);plaka(s,q*.792,0,0,.175,K,.036)
s.bit(0)
s=N('dambil');s.boru((-.07,0,0),(.07,0,0),.015,'#c9cdd0',12)
for q in(-1,1):
    for i in range(3):plaka(s,q*(.085+i*.022),0,0,.052-i*.004,'#1d1f22',.020)
s.bit(0)
s=N('sehpab') # bench press sehpası (baş -y? : baş +z tarafında three)
s.kutu(.30,1.25,.075,'#7a1c22',y=.05,z=.385,pah=.03).kutu(.07,1.2,.06,D,y=.05,z=.325).kutu(.07,.07,.33,D,y=.55).kutu(.46,.07,.05,D,y=.55).kutu(.07,.07,.33,D,y=-.42)
for q in(-1,1):s.kutu(.07,.07,1.02,D,x=q*.56,y=.62).kutu(.07,.55,.05,D,x=q*.56,y=.58).kutu(.035,.10,.02,G,x=q*.56,y=.57,z=.985).kutu(.035,.02,.06,G,x=q*.56,y=.515,z=.985)
s.kutu(1.12,.06,.06,D,y=.65,z=.20).bit()
s=N('kafes') # squat kafesi
for x in(-.60,.60):
    for y in(-.05,.75):s.kutu(.075,.075,2.25,D,x=x,y=y,pah=.008)
    s.kutu(.075,1.35,.075,D,x=x,y=.35).kutu(.075,.80,.075,D,x=x,y=.35,z=2.18).kutu(.05,.62,.05,'#e0b23a',x=x,y=.34,z=.62)
    s.kutu(.04,.13,.025,G,x=x,y=-.14,z=1.385).kutu(.04,.02,.07,G,x=x,y=-.20,z=1.385)
    for i in range(16):s.sil(.010,.010,.004,'#0f1012',x=x,y=-.089,z=.35+i*.11,n=8)
s.boru((-.6,-.05,2.2),(.6,-.05,2.2),.017,'#c9cdd0',12).kutu(1.2,.075,.075,D,y=.75,z=2.18).kutu(1.2,.075,.075,D,y=.95)
for q in(-1,1):s.boru((q*.6,.75,.25),(q*.80,.75,.25),.02,G,10);plaka(s,q*.68,.75,.25,.20,'#1d1f22')
s.bit()
s=N('drafi')
for q in(-1,1):s.kutu(.07,.60,.06,D,x=q*.95).kutu(.07,.07,.98,D,x=q*.95,y=.16)
for j in range(3):
    z=.30+j*.30
    for q in(-.09,.09):s.kutu(1.95,.035,.045,D,y=.02+q+j*.05,z=z+q*-.35)
    for i in range(6):
        x=-.80+i*.32;y=.02+j*.05
        s.boru((x-.05,y,z+.085),(x+.05,y,z+.085),.013,'#c9cdd0',10)
        for q in(-1,1):plaka(s,x+q*.085,y,z+.085,.044+i*.003,'#1d1f22',.055)
s.bit()
s=N('kosub') # koşu bandı
s.kutu(.80,1.75,.13,D,z=.04,pah=.03).kutu(.50,1.62,.012,'#101113',z=.168,pah=0)
for q in(-1,1):s.kutu(.12,1.70,.02,'#3a3f44',x=q*.325,z=.170,pah=.004).boru((q*.36,.72,.12),(q*.36,.60,1.28),.032,D,12).boru((q*.36,.62,1.02),(q*.36,.10,.98),.022,'#1d1f22',12)
s.kutu(.80,.12,.34,D,y=.64,z=1.18,rx=.45,pah=.03).kutu(.46,.02,.20,'#0f2a36',y=.565,z=1.245,rx=.45,pah=0).kutu(.40,.022,.03,'#58c4e8',y=.558,z=1.33,rx=.45,pah=0).kutu(.70,.34,.14,D,y=.80,z=.05,pah=.04).bit()
s=N('torba') # deri torba: hafif bel veren gövde, dikiş kuşakları, kayış, D halka, zincir, kanca
def dner(s,P,renk,n=40):
    bm=bmesh.new();R=[]
    for r,z in P:R.append([bm.verts.new((r*math.cos(i/n*6.2832),r*math.sin(i/n*6.2832),z)) for i in range(n)])
    for a,b in zip(R,R[1:]):
        for i in range(n):bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    bm.faces.new(R[0][::-1]);bm.faces.new(R[-1]);return s._ek(bm,renk,Matrix(),0,1)
P=[(.02,.605),(.09,.606),(.135,.612),(.156,.626)]
for i in range(45):
    t=i/44;z=.645+t*1.0;P.append((.164+.0045*math.sin((1-t)**1.6*3.14)+.0010*math.sin(t*47)+.0007*math.sin(t*23+1),z))
P+=[(.158,1.658),(.140,1.667),(.05,1.668),(.01,1.668)]
dner(s,P,'#6a1a20')
for z in(.72,1.57):dner(s,[(.166,z-.028),(.1705,z-.026),(.171,z),(.1705,z+.026),(.166,z+.028)],'#1d1f22')
for z in(.690,.750,1.540,1.600):s.yay((0,0,z),.1705,.0012,'#d9d2c0',n=60,eks='Z',k=4)
for i in range(4):
    a=i*1.571+.4;c,q=math.cos(a),math.sin(a);s.kutu(.034,.008,.17,'#1d1f22',x=c*.171,y=q*.171,z=1.555,rz=a+1.571,pah=.002)
    for z in(1.575,1.60,1.625):s.kure(.004,G,c*.176,q*.176,z)
    s.yay((c*.166,q*.166,1.738),.017,.0035,G,n=16,eks='Y',k=5)
    for j in range(9):
        t=(j+.5)/9;x=c*(.160*(1-t)+.012*t);y=q*(.160*(1-t)+.012*t);z=1.757+(2.045-1.757)*t;s.kure(.0085,G,x,y,z,(.55 if j%2 else .9,.9 if j%2 else .55,1.9))
s.yay((0,0,2.055),.020,.005,G,n=18,eks='Y',k=6);s.sil(.013,.013,.05,G,z=2.075,n=12)
for j in range(24):s.kure(.0095,G,0,0,2.135+j*.032,(.5 if j%2 else 1,1 if j%2 else .5,2.0))
s.bit(0)
s=N('lat') # çekiş makinesi
s.kutu(.10,1.30,.07,D,pah=.01).kutu(.75,.10,.07,D,y=-.50).kutu(.75,.10,.07,D,y=.60).kutu(.10,.10,2.20,D,y=.60,z=.0).kutu(.09,1.0,.09,D,y=.15,z=2.15).kutu(.36,.34,.07,'#7a1c22',y=-.20,z=.44,pah=.03).kutu(.08,.08,.42,D,y=-.20,z=.05).kutu(.50,.14,.10,'#7a1c22',y=.08,z=.64,pah=.04).kutu(.07,.07,.60,D,y=.10,z=.05)
for i in range(12):s.kutu(.30,.10,.045,'#2f3338' if i%2 else '#3a3f45',y=.47,z=.12+i*.050,pah=.004)
for q in(-.11,.11):s.sil(.010,.010,2.05,'#c9cdd0',x=q,y=.47,z=.1,n=8)
s.boru((0,.47,.72),(0,.47,2.13),.004,'#17181a',5).boru((0,-.30,2.12),(0,.47,2.12),.004,'#17181a',5).bit()
s=N('latb');s.boru((-.42,0,0),(.42,0,0),.014,'#c9cdd0',12)
for q in(-1,1):s.boru((q*.42,0,0),(q*.62,0,-.09),.014,'#c9cdd0',12).boru((q*.47,0,-.022),(q*.62,0,-.09),.020,'#1d1f22',12)
s.boru((0,0,0),(0,0,.12),.006,G,6).bit(0)
N('minder').kutu(.70,1.80,.022,'#2c6e9c',pah=.008).kutu(.66,1.76,.001,'#35799f',z=.022,pah=0).bit()
exec(open('cikis.py').read().replace('model_sahil','model_ic').replace("sahil.blend","ic.blend"))
