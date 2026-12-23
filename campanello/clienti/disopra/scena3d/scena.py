import bpy,math,sys,os
from mathutils import Vector,Matrix
A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def arg(k,d):
    for a in A:
        if a.startswith(k+'='): return type(d)(a.split('=',1)[1])
    return d
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
RUN,RISE=.28,.17; SL=math.atan2(RISE,RUN)
def lin(h):
    h=h.lstrip('#');f=lambda c:(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)
    return tuple(f(int(h[i:i+2],16)/255) for i in(0,2,4))+(1,)
def mat(n,c,r=.5,**k):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(c);b.inputs['Roughness'].default_value=r
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
def graniglia(n,base,specks,scale=38):
    m=mat(n,base,.32);t=m.node_tree;N=t.nodes;L=t.links;b=N['Principled BSDF']
    co=N.new('ShaderNodeTexCoord');prev=None
    for i,(c,s,th) in enumerate(specks):
        v=N.new('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=scale*s;v.inputs['Randomness'].default_value=1
        mp=N.new('ShaderNodeMapping');mp.inputs['Location'].default_value=(i*3.1,i*1.7,i*.9);L.new(co.outputs['Object'],mp.inputs[0]);L.new(mp.outputs[0],v.inputs['Vector'])
        lt=N.new('ShaderNodeMath');lt.operation='LESS_THAN';lt.inputs[1].default_value=th;L.new(v.outputs['Distance'],lt.inputs[0])
        mx=N.new('ShaderNodeMix');mx.data_type='RGBA';L.new(lt.outputs[0],mx.inputs[0])
        if prev: L.new(prev,mx.inputs[6])
        else: mx.inputs[6].default_value=lin(base)
        mx.inputs[7].default_value=lin(c);prev=mx.outputs[2]
    L.new(prev,b.inputs['Base Color']);return m
GREEN=arg('green','#1F7A5C');SEAT=arg('seat','#F08FB0');PL=arg('plaster','#E9EFE8')
M=dict(green=mat('green',GREEN,.16,Coat_Weight=.6,Coat_Roughness=.05),plaster=mat('pl',PL,.9),
 step=graniglia('step','#DDDCD4',[('#8E9A92',1,.26),('#5C6B62',1.7,.24),('#F6F5F0',1.3,.3),('#C98A93',2.1,.18)]),
 side=mat('side',arg('side','#F6C6D4'),.85),seat=mat('seat',SEAT,.85,Sheen_Weight=.7,Sheen_Roughness=.35),
 body=mat('body','#F3F4F0',.28,Coat_Weight=.4),metal=mat('metal','#C9CEC9',.3,Metallic=.9),wood=mat('wood','#A4643A',.4),
 dark=mat('dark','#24352E',.5),brass=mat('brass','#D9A441',.25,Metallic=1),paper=mat('paper','#F4C64E',.8),door=mat('door','#F3F5F0',.35))
def add(o,m,parent=None):
    o.data.materials.append(M[m])
    if parent: o.parent=parent
    return o
def box(m,c,s,bev=.004,rot=(0,0,0),parent=None,seg=4,sub=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c,rotation=rot);o=bpy.context.object;o.scale=s
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bev: b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg
    if sub: x=o.modifiers.new('s','SUBSURF');x.levels=x.render_levels=sub
    if bev: bpy.ops.object.shade_smooth()
    return add(o,m,parent)
def tube(m,pts,r,parent=None,res=16):
    cu=bpy.data.curves.new('c','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=6;cu.use_fill_caps=True;cu.resolution_u=res
    s=cu.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
    for p,q in zip(s.bezier_points,pts): p.co=q;p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new('t',cu);sc.collection.objects.link(o);return add(o,m,parent)
def poly(m,pts,y0,y1,parent=None):
    n=len(pts);v=[(x,y0,z) for x,z in pts]+[(x,y1,z) for x,z in pts]
    f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    me=bpy.data.meshes.new('p');me.from_pydata(v,[],f);me.validate();o=bpy.data.objects.new('p',me);sc.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');return add(o,m,parent)
# scala: gradino i occupa x[i*RUN,(i+1)*RUN], z=(i+1)*RISE ; muro y=.5
NS=13;W=.5
for i in range(NS):
    x=i*RUN;z=(i+1)*RISE
    box('step',(x+RUN/2-.012,0,z-.02),(RUN+.03,1.04,.04),.008)
TX=NS*RUN;TZ=NS*RISE
prof=[(0,0)]
for i in range(NS): prof+=[(i*RUN,(i+1)*RISE-.04),((i+1)*RUN,(i+1)*RISE-.04)]
prof+=[(TX+5,TZ-.04),(TX+5,0)]
poly('side',prof,-.48,.5)
box('step',(TX+1.5,0,TZ-.02),(3.03,1.04,.04),.008);pass
box('step',(-3,-2,-.03),(6,10,.06),0);box('step',(6,-3.6,-.03),(12,6.2,.06),0)
# muro
box('plaster',(0,W+.1,3),(24,.2,8),0)
H=1.02
poly('green',[(-9,0),(-9,H),(-.12,H),(TX-.12,TZ+H),(TX+6,TZ+H),(TX+6,0)],W-.012,W+.02)

# corrimano
hr=[(-.55,.9),(-.2,.92),(.1,1.05),(TX-.4,TZ+.72),(TX-.05,TZ+.9),(TX+.4,TZ+.93)]
# porta in cima
dx=TX+.95
box('door',(dx,W-.02,TZ+1.05),(.9,.05,2.1),.006)
box('green',(dx,W-.035,TZ+1.08),(1.06,.03,2.2),.006)
box('door',(dx,W-.06,TZ+1.03),(.84,.04,2.06),.006)
for zz,h in((TZ+1.52,.8),(TZ+.55,.7)): box('door',(dx,W-.085,zz),(.6,.02,h),.012)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.035,location=(dx-.34,W-.13,TZ+1.02));bpy.ops.object.shade_smooth();add(bpy.context.object,'brass')
# rotaia
def on(x): return (x/RUN)*RISE+RISE
x0,x1=-.42,TX-.02
L=math.hypot(x1-x0,on(x1)-on(x0));cx=(x0+x1)/2
box('metal',(cx,.4,on(cx)+.11),(L,.05,.1),.012,rot=(0,-SL,0));box('body',(cx,.372,on(cx)+.11),(L-.02,.012,.05),.004,rot=(0,-SL,0))
for i in(0,3,6,9,12): box('metal',(i*RUN+.17,.4,(i+1)*RISE+.06),(.05,.06,.14),.006)
# poltrona: origine sul binario
E=bpy.data.objects.new('chair',None);sc.collection.objects.link(E)
def cb(m,c,s,b=.02,**k): return box(m,c,s,b,parent=E,**k)
cb('body',(0,.33,.12),(.30,.13,.34),.05,seg=8);cb('dark',(0,.262,.12),(.10,.01,.012),.004)
cb('body',(0,.2,.36),(.1,.2,.16),.035,seg=8);cb('body',(0,.14,.435),(.34,.36,.05),.02,seg=6)
cb('seat',(0,.1,.505),(.50,.47,.115),.052,seg=10)
o=cb('seat',(0,.335,.83),(.47,.115,.56),.056,seg=10,rot=(-.13,0,0))
tube('seat',[(-.2,.283,.62),(0,.278,.6),(.2,.283,.62)],.006,E)
for s in(-1,1):
    tube('body',[(s*.275,.33,.62),(s*.292,.3,.72),(s*.295,.18,.755),(s*.295,-.06,.755)],.021,E)
    cb('seat',(s*.295,.03,.785),(.075,.33,.05),.024,seg=8)
    cb('body',(s*.268,.3,.6),(.03,.07,.14),.014)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.022,location=(.295,-.13,.79));bpy.ops.object.shade_smooth();j=add(bpy.context.object,'dark',E)
