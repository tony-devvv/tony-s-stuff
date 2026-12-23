import sys,glob,os
from PIL import Image,ImageFilter
from multiprocessing import Pool
D=sys.argv[1];bg=Image.open(D+'/bg.png').convert('RGB')
def go(f):
    im=Image.open(f).convert('RGBA');box=im.getchannel('A').getbbox();W,H=im.size;m=Image.new('L',(W,H),0);r=9
    x0,y0,x1,y1=box;b=(x0+r*4 if x0>0 else -99,y0+r*4 if y0>0 else -99,x1-r*4 if x1<W else W+99,y1-r*4 if y1<H else H+99)
    big=Image.new('L',(W+200,H+200),0);big.paste(255,(b[0]+100,b[1]+100,b[2]+100,b[3]+100));m=big.filter(ImageFilter.GaussianBlur(r)).crop((100,100,W+100,H+100))
    out=bg.copy();out.paste(im.convert('RGB'),(0,0),m);out.save(D+'/c/'+os.path.basename(f))
if __name__=='__main__':
    os.makedirs(D+'/c',exist_ok=True)
    with Pool(4) as p:p.map(go,sorted(glob.glob(D+'/f*.png')))
