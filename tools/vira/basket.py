import bpy as b,math,random,os
from mathutils import Vector
from math import sin,cos,pi
b.ops.wm.read_factory_settings(use_empty=True)
V=[];F=[];C=[];UV=[]
random.seed(61)
def ring(path,r,c,n=5,loop=False):
 start=len(V);pts=list(map(Vector,path))
 for i,p in enumerate(pts):
  t=(pts[(i+1)%len(pts) if loop else min(i+1,len(pts)-1)]-pts[i-1 if i or loop else 0]).normalized()
  u=t.cross(Vector((0,0,1)) if abs(t.z)<.96 else Vector((1,0,0))).normalized();w=t.cross(u)
  for j in range(n):
   a=j*2*pi/n;V.append(p+r*(cos(a)*u+sin(a)*w));UV.append((i/len(pts),j/n))
   C.append(tuple(v*(.68+.32*min(1,max(0,(p.z+.1)*5))) for v in c)+(1,))
   if i or loop:
    h=start+i*n;k=start+((i-1)%len(pts))*n;l=(j+1)%n
    F.append((k+j,k+l,h+l,h+j))
def edge(a,z,d=0):
 def sq(x):return math.copysign(abs(x)**.55,x)
 return ((.153+z*.15+d)*sq(cos(a)),(.107+z*.12+d)*sq(sin(a)),z)
def rim(z,r,c):
 ring([edge(j*pi/32,z) for j in range(64)],r,c,5,True)
brown=(.23,.073,.018);gold=(.59,.28,.066)
for i in range(10):
 z=-.086+i*.018
 ring([edge(j*pi/32,z,(-1)**i*.003*cos(j*pi/2)) for j in range(64)],.0088,random.choice([gold,(.45,.19,.052),(.52,.22,.057)]),4,True)
for j in range(32):ring([edge(j*pi/16,z) for z in (-.094,.09)],.004,brown)
for z in [-.094,.087,.098]:rim(z,.007,brown if z<.09 else gold)
def oval(p,s,col,n=12):
 k=len(V)
 for i in range(9):
  a=(i+.01)/8.02*pi
  for j in range(n):
   q=2*pi*j/n;V.append((p[0]+s[0]*sin(a)*cos(q),p[1]+s[1]*sin(a)*sin(q),p[2]-s[2]*cos(a)));C.append((*col,1));UV.append((j/n,i/8))
   if i:
    h=k+i*n;l=(j+1)%n;F.append((h-n+j,h-n+l,h+l,h+j))
oval((0,0,-.084),(.147,.104,.015),brown)
for x in [-.08,.08]:
 ring([(x,.11,.08),(x,.135,.1),(x,.15,.1),(x,.17,.04),(x,.17,-.09)],.006,(.045,.035,.025))
for j in range(3):
 z=.062+j*.032
 ring([edge(k*pi/32,z-.075,.009) for k in range(64)],.004,[(.26,.009,.028),(.05,.38,.62),(.26,.009,.028)][j],4,True)
for j in range(4):
 x=.031+.079*(j%2);y=-.043+.084*(j//2);z=.106+.009*j
 oval((x,y,z),(.043,.044,.041),(.86,.128+.042*j,.004))
 ring([(x,y,z+.036),(x-.008,y,z+.052)],.002,brown)
 oval((x+.012,y,z+.047),(.023,.009,.004),(.033,.14,.006))
for j in range(2):
 y=-.045+.088*j
 oval((-.071,y,.102),(.066,.051,.061),(.63,.236,.039))
 for x in [-.103,-.071,-.039]:
  ring([(x+.009*sin(k*.48),y+.046*sin(k*.48),.102+.061*cos(k*.48)-.008*(x!=-.071)) for k in range(-2,3)],.003,(.93,.58,.21))
mesh=b.data.meshes.new('Hasir');mesh.from_pydata(V,[],F);mesh.update()
uv=mesh.uv_layers.new();cl=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
for i,c in enumerate(C):cl.data[i].color=c
for l in mesh.loops:uv.data[l.index].uv=UV[l.vertex_index]
for f in mesh.polygons:f.use_smooth=True
ob=b.data.objects.new('Trabzon',mesh);sc=b.context.scene;sc.collection.objects.link(ob)
mat=b.data.materials.new('Reed');mat.use_nodes=True;nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF');vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Color';nt.links.new(vc.outputs[0],bs.inputs[0]);bs.inputs['Roughness'].default_value=.64;mesh.materials.append(mat)
out=os.getcwd()+'/'
b.ops.export_scene.gltf(filepath=out+'basket.glb',export_format='GLB',export_yup=True)
b.data.objects.remove(ob,do_unlink=True);b.ops.import_scene.gltf(filepath=out+'basket.glb')
print('CHECK',len(b.context.selected_objects[0].data.polygons))
def aim(o):o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add(location=(.39,-.69,.35));sc.camera=b.context.object;aim(sc.camera);sc.camera.data.lens=55
b.ops.object.light_add(type='AREA',location=(-.25,-.35,.65));a=b.context.object;aim(a);a.data.energy=12;a.data.size=.44
sc.world=b.data.worlds.new('sky');sc.world.color=(.23,.31,.42)
sc.render.engine='CYCLES';sc.cycles.samples=32;sc.cycles.use_denoising=False;sc.render.resolution_x=480;sc.render.resolution_y=340;sc.render.filepath=out+'check.png';b.ops.render.render(write_still=True)
