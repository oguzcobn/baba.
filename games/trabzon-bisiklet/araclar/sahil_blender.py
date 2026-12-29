# VİRA sahil takımı: Blender 5.3 (bpy). Her nesne: pahlı gövde + pişirilmiş ortam gölgesi (AO) × renk → köşe rengi
import bpy,bmesh,math,random,sys
from mathutils import Vector,Matrix
random.seed(61)
bpy.ops.wm.read_factory_settings(use_empty=True)
SC=bpy.context.scene;SC.render.engine='CYCLES';SC.cycles.samples=24;SC.cycles.device='CPU'
W=bpy.data.worlds.new('w');SC.world=W;W.light_settings.distance=1.6
def hexc(h):
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)];return[(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4) for x in c]
class N:
    """parça parça kur, tek nesnede birleştir"""
    def __init__(s,ad):s.ad=ad;s.o=[]
    def _ek(s,bm,renk,m,pah,yum):
        me=bpy.data.meshes.new('p');bm.to_mesh(me);bm.free();o=bpy.data.objects.new('p',me);SC.collection.objects.link(o);o.matrix_world=m
        if pah:
            b=o.modifiers.new('b','BEVEL');b.width=pah;b.segments=2;b.limit_method='ANGLE';b.angle_limit=.6
            n=o.modifiers.new('n','WEIGHTED_NORMAL');n.keep_sharp=True
        dg=bpy.context.evaluated_depsgraph_get();me2=bpy.data.meshes.new_from_object(o.evaluated_get(dg));o.modifiers.clear();o.data=me2;me2.transform(m);o.matrix_world=Matrix()
        for p in me2.polygons:p.use_smooth=bool(yum or pah)
        a=me2.color_attributes.new('Color','FLOAT_COLOR','CORNER');c=hexc(renk)
        for d in a.data:d.color=(*c,1)
        s.o.append(o);return s
    def kutu(s,w,d,h,renk,x=0,y=0,z=0,rz=0,rx=0,ry=0,pah=.012):
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts)
        return s._ek(bm,renk,Matrix.Translation((x,y,z+h/2))@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X'),min(pah,w/3,d/3,h/3) if pah else 0,0)
    def sil(s,r0,r1,h,renk,x=0,y=0,z=0,n=16,pah=0):
        bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r0,radius2=r1,depth=h);return s._ek(bm,renk,Matrix.Translation((x,y,z+h/2)),pah,0)._yum(n)
    def _yum(s,n):
        me=s.o[-1].data
        for p in me.polygons:p.use_smooth=len(p.vertices)<=4
        return s
    def boru(s,A,B,r,renk,n=8):
        A,B=Vector(A),Vector(B);d=B-A;bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r,depth=d.length)
        return s._ek(bm,renk,Matrix.Translation((A+B)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4(),0,0)._yum(n)
    def yay(s,c,r,t,renk,a0=0,a1=6.2832,n=20,eks='Y',k=8):
        P=[]
        for i in range(n+1):
            a=a0+(a1-a0)*i/n;u,v=math.cos(a)*r,math.sin(a)*r;P.append(Vector(c)+(Vector((u,0,v)) if eks=='Y' else Vector((0,u,v)) if eks=='X' else Vector((u,v,0))))
        for i in range(n):s.boru(P[i],P[i+1],t,renk,k)
        return s
    def kure(s,r,renk,x,y,z,sc=(1,1,1),u=16,v=10):
        bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=u,v_segments=v,radius=r);return s._ek(bm,renk,Matrix.Translation((x,y,z))@Matrix.Diagonal((*sc,1)),0,1)
    def profil(s,P,en,renk,x=0,y=0,z=0,rz=0,pah=.01,pr=None):
        """YZ düzleminde kesit, x boyunca çekilir"""
        bm=bmesh.new();a=[bm.verts.new((-en/2,p[0],p[1])) for p in P];b=[bm.verts.new((en/2,p[0],p[1])) for p in P];n=len(P);bm.faces.new(a);bm.faces.new(b[::-1])
        for i in range(n):bm.faces.new((a[(i+1)%n],a[i],b[i],b[(i+1)%n]))
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces);return s._ek(bm,renk,Matrix.Translation((x,y,z))@Matrix.Rotation(rz,4,'Z'),pah,0)
    def bit(s,zem=True,ao=.85):
        for o in bpy.context.selected_objects:o.select_set(False)
        for o in s.o:o.select_set(True)
        bpy.context.view_layer.objects.active=s.o[0];bpy.ops.object.join();o=bpy.context.object;o.name=s.ad;o.data.name=s.ad
        me=o.data;a=me.color_attributes.new('AO','FLOAT_COLOR','CORNER');me.color_attributes.active_color=a;me.color_attributes.render_color_index=me.color_attributes.find('AO')
        g=None
        if zem:bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,-.002));g=bpy.context.object;o.select_set(True);g.select_set(False);bpy.context.view_layer.objects.active=o
        mt=bpy.data.materials.new('m');me.materials.clear();me.materials.append(mt)
        for q in SC.collection.objects:q.hide_render=q not in(o,g)
        SC.render.bake.target='VERTEX_COLORS';bpy.ops.object.bake(type='AO')
        C=me.color_attributes['Color'].data;A=me.color_attributes['AO'].data
        for i in range(len(C)):
            k=1-ao+ao*A[i].color[0];c=C[i].color;C[i].color=(c[0]*k,c[1]*k,c[2]*k,1)
        me.color_attributes.remove(me.color_attributes['AO']);me.color_attributes.active_color=me.color_attributes['Color']
        if g:bpy.data.objects.remove(g)
        o.select_set(False);print(s.ad,len(me.vertices),sum(len(p.vertices)-2 for p in me.polygons),flush=True);return o