for s in(-1,1): tube('body',[(s*.09,.2,.36),(s*.1,.06,.2),(s*.1,-.02,.045)],.016,E)
cb('body',(0,-.04,.03),(.36,.27,.03),.014,seg=6);cb('dark',(0,-.045,.048),(.3,.2,.006),.003)
E.scale=(1.18,)*3
def place(t,a=.62,b=TX-1.0):
    x=a+(b-a)*t;E.location=(x,-.02,on(x)-.02)
# quadri
def quadro(x,z,w,h,m,m2):
    box('wood',(x,W-.015,z),(w,.03,h),.004);box('door',(x,W-.032,z),(w-.03,.006,h-.03),0);box(m,(x,W-.037,z-h*.08),(w*.55,.004,h*.45),.0);
    bpy.ops.mesh.primitive_cylinder_add(radius=w*.13,depth=.006,location=(x+w*.08,W-.04,z+h*.14),rotation=(math.pi/2,0,0));add(bpy.context.object,m2)
if arg('quadri',1): quadro(TX-1.12,TZ+1.22,.28,.28,'paper','dark')
# pantofole in cima
for k,(px,ry) in enumerate(((TX+.34,.25),(TX+.5,.1))):
    box('dark',(px,-.12,TZ+.012),(.1,.26,.022),.01,rot=(0,0,ry));o=box('seat',(px+(.035 if k==0 else .012),-.19,TZ+.045),(.1,.13,.06),.028,rot=(0,0,ry),seg=8)
# luce
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.86,.94,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=arg('amb',.55)
sun=bpy.data.lights.new('sun','SUN');sun.energy=arg('sun',2.6);sun.angle=math.radians(5);sun.color=(1,.94,.84);so=bpy.data.objects.new('sun',sun);so.rotation_euler=Vector((.62,.75,-.85)).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(so)
# camera ortografica: la traslazione della poltrona resta costante sullo schermo
cam=bpy.data.cameras.new('c');cam.type='ORTHO';co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
yaw,pit=math.radians(arg('yaw',14.)),math.radians(arg('pit',15.))
d=Vector((math.sin(yaw)*math.cos(pit),math.cos(yaw)*math.cos(pit),-math.sin(pit)))
tg=Vector((arg('tx',1.55),0,arg('tz',1.75)));co.location=tg-d*14;co.rotation_euler=d.to_track_quat('-Z','Y').to_euler();cam.ortho_scale=arg('scale',5.6)
sc.render.engine='CYCLES';sc.cycles.samples=arg('spp',48);sc.cycles.use_denoising=True;sc.cycles.max_bounces=6
sc.render.resolution_x=arg('w',960);sc.render.resolution_y=arg('h',540);sc.view_settings.view_transform='AgX' if arg('agx',0) else 'Standard';sc.render.film_transparent=False
sc.view_settings.exposure=arg('exp',0.)
sc.render.image_settings.file_format='PNG'
if __name__=='__main__' and not arg('seq',0):
    place(arg('t',.6));sc.render.filepath=arg('out','/tmp/x.png');bpy.ops.render.render(write_still=True)
