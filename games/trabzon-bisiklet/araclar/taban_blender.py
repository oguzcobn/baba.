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