# ---- tahkimat taşları: köşeli ocak taşı
from mathutils import noise
for k in range(4):
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=3,radius=.62)
    pl=[(Vector((random.gauss(0,1),random.gauss(0,1),random.gauss(0,1))).normalized(),random.uniform(.38,.55)) for _ in range(13)]
    for v in bm.verts:
        for n,d in pl:
            t=v.co.dot(n)-d
            if t>0:v.co-=n*t
        v.co+=v.co.normalized()*noise.noise(v.co*3.1+Vector((k*9,0,0)))*.035
        v.co.x*=1.25;v.co.z*=.82
    s=N('tas%d'%k);s._ek(bm,['#7d7a74','#8b857b','#6f6d69','#94897a'][k],Matrix(),0,0);o=s.o[0];m=o.modifiers.new('d','DECIMATE');m.ratio=.085
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));o.modifiers.clear();o.data=me
    for p in me.polygons:p.use_smooth=False
    a=me.color_attributes['Color']
    for p in me.polygons:
        q=.86+random.random()*.26
        for l in p.loop_indices:c=a.data[l].color;a.data[l].color=(c[0]*q,c[1]*q,c[2]*q,1)
    s.bit(0,.5)
# ---- mendirek feneri
s=N('fener');s.sil(1.75,1.6,.5,'#8f8b83',n=8,pah=.03).sil(1.25,1.15,.5,'#a19d94',z=.5,n=8,pah=.03);R='#b0302a'
for i in range(4):s.sil(.62-i*.045,.62-(i+1)*.045,1.05,'#e9e6de' if i%2 else R,z=1+i*1.05,n=24)
s.sil(.95,.95,.08,'#e9e6de',z=5.2,n=24,pah=.02).sil(.34,.34,.75,'#c9dbe0',z=5.28,n=16).sil(.46,.10,.34,R,z=6.03,n=16).sil(.03,.03,.7,'#55595c',z=6.3,n=6)
for i in range(12):
    a=i/12*6.2832;s.boru((math.cos(a)*.9,math.sin(a)*.9,5.28),(math.cos(a)*.9,math.sin(a)*.9,6.15),.014,'#f0eee8',6)
