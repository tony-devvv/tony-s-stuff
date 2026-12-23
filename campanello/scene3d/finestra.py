exec(open(__file__.replace('finestra.py','base.py')).read())
# Una finestra vista da dentro. a=0 chiusa, a=1 aperta.
mat('parete','#DDE7EB',.95);mat('telaio','#FFFFFF',.3,Coat_Weight=.3);mat('davanzale','#F4F6F6',.35);mat('guarn','#17252C',.6);mat('maniglia','#C9D2D6',.2,Metallic=1)
mat('facciata','#FF5A36',.9);mat('facciata2','#FF8A5C',.9);mat('persiana','#17252C',.6);mat('persiana2','#2F6F86',.6);mat('cornice','#FFE3D6',.9);mat('scuro','#22343C',.2,Coat_Weight=.6);mat('strada','#8FA3AB',.95);emi('bus','#FFC83D',.28);mat('ferro','#17252C',.4);mat('verde','#3F8F5F',.9);mat('vaso','#FF5A36',.7);mat('panno','#FFFFFF',.9);mat('panno2','#A9C6D2',.9)
# vetro semplice: trasparenza più un velo di riflesso, senza rifrazione (dieci volte più veloce)
g=mat('vetro','#DDF0F6',.03,Alpha=.10,Specular_IOR_Level=.5)
W,H=1.70,1.80;Z=1.55;SP=.34
# parete con foro
for c,s in(((-(W/2+2.5),0,Z),(5,SP,8)),((W/2+2.5,0,Z),(5,SP,8)),((0,0,Z+H/2+2),(W,SP,4)),((0,0,Z-H/2-2),(W,SP,4))): box('parete',c,s,0)
# telaio fisso
t=.07;y0=.06
for c,s in(((-(W/2-t/2),y0,Z),(t,.09,H)),((W/2-t/2,y0,Z),(t,.09,H)),((0,y0,Z+H/2-t/2),(W-2*t,.09,t)),((0,y0,Z-H/2+t/2),(W-2*t,.09,t))): box('telaio',c,s,.006)
box('davanzale',(0,-.22,Z-H/2-.02),(W+.3,.36,.05),.012)
A_=[]
for sx in(-1,1):
    piv=vuoto((sx*(W/2-t+.012),-.012,Z));aw=W/2-t+.010;ah=H-2*t+.03;p=.085
    def ab(m,c,s,b=.006): return box(m,c,s,b,parent=piv)
    cx=-sx*aw/2
    ab('telaio',(cx+sx*(aw/2-p/2),0,0),(p,.07,ah));ab('telaio',(cx-sx*(aw/2-p/2),0,0),(p,.07,ah));ab('telaio',(cx,0,ah/2-p/2),(aw-2*p+.004,.066,p));ab('telaio',(cx,0,-ah/2+p/2),(aw-2*p+.004,.066,p))
    ab('guarn',(cx,.0,0),(aw-2*p+.012,.02,ah-2*p+.012),0) if 0 else None
    v=ab('vetro',(cx,0,0),(aw-2*p+.01,.012,ah-2*p+.01),0)
    if sx==1: ab('maniglia',(cx-sx*(aw/2-p/2),-.045,-.02),(.028,.02,.13),.008);ab('maniglia',(cx-sx*(aw/2-p/2),-.075,-.075),(.022,.022,.15),.010)
    A_.append((piv,sx))
def apri(a):
    for piv,sx in A_: piv.rotation_euler=(0,0,(-sx)*a*math.radians(104 if sx<0 else 98)*-1)
# vaso sul davanzale
cil('vaso',(.62,-.25,Z-H/2+.095),.085,.18,bev=.01)
R=random.Random(3)
for k in range(26):
    an=R.uniform(0,6.28);r=R.uniform(.02,.12);sfera('verde',(.62+math.cos(an)*r,-.25+math.sin(an)*r*.7,Z-H/2+.24+R.uniform(0,.17)),R.uniform(.03,.05),(1,.5,1.5))
# palazzo di fronte
Y=9;box('facciata',(0,Y+.5,3),(26,1,16),0)
for i in range(-4,5):
    for j in range(-1,3):
        x=i*2.15+.5;z=j*2.9+1.9;box('cornice',(x,Y-.02,z),(1.25,.12,1.95),.02);box('scuro',(x,Y-.07,z),(1.0,.08,1.7),0);box('cornice',(x,Y-.13,z),(.06,.04,1.7),0)
        ap=R.random()
        for sx in(-1,1):
            m='persiana' if (i+j)%3 else 'persiana2'
            if ap<.72: box(m,(x+sx*.88,Y-.1,z),(.5,.07,1.72),.01);[box(m,(x+sx*.88,Y-.15,z-.78+q*.156),(.42,.03,.07),0,rot=(.5,0,0)) for q in range(11)]
            else: box(m,(x+sx*.25,Y-.14,z),(.5,.07,1.72),.01);[box(m,(x+sx*.25,Y-.19,z-.78+q*.156),(.42,.03,.07),0,rot=(.5,0,0)) for q in range(11)]
        if j==0 and i%2==0:
            box('cornice',(x,Y-.5,z-1.05),(2.0,1,.12),.02)
            for q in range(15): cil('ferro',(x-.95+q*1.9/14,Y-.97,z-.6),.014,.85,v=8)
            box('ferro',(x,Y-.97,z-.17),(1.96,.05,.05),.01)
box('facciata2',(0,Y-.1,3.35),(26,.2,.22),.02);box('facciata2',(0,Y-.1,6.25),(26,.2,.22),.02)
# strada, autobus, lampione, bucato
box('strada',(0,5,-2.6),(40,9,.1),0)
b=vuoto((arg('bus',-.2),4.6,-2.5));box('bus',(0,0,1.75),(7.6,2.2,2.75),.22,parent=b,seg=8);box('scuro',(0,-1.09,2.25),(7.0,.08,.95),.08,parent=b);box('telaio',(-1.6,0,3.2),(1.6,1.3,.26),.08,parent=b);box('telaio',(1.9,0,3.2),(1.2,1.3,.22),.08,parent=b);box('ferro',(0,-1.12,.95),(7.4,.04,.10),0,parent=b)
for q in range(-3,4): box('bus',(q*1.02,-1.14,2.25),(.07,.05,.97),0,parent=b)
cil('ferro',(-.72,6.6,1.0),.04,8);
bg=mondo('#CFE4EE',.62);sole((.55,.75,-.62),2.7,'#FFF2DC',2)
area((-1.6,-3.4,3.2),(0,0,1.5),26,2.6,2.6,'#F2F8FB')
camera((0,0,Z+.02),0,0,0,dist=4.4,orto=False,lente=48)
sc.camera.location.z=Z+.12
if __name__=='__main__':
    od=arg('dir','/tmp');n=arg('n',16)
    import time
    for i in [int(x) for x in arg('f','0').split(',')]:
        t0=time.time();t=i/(n-1);t=t*t*(3-2*t);apri(t);rendi(f"{od}/finestra-{i:02d}.png",1500,1300,40,look='Standard');print('FATTO',i,round(time.time()-t0,1),flush=True)
