import sys
sys.argv.append('seq=1');exec(open(sys.argv[0].replace('scale.py','scena.py')).read())
for o in list(bpy.data.objects):
    if o.type not in('CAMERA','LIGHT'): bpy.data.objects.remove(o,do_unlink=True)
M['rail']=mat('rail','#EE5F90',.35);M['fl']=mat('fl','#FFFFFF',.9)
r,h,w=.3,.2,.9
def blk(x,y,z,sx,sy): box('green',(x,y,(z-.05)/2),(sx,sy,z-.05),0);box('step',(x,y,z-.025),(sx+.02,sy+.02,.05),.01)
def rail(p): tube('rail',p,.045)
def poly3(p):
    cu=bpy.data.curves.new('c','CURVE');cu.dimensions='3D';cu.bevel_depth=.05;cu.use_fill_caps=True;s=cu.splines.new('POLY');s.points.add(len(p)-1)
    for q,c in zip(s.points,p):q.co=(*c,1)
    o=bpy.data.objects.new('t',cu);sc.collection.objects.link(o);add(o,'rail')
def arc(cx,cy,R,a0,a1,z,n=14): return [(cx+R*math.cos(math.radians(a0+(a1-a0)*i/n)),cy+R*math.sin(math.radians(a0+(a1-a0)*i/n)),z) for i in range(n+1)]
k=arg('kind','dritta');u=.28
if k=='dritta':
    for i in range(8): blk(i*r-1.05,0,(i+1)*h,r,w)
    poly3([(-1.3,-w/2+.08,h*.4+u),(1.1,-w/2+.08,8*h+u)])
elif k=='curva':
    for i in range(4): blk(-1.35+i*r,-.6,(i+1)*h,r,w)
    z=5*h;blk(-1.35+4*r-.15+w/2,-.6,z,w,w);cx=-1.35+4*r-.15+w/2
    for i in range(4): blk(cx,-.6+w/2+r/2+i*r,z+(i+1)*h,w,r)
    e=.08;X=cx+w/2-e;Y=-.6-w/2+e
    poly3([(-1.6,Y,h*.3+u),(cx-w/2,Y,4.6*h+u+.06)]+arc(X-.4,Y+.4,.4,-90,0,z+u+.03)+[(X,-.6+w/2+.1,z+u+.12),(X,-.6+w/2+4*r,z+4*h+u)])
else:
    n=5
    for i in range(n): blk(-.95+i*r,-.5,(i+1)*h,r,w)
    x=-.95+n*r-.15+w/2;z=(n+1)*h;blk(x,0,z,w,2*w)
    for i in range(n): blk(x-w/2-r/2-i*r,.5,z+(i+1)*h,r,w)
    z2=z+(n+1)*h;blk(x-w/2-n*r-w/2,.5,z2,w,w)
    Y=-.5-w/2+.08;X=x+w/2-.08
    poly3([(-1.2,Y,h*.3+u),(x-w/2,Y,n*h+u+.1)]+arc(X-.35,Y+.35,.35,-90,0,z+u)+arc(X-.35,.95-.08-.35,.35,0,90,z+u)+[(x-w/2,.87,z+u+.1),(x-w/2-n*r,.87,z2+u),(x-w/2-n*r-w*.8,.87,z2+u)])
box('fl',(0,0,-.05),(30,30,.1),0)
d=Vector((-.42,.72,-.52)).normalized() if k!='dritta' else Vector((-.3,.8,-.45)).normalized()
z0={'dritta':.75,'curva':.85,'piani':1.15}[k];co.location=Vector({'dritta':(.1,0,z0),'curva':(-.1,.1,z0+.05),'piani':(-.45,.1,1.0)}[k])-d*14;co.rotation_euler=d.to_track_quat('-Z','Y').to_euler();cam.ortho_scale={'dritta':3.6,'curva':4.5,'piani':5.9}[k]
sc.view_settings.exposure=.15;sc.render.filepath=arg('out','x');bpy.ops.render.render(write_still=True)