for z in(5.72,6.15):s.yay((0,0,z),.9,.016,'#f0eee8',n=24,eks='Z',k=6)
s.kutu(.62,.10,1.5,'#59626a',y=-1.0+.42,z=1.0).kutu(.25,.02,.35,'#1f3f66',y=-.64,x=.0,z=2.7)
for i in range(13):s.boru((.75,-.17,1.1+i*.31),(.75,.17,1.1+i*.31),.012,'#9da3a6',6)
for q in(-.17,.17):s.boru((.75,q,1),(.75,q,5.9),.016,'#9da3a6',6)
s.bit()
# ---- çift kollu sahil aydınlatması
s=N('lamba');s.kutu(.5,.5,.12,'#8d8a83',z=0,pah=.02).kutu(.30,.30,.03,'#3b4046',z=.12).sil(.085,.055,8.2,'#4a5056',z=.13,n=12)
for q in(-1,1):s.boru((0,0,8.1),(q*1.5,0,8.55),.032,'#4a5056',8).kutu(.62,.24,.07,'#3b4046',x=q*1.78,z=8.55,ry=-q*.12,pah=.025).kutu(.50,.18,.012,'#fff6dc',x=q*1.78,z=8.525,ry=-q*.12,pah=0)
s.kutu(.16,.03,.42,'#2f3439',y=-.085,z=.75).bit()
# ---- büfe
s=N('bufe');s.kutu(4.4,3.2,.16,'#a5a097',pah=.02).kutu(4.0,2.8,2.6,'#e8e2d4',z=.16,pah=.02)
for i in range(26):s.kutu(.146,.03,1.0,['#8a5a34','#7d4f2c','#96643a'][i%3],x=-1.92+i*.1535,y=-1.415,z=.16,pah=.006)
s.kutu(2.9,.10,1.25,'#1c2429',x=-.35,y=-1.38,z=1.2).kutu(3.2,.55,.06,'#c9c2b2',x=-.35,y=-1.62,z=1.14,pah=.015)
s.kutu(.82,.08,2.1,'#3b4c57',x=1.5,y=-1.40,z=.18).boru((1.2,-1.47,1.1),(1.2,-1.47,1.35),.015,'#c9cdd0')
s.kutu(4.9,3.9,.14,'#46515a',z=2.78,y=-.15,pah=.03).kutu(4.7,.06,.5,'#7a1c30',y=-2.05,z=2.88,pah=.015).kutu(4.7,.02,.07,'#5fb4dc',y=-2.09,z=2.93,pah=0)
for i in range(9):s.kutu(.42,.95,.02,'#7a1c30' if i%2 else '#eee6d6',x=-1.99+i*.41,y=-1.95,z=2.38,rx=.32,pah=0)
for j in range(3):
    s.kutu(2.6,.2,.03,'#c9b48a',x=-.35,y=-1.15,z=1.28+j*.36,pah=0)
    for i in range(13):s.sil(.035,.035,.2,['#c8321f','#e8c22a','#2f7f46','#e9e6de','#2f6fa8'][(i+j*2)%5],x=-1.55+i*.2,y=-1.2,z=1.31+j*.36,n=8)
s.bit()
# ---- açık hava spor aletleri: üç istasyon
s=N('spor');G='#5d646a';Y='#e0a52a';M='#2c6e9c'
def ayak(x,y):s.sil(.17,.17,.03,G,x=x,y=y,n=12);s.sil(.055,.055,1.55,Y,x=x,y=y,z=.03,n=12);s.kure(.056,Y,x,y,1.58,u=12,v=6)
ayak(-2.3,0)   # yürüyüş aleti
for q in(-1,1):
    s.boru((-2.3,0,1.45),(-2.3+q*.42,0,1.45),.03,Y).boru((-2.3+q*.42,0,1.45),(-2.3+q*.42,.30*q,.32),.026,M).kutu(.17,.42,.035,G,x=-2.3+q*.42,y=.30*q,z=.28).boru((-2.3+q*.42,0,1.45),(-2.3+q*.42,-.32*q,1.78),.02,M).sil(.026,.026,.14,'#1d1f21',x=-2.3+q*.42,y=-.33*q,z=1.74,n=8)
ayak(0,.35)    # göğüs itme
for q in(-1,1):
    s.boru((0,.35,1.5),(q*.48,.35,1.5),.028,Y).boru((q*.48,.35,1.5),(q*.48,-.18,.98),.024,M).boru((q*.48,-.18,.98),(q*.24,-.24,.98),.018,G).kutu(.36,.36,.05,M,x=q*.48,y=.18,z=.50,pah=.02).kutu(.34,.05,.5,M,x=q*.48,y=.37,z=.62,pah=.02).boru((0,.35,.48),(q*.48,.18,.48),.026,Y)
