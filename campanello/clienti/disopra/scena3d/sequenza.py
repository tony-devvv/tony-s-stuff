import sys,os
sys.argv.append('seq=1');exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'scena.py')).read())
from bpy_extras.object_utils import world_to_camera_view as wv
out=arg('dir','x');os.makedirs(out,exist_ok=True);N=arg('n',80);t0,t1=arg('t0',.22),arg('t1',.95)
kids=[o for o in sc.objects if o.parent==E]
for o in kids:o.hide_render=True
sp=sc.cycles.samples;sc.cycles.samples=96;sc.render.filepath=out+'/bg.png';bpy.ops.render.render(write_still=True)
for o in kids:o.hide_render=False
sc.cycles.samples=sp;R=sc.render;R.image_settings.color_mode='RGBA'
for i in range(N):
    u=i/(N-1);u=u*u*u*(u*(6*u-15)+10)*.5+u*.5 if False else (u*u*(3-2*u))
    place(t0+(t1-t0)*u);bpy.context.view_layer.update()
    p=[wv(sc,co,o.matrix_world@Vector(c)) for o in kids for c in o.bound_box]
    x=[q.x for q in p];y=[q.y for q in p]
    R.use_border=True;R.use_crop_to_border=False;a=R.resolution_y/R.resolution_x
    m=.03;R.border_min_x=max(0,min(x)-m);R.border_max_x=min(1,max(x)+m*3.2);R.border_min_y=max(0,min(y)-m*2.5);R.border_max_y=min(1,max(y)+m)
    R.filepath=f'{out}/f{i:03d}.png';bpy.ops.render.render(write_still=True)
