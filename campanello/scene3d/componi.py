# Dai render alle immagini del sito: python componi.py <cartella render>   (serve Pillow)
import sys, os, numpy as np
from PIL import Image
da = sys.argv[1]; qui = os.path.dirname(os.path.abspath(__file__)) + '/../'
os.makedirs(qui + 'sito/img', exist_ok=True)
for a, b in [('desk0', 'citofono'), ('desk1', 'citofono-acceso'), ('mob0', 'citofono-mob'), ('mob1', 'citofono-mob-acceso')]:
    Image.open(f'{da}/cit/{a}.png').convert('RGB').save(f'{qui}sito/img/{b}.webp', quality=82, method=6)
fuori = qui + 'clienti/mezzogiorno/4-pagina/img/'
for f in sorted(os.listdir(f'{da}/casa')):
    im = np.asarray(Image.open(f'{da}/casa/{f}').convert('RGBA')).astype(float); h, w = im.shape[:2]
    # l'ombra non deve finire di colpo sul bordo: sfuma negli ultimi pixel, e il velo quasi invisibile sparisce
    x = np.minimum(np.arange(w), np.arange(w)[::-1]) / (w * .09); y = np.minimum(np.arange(h), np.arange(h)[::-1]) / (h * .07)
    bordo = np.clip(np.minimum(x[None, :], y[:, None]), 0, 1); bordo = bordo * bordo * (3 - 2 * bordo)
    solido = im[..., 3] > 235; a = im[..., 3] * np.where(solido, 1, bordo); a = np.where(solido, a, np.maximum(0, a - 9) * 1.04); im[..., 3] = a
    Image.fromarray(im.round().astype('uint8')).save(f'{fuori}ora-{float(f[4:-4]):g}.webp', quality=80, method=6, alpha_quality=100)
fuori = qui + 'clienti/battente/4-pagina/img/'
for f in sorted(os.listdir(f'{da}/fin')): Image.open(f'{da}/fin/{f}').convert('RGB').save(f'{fuori}finestra-{int(f[9:-4])}.webp', quality=80, method=6)
