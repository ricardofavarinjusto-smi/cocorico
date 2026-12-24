# Gera os ícones do app (web/icone-*.png). Roda na publicação (GitHub Actions).
from PIL import Image, ImageDraw
import os
DEST = os.path.join(os.path.dirname(__file__), '..', 'web')
def icone(n, nome):
    S = 1024; im = Image.new('RGB', (S, S), '#b45309'); d = ImageDraw.Draw(im)
    d.ellipse((250, 330, 800, 860), fill='#fff7ea')            # corpo
    d.ellipse((560, 200, 820, 460), fill='#fff7ea')            # cabeça
    for x in (610, 670, 730): d.ellipse((x-45, 130, x+45, 240), fill='#dc2626')  # crista
    d.polygon([(805, 300), (910, 340), (805, 380)], fill='#f59e0b')  # bico
    d.ellipse((760, 370, 830, 470), fill='#dc2626')            # barbela
    d.ellipse((690, 270, 730, 310), fill='#2b2117')            # olho
    d.polygon([(270, 560), (150, 330), (330, 470)], fill='#fff7ea')  # cauda
    d.polygon([(280, 620), (120, 470), (320, 560)], fill='#fff7ea')
    d.ellipse((380, 540, 640, 720), fill='#f3e3c9')            # asa
    d.rectangle((470, 850, 500, 930), fill='#f59e0b'); d.rectangle((590, 850, 620, 930), fill='#f59e0b')
    im.resize((n, n), Image.LANCZOS).save(os.path.join(DEST, nome))
for n in (512, 192, 180): icone(n, f'icone-{n}.png')
