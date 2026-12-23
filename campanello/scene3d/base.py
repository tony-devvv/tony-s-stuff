# Funzioni comuni alle scene. Uso: python scena.py -- chiave=valore ...
import bpy,math,sys,os,random
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def arg(k,d):
    for a in A:
        if a.startswith(k+'='): return type(d)(a.split('=',1)[1])
    return d
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;M={}
def lin(h):
    h=h.lstrip('#');f=lambda c:(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)
    return tuple(f(int(h[i:i+2],16)/255) for i in(0,2,4))+(1,)
def mat(n,c,r=.5,**k):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(c);b.inputs['Roughness'].default_value=r
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    M[n]=m;return m
def emi(n,c,e):
    m=mat(n,c,.4);b=m.node_tree.nodes['Principled BSDF'];b.inputs['Emission Color'].default_value=lin(c);b.inputs['Emission Strength'].default_value=e;return m
def varia(m,q=.25):
    # ogni oggetto un tono leggermente diverso
    t=M[m].node_tree;b=t.nodes['Principled BSDF'];i=t.nodes.new('ShaderNodeObjectInfo');h=t.nodes.new('ShaderNodeHueSaturation')
    r=t.nodes.new('ShaderNodeMapRange');r.inputs[3].default_value=1-q;r.inputs[4].default_value=1+q
    h.inputs['Color'].default_value=b.inputs['Base Color'].default_value;t.links.new(i.outputs['Random'],r.inputs[0]);t.links.new(r.outputs[0],h.inputs['Value']);t.links.new(h.outputs[0],b.inputs['Base Color'])
def add(o,m,parent=None):
    o.data.materials.append(M[m])
    if parent: o.parent=parent
    return o
def box(m,c,s,bev=.004,rot=(0,0,0),parent=None,seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c,rotation=rot);o=bpy.context.object;o.scale=s
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bev: b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg;bpy.ops.object.shade_smooth()
    return add(o,m,parent)
def cil(m,c,r,d,rot=(0,0,0),bev=0,parent=None,v=48):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d,location=c,rotation=rot,vertices=v);o=bpy.context.object
    bpy.ops.object.shade_smooth_by_angle(angle=.6)
    if bev: b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=4;b.limit_method='ANGLE'
    return add(o,m,parent)
def sfera(m,c,r,s=(1,1,1),parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=c,segments=40,ring_count=20);o=bpy.context.object;o.scale=s;bpy.ops.object.shade_smooth();return add(o,m,parent)
def poli(m,pts,a,b,asse='y',parent=None):
    n=len(pts);P=(lambda u,v,w:(u,w,v)) if asse=='y' else (lambda u,v,w:(w,u,v))
    v=[P(x,z,a) for x,z in pts]+[P(x,z,b) for x,z in pts]
    f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    me=bpy.data.meshes.new('p');me.from_pydata(v,[],f);me.validate();o=bpy.data.objects.new('p',me);sc.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');return add(o,m,parent)
def vuoto(l=(0,0,0),parent=None):
    o=bpy.data.objects.new('v',None);o.location=l;sc.collection.objects.link(o);o.parent=parent;return o
def mondo(c,f):
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=lin(c);b.inputs[1].default_value=f;return b
def sole(dire,e,c='#FFF0D8',ang=3):
    s=bpy.data.lights.new('s','SUN');s.energy=e;s.angle=math.radians(ang);s.color=lin(c)[:3];o=bpy.data.objects.new('s',s);o.rotation_euler=Vector(dire).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(o);return o
def area(l,verso,e,sx,sy,c='#FFFFFF'):
    s=bpy.data.lights.new('a','AREA');s.energy=e;s.shape='RECTANGLE';s.size=sx;s.size_y=sy;s.color=lin(c)[:3];o=bpy.data.objects.new('a',s);o.location=l;o.rotation_euler=(Vector(verso)-Vector(l)).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(o);return o
def camera(tg,yaw,pit,scala,dist=20,orto=True,lente=50):
    c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co
    yaw,pit=math.radians(yaw),math.radians(pit);d=Vector((math.sin(yaw)*math.cos(pit),math.cos(yaw)*math.cos(pit),-math.sin(pit)))
    co.location=Vector(tg)-d*dist;co.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
    if orto: c.type='ORTHO';c.ortho_scale=scala
    else: c.lens=lente
    return co
def rendi(out,w,h,spp=48,alfa=False,exp=0.,look='Standard'):
    sc.render.engine='CYCLES';sc.cycles.samples=arg('spp',spp);sc.cycles.use_denoising=True;sc.cycles.max_bounces=arg('rimbalzi',6);sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=arg('soglia',.03);sc.cycles.caustics_reflective=False;sc.cycles.caustics_refractive=False
    k=arg('k',1.);sc.render.resolution_x=int(w*k);sc.render.resolution_y=int(h*k);sc.view_settings.view_transform=look;sc.view_settings.exposure=exp
    sc.render.film_transparent=alfa;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA' if alfa else 'RGB'
    sc.render.use_persistent_data=True;sc.render.filepath=out;bpy.ops.render.render(write_still=True)
