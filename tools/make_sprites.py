"""Draws the pet sprites into public/pet/sprites.png, and the rare colours into sprites-rare.png.
Run: python3 tools/make_sprites.py (needs Pillow)."""
import math
from PIL import Image, ImageDraw, ImageChops, ImageFilter
from pathlib import Path
N=32; INK=(40,32,48,255)
def C(h): return tuple(int(h[i:i+2],16) for i in (0,2,4))+(255,)
class P:
    def __init__(s,stage,swap={}):
        s.st=stage; s.k=(0.7,0.86,1.0)[stage]; s.swap=swap   # swap: fill colour -> rare fill colour
        s.im=Image.new('RGBA',(N,N))
    def X(s,x): return 16+(x-16)*s.k
    def Y(s,y): return 30+(y-30)*s.k
    def mask(s,fn):
        m=Image.new('L',(N,N)); fn(ImageDraw.Draw(m)); return m
    def part(s,m,col,shade=None,line=True):
        col,shade=s.swap.get(col,col),s.swap.get(shade,shade)
        if line:
            s.im.paste(INK,(0,0),m.filter(ImageFilter.MaxFilter(3)))
        s.im.paste(C(col),(0,0),m)
        if shade:
            moved=ImageChops.offset(m,-2,-2)
            s.im.paste(C(shade),(0,0),ImageChops.subtract(m,moved))
    def box(s,cx,cy,rx,ry): return [round(s.X(cx-rx)),round(s.Y(cy-ry)),round(s.X(cx+rx)),round(s.Y(cy+ry))]
    def el(s,cx,cy,rx,ry,col,shade=None,line=True):
        s.part(s.mask(lambda d:d.ellipse(s.box(cx,cy,rx,ry),fill=255)),col,shade,line)
    def poly(s,pts,col,shade=None,line=True):
        s.part(s.mask(lambda d:d.polygon([(round(s.X(x)),round(s.Y(y))) for x,y in pts],fill=255)),col,shade,line)
    def ln(s,pts,col='282030',w=1):
        ImageDraw.Draw(s.im).line([(round(s.X(x)),round(s.Y(y))) for x,y in pts],fill=C(s.swap.get(col,col)),width=w)
    def dot(s,x,y,col):
        s.im.putpixel((max(0,min(31,round(s.X(x)))),max(0,min(31,round(s.Y(y))))),C(col))
    def stamp(s,x,y,rows,cols):
        for j,r in enumerate(rows):
            for i,ch in enumerate(r):
                px,py=x+i,y+j
                if ch!='.' and 0<=px<32 and 0<=py<32: s.im.putpixel((px,py),C(cols[ch]))
    def icon(s,cx,cy,rows,cols):  # fixed-size detail at a scaled anchor
        s.stamp(round(s.X(cx))-len(rows[0])//2,round(s.Y(cy))-len(rows)//2,rows,cols)
    def eyes(s,y,gap=4,cx=16,blink=False):
        for side in (-1,1):
            x=round(s.X(cx+side*gap))-(1 if side<0 else 0); yy=round(s.Y(y))
            if blink: s.stamp(x,yy+1,['kk'],{'k':'282030'})
            else: s.stamp(x,yy,['wk','kk','kk'],{'w':'ffffff','k':'282030'})
    def cheeks(s,y,gap=7,cx=16):
        for side in (-1,1):
            s.stamp(round(s.X(cx+side*gap))-1,round(s.Y(y)),['pp'],{'p':'f08080'})

K={'r':'e8505c','w':'ffffff','y':'ffd942','o':'c6932c','k':'282030','p':'f8a0b8','g':'60c070','b':'84a0fe','G':'60c070'}
HEART=['.r.r.','rwrrr','rrrrr','.rrr.','..r..']
MINIH=['r.r','rrr','.r.']
CROWN=['k..k..k','ykyyyky','yyyryyy','ooooooo']
CAP=['.......kkk.......',
     '....kkkgggkkk....',
     '.kkkggggyggggkkk.',
     'kgggggggyyyyyyggk',
     '.kkkggggggggkkyk.',
     '....kkkgggkkk.y..',
     '....kgggggggkrrr.',
     '....kkkkkkkkkrrr.',
     '..............r..']
FLOWER=['.p.','pyp','.p.']
MOON=['.yy','yy.','yy.','.yy']
BOW=['r...r','rrrrr','r...r']
def crown(p,x,y): p.icon(x,y,CROWN,K)

def bee(p,f):
    w=2 if f else 0
    for sx in (-1,1): p.el(16+sx*11,15-w,5,4+w*.5,'e8f4ff','b8d0f0')
    p.el(16,21,9,9,'ffd942','e0a820')
    for y in (23,27): p.ln([(9,y),(23,y)],'282030',2)
    p.el(16,13,9,7,'ffe270','e0a820')
    for sx in (-1,1):
        p.ln([(16+sx*3,7),(16+sx*5,3)])
        p.icon(16+sx*5.5,3,MINIH,K)
    p.eyes(11,blink=f==2); p.cheeks(15)
    if p.st==2: crown(p,16,5); p.icon(16,20,HEART,K)
def camel(p,f):
    for x in (15,19,24,27): p.poly([(x-1,24),(x,24),(x,30),(x-1,30)],'d8a860','b08040')
    p.el(21,17-(0 if f else .5),5,6,'e8bc70','c09048')
    p.el(20,23,9,4.5,'e8bc70','c09048')
    p.poly([(7,13),(12,13),(15,23),(11,25)],'e8bc70','c09048')
    if p.st==2: p.poly([(16,17),(26,17),(27,25),(15,25)],'e8505c','b03848'); p.ln([(15,25),(27,25)],'ffd942')
    for sx in (-1,1): p.el(9+sx*5,5,1.5,2.5,'e8bc70','c09048')
    p.el(9,10,5.5,5.5,'f0c880','c09048'); p.el(8,14,4.5,3,'ffe8c0','d8b880')
    p.dot(6,13,'282030'); p.dot(10,13,'282030'); p.eyes(7,gap=3,cx=9,blink=f==2)
    if p.st==1: p.icon(13,5,FLOWER,K)
    if p.st==2: crown(p,9,3)
def dog(p,f):
    p.el(25,22-(2 if f else 0),2,4,'c8844c','9c6030')
    p.el(16,24,8,6,'d89858','a86c38')
    for x in (11,21): p.el(x,29,3,2,'fff0d0','d8c098')
    p.el(16,14,9,8,'e8a860','b87840')
    for sx in (-1,1): p.el(16+sx*10,15+(1 if f else 0),3,6,'8c5430','68381c')
    p.el(16,18,5,3.5,'fff0d0','d8c098'); p.icon(16,17,['kkk','.k.'],K)
    if f!=1: p.icon(16,20,['pp','pp'],K)
    p.eyes(12,blink=f==2); p.cheeks(16)
    if p.st==1: p.icon(16,25,HEART,K)
    if p.st==2:
        p.icon(16,26,['.rr.rr.','rwrrrrr','rrrrrrr','.rrrrr.','..rrr..','...r...'],K); crown(p,16,5)
def llama(p,f):
    for x in (13,17,21,25): p.poly([(x-1,24),(x,24),(x,30),(x-1,30)],'e8dcc0','c0b090')
    for x,y,r in ((19,22,6),(23,21,5),(25,23,4),(16,23,5)): p.el(x,y,r,r*.85,'faf0d4','d0c4a0')
    p.poly([(9,11),(15,11),(16,24),(10,24)],'faf0d4','d0c4a0')
    for sx in (-1,1): p.poly([(12+sx*2,6),(12+sx*4,0+(1 if f and sx>0 else 0)),(12+sx*5,7)],'faf0d4','d0c4a0')
    p.el(12,10,6,6,'fff8e4','d8ccac')
    p.el(12,13,4,3,'e8c8a0','c8a880'); p.icon(12,13,['k.k','.k.','k.k'],K)
    p.eyes(8,gap=3,cx=12,blink=f==2); p.cheeks(11,5,12)
    if p.st>=1: p.poly([(9,17),(16,17),(16,19),(9,19)],'e8505c','b03848'); p.poly([(14,19),(16,19),(16,23),(14,23)],'e8505c','b03848')
    if p.st==2:
        p.poly([(9,15),(15,15),(12,22)],'ffffff','c8c8d8'); p.icon(12,5,['yyyryyy'],K)
def moth(p,f):
    if p.st==0:
        for x,y,r in ((24,27,3),(20,26,3.5),(15,25,4)): p.el(x,y-(1 if f and x==20 else 0),r,r,'b8a8f0','8c7cc8')
        p.el(11,21,6.5,6.5,'ccc0fa','9c8cd8')
        p.ln([(11,15),(11,12)]); p.icon(11,10,MOON,K); p.eyes(19,gap=3,cx=11,blink=f==2); p.cheeks(23,5,11); return
    w=2 if f else 0; big=p.st==2
    for sx in (-1,1):
        p.el(16+sx*(9-w*.5),15,6-w*.5,8 if big else 6,'7088d8','5060a8')
        p.el(16+sx*(8-w*.5),24,5-w*.5,5,'a8a0f0','7870c0')
        if big: p.el(16+sx*(10-w*.5),13,2.6,2.6,'ffe890','e0c050')
        else: p.icon(16+sx*9,14,MOON,K)
    p.el(16,21,4,8,'ece8fa','b8b0d8'); p.el(16,12,6,5.5,'f8f4ff','c0b8e0')
    for sx in (-1,1): p.ln([(16+sx*2,7),(16+sx*6,2)]); p.el(16+sx*6,2,1.4,1.4,'ffe890')
    p.eyes(10,gap=3,blink=f==2); p.cheeks(14,5)
    if big: p.icon(16,5,MOON,K)
def cat(p,f):
    p.ln([(23,27),(28,25),(28,18),(26-(3 if f else 0),15)],'282030',4); p.ln([(23,27),(28,25),(28,18),(26-(3 if f else 0),15)],'f09840',2)
    p.el(16,24,8,6,'f8a850','c87830')
    for x in (12,20): p.el(x,29,2.6,2,'fff0d8','d8c0a0')
    p.el(16,25,4,4,'fff0d8',None,False)
    for sx in (-1,1):
        p.poly([(16+sx*3,8),(16+sx*9,2),(16+sx*10,12)],'f8a850','c87830'); p.poly([(16+sx*5,8),(16+sx*8,5),(16+sx*8,10)],'f8a0b8',None,False)
    p.el(16,14,10,8,'fcb460','d08838')
    p.ln([(14,7),(14,9)],'c87830'); p.ln([(18,7),(18,9)],'c87830'); p.ln([(16,6),(16,9)],'c87830')
    p.icon(16,17,['ppp','.k.','k.k'],K)
    for sx in (-1,1): p.ln([(16+sx*6,17),(16+sx*12,16)]); p.ln([(16+sx*6,19),(16+sx*11,20)])
    if p.st<2: p.eyes(12,blink=f==2); p.cheeks(17)
    if p.st==1: p.icon(16,22,BOW,K)
    if p.st==2: p.icon(16,13,['kkkkkkkkkkkkk','kkwkkk.kkwkkk','kkkkk...kkkkk','.kkk.....kkk.'],K); crown(p,16,5)
def owl(p,f,view='front'):
    # other views, for turning its head: 'blank' is the front with no face, 'back' the head from behind, 'face' the face alone
    body=view!='face'
    if body:
        for sx in (-1,1): p.poly([(16+sx*4,9),(16+sx*10,3),(16+sx*10,13)],'5e71c6','404c86')
        for sx in (-1,1): p.el(16+sx*10,21-(2 if f else 0),3.5,7,'5e71c6','404c86')
        p.el(16,19,10,11,'7088d8','5060a8'); p.el(16,23,6,6,'ece8fa','c0b8e0')
        for x,y in ((14,22),(18,22),(16,25)): p.icon(x,y,['k.k','.k.'],{'k':'a8a0d0'})
    if view in ('front','face'):
        for sx in (-1,1): p.el(16+sx*4.5,15,4.5,4.5,'ffffff','d8d4ec')
        p.eyes(14,blink=f==2); p.icon(16,18,['yyy','.o.'],K)
    if view=='back':
        for x,y in ((12,12),(20,12),(16,14),(12,17),(20,17)): p.icon(x,y,['k...k','.k.k.','..k..'],{'k':p.swap.get('404c86','404c86')})
    if body:
        for x in (12,20): p.icon(x,30,['yyy'],K)
        if p.st==1: p.icon(16,23,BOW,K)
        if p.st==2: p.icon(16,7,[r[::-1] for r in CAP] if view=='back' else CAP,dict(K,g='55485f',r='e8505c'))
def giraffe(p,f):
    for x in (10,14,19,23): p.poly([(x-1,24),(x+1,24),(x+1,30),(x-1,30)],'ffd471','c8a040')
    p.el(18,23,8,5,'ffd471','d8a848')
    top=(14,11,9)[p.st]
    p.poly([(10,top),(15,top),(17,24),(11,24)],'ffd471','d8a848')
    for x,y in ((13,top+7),(14,21),(21,22),(17,25),(23,25)): p.el(x,y,1.5,1.5,'b86c30',None,False)
    hy=top-1
    for sx in (-1,1):
        p.ln([(12+sx*2,hy-4),(12+sx*3,hy-8)],'282030',3); p.el(12+sx*3,hy-8,1.3,1.3,'b86c30')
        p.el(12+sx*7,hy-2,2.6,1.5,'ffd471','d8a848')
    p.el(12,hy,6,5.5,'ffdc80','d8a848'); p.el(12,hy+4,4,2.5,'fff0c0','d8c890')
    p.dot(10,hy+3,'282030'); p.dot(14,hy+3,'282030'); p.eyes(hy-2,gap=3,cx=12,blink=f==2)
    if p.st==1: p.icon(17,hy-4,FLOWER,K)
    if p.st==2:
        for x,y in ((10,19),(13,21),(16,19)): p.icon(x,y,FLOWER,K)
        crown(p,12,hy-5)
def eel(p,f):
    d=1 if f else 0
    if p.st==0:
        for sx in (-1,1): p.el(16+sx*9,17-d*2,4,3,'ffffff','c8d8f0')
    p.el(17,26,11,4.5,'58b8a0','388878'); p.el(27-d,22,2.5,4,'58b8a0','388878')
    p.poly([(10+d,14),(19+d,14),(17,27),(9,27)],'68c8ac','409884')
    p.el(14+d,13,9,8,'78d8b8','48a890'); p.el(14+d,17,6,3,'d8f8e8','a8d8c0')
    p.ln([(11+d,17),(17+d,17)]); p.dot(12+d,18,'ffffff'); p.dot(16+d,18,'ffffff')
    p.eyes(10,cx=14+d,blink=f==2); p.cheeks(14,7,14+d)
    if p.st>=1: p.icon(27,10+d*2,HEART,K)
    if p.st==2: p.icon(4,7-d*2,HEART,K); p.icon(27,3+d,MINIH,K); crown(p,14+d,4)
def lori(p,f):
    d=2 if f else 0
    p.poly([(14,24),(18,24),(22,31),(18,31)],'48b060','308040')
    for sx in (-1,1): p.el(16+sx*9,21-d,3.5,7,'48c068','309048')
    p.el(16,22,7.5,8,'f8a838','d07820'); p.el(16,19,5,3,'e8505c',None,False)
    p.el(16,12,8.5,7.5,'5878e0','3c50a8')
    for x in (13,19): p.el(x,30,2,1.5,'a8a0b0')
    for sx in (-1,1): p.el(16+sx*4,12,2.6,2.6,'7cd890',None,False)
    p.eyes(10,gap=4,blink=f==2); p.icon(16,15,['rrrr','.rr.','.o..'],K)
    if p.st==1: p.ln([(16,5),(13,1)],'48c068',2); p.ln([(16,5),(19,2)],'ffd942',2)
    if p.st==2: p.icon(16,5,['g.g.....g.g','.ggg...ggg.','..ggg.ggg..'],K)

DEX={'ar':[bee,camel,dog,llama,moth],'it':[cat,owl,giraffe,eel,lori]}

# The rare colours: one alternate palette per line, in DEX order, as old:new fill colours. Shapes, faces, hearts and
# crowns stay as they are.
def swaps(s): return dict(p.split(':') for p in s.split())
RARE={
 'ar':[swaps('ffd942:ff9ec4 ffe270:ffc2dc e0a820:d86898 e8f4ff:fff4c8 b8d0f0:e8d080'),                              # rose bee
       swaps('e8bc70:f4f0e8 f0c880:fffcf4 d8a860:dcd6c8 b08040:a49c90 c09048:beb6a8 ffe8c0:f8dcd4 d8b880:d8aca4 e8505c:30a8a0 b03848:1c7874'),   # white camel
       swaps('d89858:8494b8 a86c38:5c6a90 e8a860:9cacd0 b87840:6e7ca4 8c5430:444e74 68381c:2c3454 c8844c:7484a8 9c6030:525e84'),   # blue dog
       swaps('faf0d4:dccaf8 d0c4a0:a890d8 fff8e4:ece0ff d8ccac:baa4e2 e8dcc0:c8b4ec c0b090:9880c8 e8c8a0:f8c8d8 c8a880:d89cb4 e8505c:f8b838 b03848:c08418'),   # lilac llama
       swaps('b8a8f0:f89878 8c7cc8:c86450 ccc0fa:ffb498 9c8cd8:d87c64 7088d8:d85878 5060a8:a03458 a8a0f0:ffb070 7870c0:d07c44 ece8fa:fff0e0 b8b0d8:e0c0a8 f8f4ff:fff8ee c0b8e0:e8ccb4')],   # sunset moth
 'it':[swaps('f09840:8490a8 f8a850:9ca8c0 c87830:647088 fcb460:b0bcd4 d08838:7884a0'),                              # silver cat
       swaps('7088d8:ececf4 5060a8:b4b4cc 5e71c6:ccccde 404c86:8c8cac ece8fa:ffffff c0b8e0:d8d8e8'),               # snowy owl
       swaps('ffd471:ffb4cc ffdc80:ffc8da d8a848:d87c9c c8a040:c06c8c b86c30:984070 fff0c0:fff0f4 d8c890:e8c0d0'),  # pink giraffe
       swaps('58b8a0:f08870 388878:b85040 68c8ac:fa9c80 409884:c86250 78d8b8:ffb294 48a890:da725a d8f8e8:ffeadc a8d8c0:ecbcaa'),   # coral eel
       swaps('5878e0:d84870 3c50a8:982850 48c068:9470e0 309048:6448a8 48b060:9470e0 308040:6448a8 f8a838:ffe070 d07820:d8a830 e8505c:38b0c0 7cd890:ffc0cc')],   # berry lorikeet
}

# The eggs, their own sheet (public/pet/eggs.png): one row per design and crack stage, frames still, tilted left, tilted
# right. A new language needs two designs of its own.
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
    p=P(2); p.part(egg_mask(),base,shade); inside(p.im,paint); return p.im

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

# Atlas: one row per form, three frames across. Rows 0-2 are left empty (the eggs have their own sheet), then ar species
# x stages, then it.
# Then, for each of the owl's forms, a row for its head turn: back of the head, face alone, head with no face.
# The rare sheet has the same rows in the rare colours.
TURN=('back','face','blank')
def sheet(rare):
    rows=[(None,0,{})]*3
    for lang in ('ar','it'):
        rows+=[(fn,st,RARE[lang][i] if rare else {}) for i,fn in enumerate(DEX[lang]) for st in range(3)]
    atlas=Image.new('RGBA',(96,32*(len(rows)+3)))
    for i,(fn,st,swap) in enumerate(rows):
        for f in range(3):
            if fn: p=P(st,swap); fn(p,f); atlas.paste(p.im,(32*f,32*i))
    for st in range(3):
        for f,view in enumerate(TURN):
            p=P(st,RARE['it'][1] if rare else {}); owl(p,0,view); atlas.paste(p.im,(32*f,32*(len(rows)+st)))
    return atlas
OUT=Path(__file__).resolve().parent.parent/'public'/'pet'
for name,rare in (('sprites.png',False),('sprites-rare.png',True)):
    atlas=sheet(rare); atlas.save(OUT/name); print(OUT/name, atlas.size)
eggs=Image.new('RGBA',(96,32*3*len(EGGS)))
for i,spec in enumerate(EGGS):
    for crack in range(3):
        for f,tilt in enumerate((0,-2,2)): eggs.paste(egg(spec,crack,tilt),(32*f,32*(3*i+crack)))
eggs.save(OUT/'eggs.png'); print(OUT/'eggs.png', eggs.size)
