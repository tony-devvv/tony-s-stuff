exec(open(__file__.replace('citofono.py','base.py')).read())
# Pulsantiera in ottone su listelli di klinker. Vista frontale: le targhette HTML ci stanno sopra al millimetro.
R=random.Random(4);MOB=arg('mob',0);ACC=arg('acceso',0)
mat('klinker','#5A1225',.13,Coat_Weight=.8,Coat_Roughness=.04);varia('klinker',.38)
mat('fuga','#2A0A13',.9);mat('ottone','#E3A95A',.27,Metallic=1);mat('ottone2','#F2BE74',.18,Metallic=1);mat('scuro','#1A0C10',.6)
emi('targa','#FFE58A',1.15 if ACC else 0.);
if not ACC: M['targa'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=lin('#D9CDA6')
W,H=(4.0,2.3) if not MOB else (1.5,1.9)
tw,th,g=.075,.30,.010
nx=int(W/(tw+g))+4;nz=int(H/(th+g))+4
bpy.ops.mesh.primitive_cube_add(size=1);proto=bpy.context.object;proto.scale=(tw,.03,th);bpy.ops.object.transform_apply(scale=True);b=proto.modifiers.new('b','BEVEL');b.width=.007;b.segments=3;bpy.ops.object.shade_smooth();add(proto,'klinker')
for i in range(-nx//2,nx//2+1):
    off=(i%2)*.5*(th+g)
    for j in range(-nz//2-1,nz//2+2):
        o=proto.copy();o.location=(i*(tw+g),R.uniform(-.002,.002),j*(th+g)+off);o.rotation_euler=(R.uniform(-.012,.012),0,R.uniform(-.022,.022));sc.collection.objects.link(o)
proto.location=(0,5,0);box('fuga',(0,.03,0),(W+1,.03,H+1),0)
px=0 if MOB else arg('px',.98)
PW,PH=1.16,1.70
box('ottone',(px,-.035,0),(PW,.05,PH),.022,seg=6);box('ottone2',(px,-.062,0),(PW-.07,.008,PH-.07),.012,seg=4)
for sx in(-1,1):
    for sz in(-1,1):
        cil('ottone2',(px+sx*(PW/2-.065),-.068,sz*(PH/2-.065)),.017,.012,(math.pi/2,0,0),.004);box('scuro',(px+sx*(PW/2-.065),-.0745,sz*(PH/2-.065)),(.024,.002,.004),0,rot=(0,R.uniform(0,3),0))
# altoparlante
for r in range(5):
    for c in range(19): cil('scuro',(px+(c-9)*.044,-.0665,.655-r*.036),.0125,.004,(math.pi/2,0,0),v=20)
# quattro righe: targhetta e pulsante
for k in range(4):
    z=.325-k*.285
    box('ottone',(px-.115,-.068,z),(.80,.012,.215),.016,seg=5);box('scuro',(px-.115,-.0735,z),(.765,.004,.18),.006);box('targa',(px-.115,-.0765,z),(.75,.006,.165),.004)
    cil('ottone',(px+.43,-.070,z),.088,.02,(math.pi/2,0,0),.006);cil('scuro',(px+.43,-.0805,z),.070,.002,(math.pi/2,0,0));cil('ottone2',(px+.43,-.090,z),.062,.03,(math.pi/2,0,0),.014)
mondo('#EFE2DC',.46)
area((-2.6,-2.6,2.4),(0,0,0),175,1.0,2.6,'#FFF1DC');area((2.8,-3.2,.6),(.5,0,0),46,.7,2.4,'#C4E0EE')
camera((0,0,0),0,0,W if W>H else H,dist=10)
rendi(arg('out','/tmp/x.png'),2000 if not MOB else 1080,1150 if not MOB else 1368,64)