ayak(2.0,0);ayak(3.3,0)  # barfiks ve paralel
s.boru((2.0,0,1.56),(3.3,0,1.56),.02,G);s.sil(.045,.045,2.45,Y,x=2.0,y=1.1,n=12).sil(.045,.045,2.45,Y,x=3.3,y=1.1,n=12).boru((2.0,1.1,2.36),(3.3,1.1,2.36),.019,'#b9bec2',10)
for q in(-.27,.27):s.boru((2.65+q,-1.6,1.15),(2.65+q,-.45,1.15),.021,'#b9bec2',10).sil(.035,.035,1.15,Y,x=2.65+q,y=-1.5,n=10).sil(.035,.035,1.15,Y,x=2.65+q,y=-.55,n=10)
s.kutu(.06,.06,1.5,G,x=-3.6,y=.7).kutu(.62,.04,.8,'#e9e6de',x=-3.6,y=.66,z=.95).kutu(.5,.045,.12,M,x=-3.6,y=.655,z=1.56,pah=0);s.bit()
# ---- çocuk oyun kulesi
s=N('oyun');A,B_,C_=['#d4552b','#2c6e9c','#e0b22c']
for x,y in((-.75,-.75),(.75,-.75),(-.75,.75),(.75,.75)):s.sil(.055,.055,3.1,'#6b7278',x=x,y=y,n=12)
s.kutu(1.6,1.6,.08,'#8a5a34',z=1.35)
s.sil(1.45,.03,1.0,A,z=2.95,n=4);s.o[-1].data.transform(Matrix.Rotation(math.pi/4,4,'Z'))
for q in(-1,1):s.kutu(.04,1.4,.6,B_,x=q*.75,z=1.5,pah=.015)
s.kutu(1.4,.04,.6,C_,y=.75,z=1.5,pah=.015)
n=12
for i in range(n):  # kaydırak
    u0,u1=i/n,(i+1)/n;f=lambda u:(-.78-u*2.7,1.42*(1-u)**1.25*(1-u*.12)+.22);y0,z0=f(u0);y1,z1=f(u1);l=math.hypot(y1-y0,z1-z0);a=math.atan2(z1-z0,y1-y0)
    s.kutu(.56,l+.03,.025,C_,y=(y0+y1)/2,z=(z0+z1)/2,rx=a,pah=0)
    for q in(-1,1):s.kutu(.04,l+.03,.18,C_,x=q*.29,y=(y0+y1)/2,z=(z0+z1)/2+.03,rx=a,pah=0)
for i in range(5):s.kutu(.62,.22,.05,'#8a5a34',x=1.75-i*.2,y=.2,z=.22+i*.26,rz=math.pi/2)
for q in(-1,1):s.boru((1.95,.2+q*.33,0),(.85,.2+q*.33,1.4),.028,'#6b7278').boru((1.95,.2+q*.33,.7),(.85,.2+q*.33,2.1),.02,A).boru((1.95,.2+q*.33,0),(1.95,.2+q*.33,.72),.02,A)
for x in(3.0,5.4): # salıncak
    for q in(-1,1):s.boru((x,q*.9,0),(x,0,2.3),.045,B_,10)
s.boru((2.95,0,2.3),(5.45,0,2.3),.045,B_,12)
for x in(3.7,4.7):
    for q in(-.2,.2):s.boru((x+q,0,2.28),(x+q,0,.52),.009,'#9aa0a4',5)
    s.kutu(.46,.18,.035,'#1f2123',x=x,z=.49)
