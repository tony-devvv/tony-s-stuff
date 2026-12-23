exec(open(__file__.replace('casa.py','base.py')).read())
# La stessa casa a ogni ora: sole, ombre, luci e auto cambiano. Fondo trasparente, le ombre restano nell'alfa.
mat('muro','#FFFFFF',.9);mat('coppo','#D65A32',.75);varia('coppo',.16);mat('legno','#7A4A2C',.6);mat('pannello','#141F45',.12,Coat_Weight=1.,Coat_Roughness=.03);mat('griglia','#7F8FC0',.3,Metallic=.6);mat('telaio','#D7DBE2',.3,Metallic=.9)
mat('persiana','#2A1A4A',.5);mat('auto','#C8431F',.22,Coat_Weight=1.);mat('gomma','#1C1626',.7);mat('vetroauto','#26314F',.08,Coat_Weight=1.);mat('cromo','#E8E8EE',.2,Metallic=1);mat('pianta','#3E7B4F',.8);mat('vaso','#C8431F',.8);mat('pietra','#EDE6DC',.9);mat('panno1','#C3B1E1',.9);mat('panno2','#FFC72C',.9);mat('panno3','#FFFFFF',.9)
emi('finestra','#FFD98A',0.);fin=M['finestra'].node_tree.nodes['Principled BSDF']
mat('suolo','#FFFFFF',1.);bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,0));s=bpy.context.object;add(s,'suolo');s.is_shadow_catcher=True
LX,LY,HZ=5.2,4.0,2.7;P=math.radians(24);OV=.38
box('muro',(0,0,HZ/2),(LX,LY,HZ),.02)
hh=math.tan(P)*LY/2;poli('muro',[(-LY/2,HZ),(LY/2,HZ),(0,HZ+hh)],-LX/2,LX/2,'x')
# falda sud verso la camera (-y)
def falda(seg):
    e=vuoto((0,0,HZ+hh+.03));e.rotation_euler=(P if seg<0 else -P,0,0);return e
L=(LY/2+OV)/math.cos(P)
for seg in(-1,1):
    e=falda(seg);box('coppo',(0,seg*L/2,.0),(LX+2*OV,L,.06),.01,parent=e)
    n=26;pas=(LX+2*OV)/n;rn=7;pl=L/rn
    bpy.ops.mesh.primitive_cylinder_add(radius=pas*.46,depth=pl*1.12,vertices=18,rotation=(math.pi/2+.06*-seg*-1,0,0));pr=bpy.context.object;bpy.ops.object.shade_smooth_by_angle(angle=.7);add(pr,'coppo');pr.location=(0,0,-50)
    for i in range(n):
        for j in range(rn):
            o=pr.copy();o.parent=e;o.location=(-(LX+2*OV)/2+pas*(i+.5),seg*(pl*(j+.5)),.045+.012);sc.collection.objects.link(o)
bpy.ops.mesh.primitive_cylinder_add(radius=.10,depth=LX+2*OV,rotation=(0,math.pi/2,0),location=(0,0,HZ+hh+.07));bpy.ops.object.shade_smooth_by_angle(angle=.7);add(bpy.context.object,'coppo')
# pannelli: 2 file da 5
e=falda(-1);pw,ph=.86,1.02
for r in range(2):
    for c in range(5):
        x=(c-2)*(pw+.035)-.25;y=-(.42+ph/2+r*(ph+.035)) if r==0 else -(.42+ph/2+ph+.035)
        box('telaio',(x,y,.155),(pw,ph,.035),.004,parent=e);box('pannello',(x,y,.173),(pw-.035,ph-.035,.006),0,parent=e)
        for q in range(1,4): box('griglia',(x-pw/2+pw*q/4,y,.1766),(.006,ph-.04,.001),0,parent=e)
        for q in range(1,6): box('griglia',(x,y-ph/2+ph*q/6,.1766),(pw-.04,.004,.001),0,parent=e)
# camino e antenna
box('muro',(1.75,.7,HZ+hh+.15),(.42,.42,1.1),.01);box('coppo',(1.75,.7,HZ+hh+.74),(.54,.54,.07),.01)
cil('telaio',(-1.9,.5,HZ+hh+.5),.016,1.3);
for q in range(4): cil('telaio',(-1.9,.5,HZ+hh+.75+q*.11),.009,.5-.07*q,(0,math.pi/2,0))
# facciata sud
def finestra(x,z,w=.72,h=1.05):
    box('persiana',(x,-LY/2-.005,z),(w+.08,.03,h+.08),.004);box('finestra',(x,-LY/2-.024,z),(w,.02,h),0);box('muro',(x,-LY/2-.04,z),(.045,.02,h),0);box('muro',(x,-LY/2-.04,z),(w,.02,.04),0)
    for sx in(-1,1):
        o=box('persiana',(x+sx*(w/2+w/4+.05),-LY/2-.03,z),(w/2,.035,h+.06),.006)
        for q in range(8): box('persiana',(x+sx*(w/2+w/4+.05),-LY/2-.055,z-h/2+h*(q+.5)/8),(w/2-.07,.02,.045),0,rot=(.5,0,0))
    box('pietra',(x,-LY/2-.06,z-h/2-.07),(w+.2,.16,.06),.01)
