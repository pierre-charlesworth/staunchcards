"""Draws the eggs into public/pet/eggs.png: one row per design and crack stage, frames still, tilted left, tilted right.
A new language needs two designs of its own. The creatures are drawn by tools/creatures.
Run: python3 tools/make_sprites.py (needs Pillow)."""
import math
from PIL import Image, ImageDraw, ImageChops, ImageFilter
from pathlib import Path
INK=(40,32,48,255)
def C(h): return tuple(int(h[i:i+2],16) for i in (0,2,4))+(255,)

def egg_mask():
    mk=Image.new('L',(32,32)); pts=[]
    for i in range(48):
        a=i/48*2*math.pi; dx,dy=math.cos(a),math.sin(a)
        pts.append((round(16+9*(1+.12*dy)*dx),round(20+10.5*dy)))
    ImageDraw.Draw(mk).polygon(pts,fill=255); return mk
def inside(im,paint):
    layer=Image.new('RGBA',(32,32)); paint(ImageDraw.Draw(layer))
    clip=Image.new('RGBA',(32,32)); clip.paste(layer,(0,0),egg_mask())
    im.alpha_composite(clip)
def shell(base,shade,paint):
    im,m=Image.new('RGBA',(32,32)),egg_mask()
    im.paste(INK,(0,0),m.filter(ImageFilter.MaxFilter(3)))                                # outline
    im.paste(C(base),(0,0),m)
    im.paste(C(shade),(0,0),ImageChops.subtract(m,ImageChops.offset(m,-2,-2)))           # shaded lower right
    inside(im,paint); return im

def tile(d):
    for x in range(1,32,5): d.line([(x,0),(x,31)],fill=C('147c74'))          # square tiles, dark grout
    for y in range(10,32,5): d.line([(0,y),(31,y)],fill=C('147c74'))
    for x in range(1,32,5):
        for y in range(10,32,5): d.point((x,y),fill=C('b0f0e8'))
    cx,cy=16,20
    star={(x,y) for x in range(-6,7) for y in range(-6,7) if (abs(x)<=4 and abs(y)<=4) or abs(x)+abs(y)<=6}
    edge={(x+i,y+j) for x,y in star for i,j in ((1,0),(-1,0),(0,1),(0,-1))}-star
    for x,y in edge: d.point((cx+x,cy+y),fill=C('0c3c44'))
    for x,y in star: d.point((cx+x,cy+y),fill=C('f8c838' if x+y<3 else 'd89c18'))
    for x in range(-2,3):
        for y in range(-2,3):
            if abs(x)+abs(y)<=2: d.point((cx+x,cy+y),fill=C('30b8b0' if abs(x)+abs(y)==2 else 'fff0a0'))
def night(d):
    d.ellipse([9,13,20,24],fill=C('f8e488')); d.ellipse([13,11,23,21],fill=C('283878'))       # crescent
    for x,y in ((21,19),(19,27),(11,27)):
        d.line([(x-1,y),(x+1,y)],fill=C('fff4c0')); d.line([(x,y-1),(x,y+1)],fill=C('fff4c0'))
    for x,y in ((22,14),(14,29),(17,11),(9,20),(23,25),(16,25)): d.point((x,y),fill=C('b8c8f8'))
def majolica(d):
    for y0 in (11,28):                                            # blue trim
        d.rectangle([0,y0,31,y0+1],fill=C('2858b0'))
    for x in range(1,32,3):
        d.point((x,13),fill=C('2858b0')); d.point((x+1,27),fill=C('2858b0'))
    for cx,cy in ((12,18),(20,23)):
        d.ellipse([cx-4,cy-3,cx+3,cy+3],fill=C('b88c10')); d.ellipse([cx-3,cy-2,cx+2,cy+2],fill=C('ffdc28'))
        d.point((cx+3,cy),fill=C('b88c10')); d.point((cx-2,cy-1),fill=C('fff4a8'))
    for pts in (((17,15),(20,14),(19,17)),((10,23),(13,23),(11,26))): d.polygon(pts,fill=C('3c9048'))
    for x,y in ((22,17),(9,15),(15,23),(24,21),(16,26)): d.point((x,y),fill=C('2858b0'))
def terrazzo(d):
    G,L,R,S=C('2f8a4c'),C('84bc70'),C('c83c40'),C('ec8c80')
    chips=[(G,[(10,14),(12,13),(13,15),(11,16)]),(R,[(18,12),(20,13),(19,15)]),(L,[(15,17),(17,17),(17,19)]),
           (R,[(9,21),(11,20),(12,23),(10,23)]),(G,[(20,19),(23,20),(21,22)]),(S,[(14,22),(16,23),(14,24)]),
           (G,[(17,26),(19,25),(20,27),(18,28)]),(R,[(22,25),(24,24),(23,27)]),(S,[(21,15),(22,17)]),
           (L,[(12,27),(14,27),(13,29)]),(R,[(14,11),(16,11)]),(G,[(8,18),(9,17)])]
    for col,pts in chips: d.polygon(pts,fill=col,outline=col)
    for col,x,y in ((G,13,19),(R,19,21),(S,10,26),(L,23,22),(G,16,14),(R,17,23)): d.point((x,y),fill=col)
# In the order of EGGS in src/pet-core.js: two designs per language, Arabic then Italian.
EGGS=[('Arabic A: tilework, gold star','30b8b0','1c948c',tile,'282030'),
      ('Arabic B: crescent and stars','283878','1a2660',night,'f4f0ff'),
      ('Italian A: majolica lemons','faf6ea','d4ccbc',majolica,'282030'),
      ('Italian B: terrazzo','f2ece0','d0c6b4',terrazzo,'282030')]
def egg(spec,crack=0,tilt=0):
    _,base,shade,paint,line=spec
    im=shell(base,shade,paint); d=ImageDraw.Draw(im)
    if crack>=1: d.line([(12,12),(15,15),(14,17),(17,18)],fill=C(line))
    if crack>=2: d.line([(17,18),(20,16),(22,19),(24,18)],fill=C(line)); d.line([(14,17),(10,20),(9,23)],fill=C(line))
    if not tilt: return im
    out=Image.new('RGBA',(32,32))
    for y in range(32): out.paste(im.crop((0,y,32,y+1)),(round(tilt*(30-y)/20),y))
    return out

OUT=Path(__file__).resolve().parent.parent/'public'/'pet'
eggs=Image.new('RGBA',(96,32*3*len(EGGS)))
for i,spec in enumerate(EGGS):
    for crack in range(3):
        for f,tilt in enumerate((0,-2,2)): eggs.paste(egg(spec,crack,tilt),(32*f,32*(3*i+crack)))
eggs.save(OUT/'eggs.png'); print(OUT/'eggs.png', eggs.size)