s.bit()
# ---- bisiklet istasyonu
s=N('bisist');s.kutu(6.2,.35,.10,'#5d646a',pah=.02).kutu(.55,.28,1.55,'#2c6e9c',x=-3.5,pah=.03).kutu(.38,.02,.28,'#12181c',x=-3.5,y=-.145,z=1.05,pah=0).kutu(.40,.02,.14,'#e9e6de',x=-3.5,y=-.145,z=1.36,pah=0)
def bis(x,c):
    K='#1b1d1f'
    for y in(-.95,.08):
        s.yay((x,y,.34),.325,.017,K,n=18,eks='X',k=6);s.yay((x,y,.34),.30,.008,'#b9bec2',n=18,eks='X',k=5)
        for i in range(8):a=i*.785;s.boru((x,y,.34),(x,y+math.cos(a)*.30,.34+math.sin(a)*.30),.0025,'#b9bec2',3)
        s.boru((x-.05,y,.34),(x+.05,y,.34),.02,'#8f9498')
    s.boru((x,.08,.34),(x,-.02,.86),.016,c).boru((x,-.40,.31),(x,-.0,.74),.022,c).boru((x,-.40,.31),(x,-.62,.80),.018,c).boru((x,-.62,.72),(x,-.02,.84),.018,c).boru((x,-.95,.34),(x,-.40,.31),.011,c).boru((x,-.95,.34),(x,-.60,.72),.010,c).boru((x,-.62,.80),(x,-.66,.95),.014,'#b9bec2').kutu(.15,.27,.05,K,x=x,y=-.67,z=.94,pah=.02).boru((x,-.02,.86),(x,-.04,1.06),.013,'#b9bec2').boru((x-.28,-.10,1.07),(x+.28,-.10,1.07),.012,K).kutu(.34,.26,.02,'#5d646a',x=x,y=.16,z=.82).boru((x-.17,.03,.84),(x+.17,.03,.84+.0),.006,'#5d646a')
    for q in(-.16,.16):s.kutu(.01,.25,.20,'#5d646a',x=x+q,y=.16,z=.82,pah=0)
    s.sil(.09,.09,.01,'#8f9498',x=x,y=-.40,z=.31,n=14)
for i in range(6):
    x=-2.6+i*1.0;s.kutu(.12,.18,.72,'#3b4046',x=x,y=.0+.38-.35,z=.10,pah=.02)
    if i not in(2,):bis(x,['#d4552b','#2c6e9c','#e9e6de'][i%3])
s.bit()
# ---- kamelya (dört dikme, kiremitli kırma çatı, masa ve sıralar)
s=N('kamelya');AH='#7d4f2c';A2='#8f5f38'
s.kutu(3.6,3.6,.12,'#a5a097',pah=.02)
for x in(-1.5,1.5):
    for y in(-1.5,1.5):s.kutu(.14,.14,2.3,AH,x=x,y=y,z=.12,pah=.015).boru((x,y,1.75),(x*.68,y,2.32),.035,AH).boru((x,y,1.75),(x,y*.68,2.32),.035,AH)
for q in(-1.5,1.5):s.kutu(3.5,.12,.16,AH,y=q,z=2.36).kutu(.12,3.5,.16,AH,x=q,z=2.36)
s.sil(2.95,.05,1.05,'#a4482f',z=2.5,n=4);s.o[-1].data.transform(Matrix.Rotation(math.pi/4,4,'Z'))
for i in range(4):
    a=i*math.pi/2+math.pi/4;s.boru((math.cos(a)*2.9,math.sin(a)*2.9,2.56),(0,0,3.6),.05,'#8f3b26',8)
    for j in range(1,7):
        k=1-j/7.0;w=2*2.95*.7071*k;y=2.95*.7071*k;z=2.5+1.05*(j/7.0)
        o=s.kutu(w,.035,.03,'#8f3b26',y=-y-.01,z=z,pah=0).o[-1];o.data.transform(Matrix.Rotation(i*math.pi/2,4,'Z'))
s.kutu(1.5,.75,.05,A2,z=.82);s.kutu(.12,.5,.7,AH,x=-.5,z=.12).kutu(.12,.5,.7,AH,x=.5,z=.12)
for q in(-1,1):
    s.kutu(1.5,.32,.05,A2,y=q*.80,z=.54)
    for x in(-.55,.55):s.kutu(.08,.26,.42,AH,x=x,y=q*.80,z=.12)
s.bit()
# ---- üst geçit: tabla modülü (4 m) ve merdiven kulesi
ST='#4f6f86';s=N('ugtabla');s.kutu(4.0,2.6,.16,'#9b978d',z=0,pah=.015)
for q in(-1.28,1.28):
    s.kutu(4.0,.12,.42,ST,y=q,z=-.40,pah=.012).boru((-2,q,1.16),(2,q,1.16),.028,'#c9cdd0').boru((-2,q,.70),(2,q,.70),.016,'#c9cdd0').boru((-2,q,.34),(2,q,.34),.016,'#c9cdd0')
    for i in range(3):s.boru((-2+i*2.0,q,.1),(-2+i*2.0,q,1.18),.026,'#c9cdd0')