finestra(-1.55,1.45);finestra(1.45,1.45)
box('persiana',(0,-LY/2-.01,1.05),(.98,.06,2.1),.01);box('legno',(0,-LY/2-.04,1.03),(.84,.04,2.02),.01);sfera('cromo',(.32,-LY/2-.08,1.0),.035);box('pietra',(0,-LY/2-.3,.06),(1.4,.7,.12),.02)
# lato est: una finestra
box('persiana',(LX/2+.005,-.3,1.5),(.03,.85,1.1),.004);box('finestra',(LX/2+.02,-.3,1.5),(.02,.72,1.0),0);box('muro',(LX/2+.034,-.3,1.5),(.02,.045,1.0),0)
# vasi
for x,r in((-.78,.17),(.78,.17)):
    cil('vaso',(x,-LY/2-.42,.17),r,.34,bev=.02);sfera('pianta',(x,-LY/2-.42,.56),.27,(1,1,1.1))
# bucato a destra
for y in(-1.4,1.3): cil('telaio',(4.35,y,.85),.022,1.7)
cil('telaio',(4.35,-.05,1.62),.006,2.7,(math.pi/2,0,0))
for y,w,h,m in((-.95,.5,.75,'panno3'),(-.3,.62,.95,'panno1'),(.35,.45,.6,'panno2'),(.88,.4,.8,'panno3')): box(m,(4.35,y,1.62-h/2),(.012,w,h),.004)
# auto
car=vuoto((-1.2,-4.3,0))
def cb(m,c,s,b=.03,**k): return box(m,c,s,b,parent=car,seg=6,**k)
cb('auto',(0,0,.50),(2.45,1.12,.42),.16);cb('auto',(-.12,0,.80),(1.55,1.0,.5),.20);cb('vetroauto',(-.12,-.012,.86),(1.30,1.0,.27),.09);cb('vetroauto',(-.12,0,.87),(1.585,.80,.25),.09)
cb('auto',(-.12,0,1.045),(1.18,.88,.05),.02);cb('auto',(-.10,0,.86),(.07,1.012,.30),.01)
for x in(-.78,.76):
    for y in(-.52,.52): cil('gomma',(x,y,.27),.27,.18,(math.pi/2,0,0),.03,parent=car);cil('cromo',(x,y*1.03+(.075 if y>0 else -.075),.27),.13,.03,(math.pi/2,0,0),.01,parent=car)
for y in(-.36,.36): sfera('panno3',(1.2,y,.56),.09,(.5,1,1),parent=car)
cb('cromo',(1.24,0,.36),(.05,.9,.07),.02);cb('cromo',(-1.24,0,.36),(.05,.9,.07),.02)
su=sole((0,0,-1),3,ang=1.2);bg=mondo('#C9B8F0',.6)
camera((.55,-.9,1.35),28,35,arg('scala',10.4),dist=30)
def ora(t):
    # t in ore. Alba 6, tramonto 19.5: una giornata di primavera
    u=(t-6)/13.5;alt=math.sin(math.pi*min(max(u,0),1))*math.radians(58);az=math.pi*(1-min(max(u,.0),1))
    x,y,z=math.cos(az)*math.cos(alt),-.62*math.cos(alt)-.12,math.sin(alt)
    giorno=max(0,math.sin(math.pi*min(max(u,0),1)))
    su.rotation_euler=Vector((-x,-y,-max(z,.10))).to_track_quat('-Z','Y').to_euler();su.data.energy=3.4*giorno**.55;q=giorno**.6
    a,b=lin('#FF9A5C'),lin('#FFF4E0');su.data.color=[a[i]+(b[i]-a[i])*q for i in range(3)]
    a,b=lin('#7C68B8'),lin('#D9D2F5');bg.inputs[0].default_value=[a[i]+(b[i]-a[i])*q for i in range(3)]+[1];bg.inputs[1].default_value=.42+.38*q
    fin.inputs['Emission Strength'].default_value=2.2 if(t>=18 or t<7) else 0;fin.inputs['Base Color'].default_value=lin('#FFD98A' if(t>=18 or t<7) else '#6E8FB0')
    # l'auto parte alle 8 e torna alle 18
    d=0 if t<8 or t>=18 else 40;car.location.x=-1.2+d+(1.8 if t==8 else 0)
if __name__=='__main__':
    od=arg('dir','/tmp')
    ore=[float(x) for x in arg('ore','13').split(',')]
    for t in ore: ora(t);rendi(f"{od}/ora-{t:04.1f}.png",1400,1150,40,True)