for i in range(5):s.kutu(.10,2.5,.22,ST,x=-1.8+i*.9,z=-.24,pah=0)
s.bit(0)
s=N('ugkule') # merdiven +x yönünde iner; üst sahanlık (0,0,5.6)
H=5.6;n=32;L=n*.30
for x in(-.9,.9):s.sil(.20,.20,H-.35,ST,x=x-.1,n=16);s.kutu(.62,.62,.12,'#9b978d',x=x-.1,pah=.02)
s.kutu(2.6,2.6,.16,'#9b978d',z=H-.16,pah=.015)
for i in range(n):s.kutu(.32,1.9,.05,'#a5a197',x=1.3+(i+.5)*.30,z=H-(i+1)*H/n-.02,pah=.006)
for q in(-1,1):
    P=[(1.25,H-.42),(1.25+L,-.12),(1.25+L,.16),(1.25,H-.10)];bm=bmesh.new();a=[bm.verts.new((p[0],q*.98-.035,max(0,p[1]))) for p in P];b=[bm.verts.new((p[0],q*.98+.035,max(0,p[1]))) for p in P];bm.faces.new(a);bm.faces.new(b[::-1])
    for i in range(4):bm.faces.new((a[(i+1)%4],a[i],b[i],b[(i+1)%4]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);s._ek(bm,ST,Matrix(),0,0)
    for z in(.52,1.0):s.boru((1.3,q*.98,H+z),(1.3+L,q*.98,z),.022,'#c9cdd0')
    for i in range(9):s.boru((1.3+i*L/8,q*.98,H-i*H/8),(1.3+i*L/8,q*.98,H-i*H/8+1.02),.02,'#c9cdd0',6)
    s.boru((1.3+L*.5,q*.6,0),(1.3+L*.5,q*.6,H*.5-.3),.09,ST,12)
for z in(.55,1.16):s.boru((-1.28,-1.28,H+z),(-1.28,1.28,H+z),.022,'#c9cdd0')
s.bit()
# ---- parmak iskele (12 m), çelik kazık, ahşap tabla, usturmaça
s=N('iskele')
for i in range(40):s.kutu(.28,2.2,.05,['#8a6a48','#7d5f40','#96755a'][i%3],x=.15+i*.30,z=1.05,pah=.008)
for q in(-.95,.95):s.kutu(12,.16,.22,'#5f4a34',x=6,y=q,z=.82)
for x in(.8,4.4,8.0,11.6):
    for q in(-1.02,1.02):s.sil(.13,.13,4.4,'#4b5257',x=x,y=q,z=-3.0,n=12);s.sil(.14,.14,.05,'#c9b23a',x=x,y=q,z=1.4,n=12)
    s.kutu(.14,2.2,.16,'#4b5257',x=x,z=.68)
for x in(2.6,6.2,9.8):s.yay((x,-1.22,.72),.24,.085,'#1b1d1f',n=14,eks='Y',k=8)
s.bit(0)
# ---- futbol kalesi
s=N('kale')
for q in(-3.66,3.66):s.boru((q,0,0),(q,0,2.44),.06,'#f2f2ee',12).boru((q,0,2.44),(q,1.1,2.3),.02,'#c9cdd0').boru((q,1.1,2.3),(q,1.9,0),.02,'#c9cdd0').boru((q,0,.02),(q,1.9,.02),.02,'#c9cdd0')
s.boru((-3.66,0,2.44),(3.66,0,2.44),.06,'#f2f2ee',12).boru((-3.66,1.9,.02),(3.66,1.9,.02),.02,'#c9cdd0')
for i in range(25):x=-3.66+i*.305;s.boru((x,1.1,2.3),(x,1.9,.02),.005,'#e6e8e6',3).boru((x,0,2.44),(x,1.1,2.3),.005,'#e6e8e6',3)
for j in range(8):t=j/8;s.boru((-3.66,1.1+.8*t,2.3*(1-t)),(3.66,1.1+.8*t,2.3*(1-t)),.005,'#e6e8e6',3)
s.bit(0,0)
for o in bpy.data.objects:o.select_set(o.type=='MESH')
bpy.ops.export_scene.gltf(filepath='/home/claude/vira21/games/trabzon-bisiklet/model_sahil.glb',export_format='GLB',use_selection=True,export_yup=True,export_vertex_color='ACTIVE',export_materials='NONE',export_texcoords=False,export_apply=False)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/blend/sahil.blend')
