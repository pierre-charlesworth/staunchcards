"""Draws the home items into public/pet/items.png, one 16x16 cell each, in group order. Run: python3 tools/make_items.py (needs Pillow)."""
from pathlib import Path
from PIL import Image

N = 16
INK = (40, 32, 48, 255)
K = {'r': 'e8505c', 'R': 'b83848', 'y': 'ffd942', 'Y': 'd89820', 'g': '60c070', 'G': '388850', 'b': '68a8f0', 'B': '3870c0',
     'w': 'ffffff', 's': 'c8d0e0', 'S': '8890a8', 'o': 'e89050', 'O': 'a86030', 'p': 'f8a0b8', 'v': 'a878d8', 'k': '282030', 'c': 'fff4d8'}

# name, group, rows (the dark outline is added afterwards)
ITEMS = [
    ('marbles', 'Little words', ['...ssss...', '...OOOO...', '..wsssss..', '.swssssss.', '.ssrrsbbs.', '.srrrrbbbs.', '.syygggrrs.', '.syyggggrs.', '.sbbsyysss.', '..ssssss..']),
    ('ball', 'Verbs', ['...rrrr...', '..rwwrrr..', '.rwwrrrrr.', '.rwrrrrrr.', 'wwwwwwwwww', 'bbbbbbbbbb', '.bbbbbbbB.', '.bbbbbbBB.', '..bbbBBB..', '...BBBB...']),
    ('skateboard', 'More verbs', ['r............r', 'rrrrrrrrrrrrrr', '.rryyrrrryyrr.', '..SSS....SSS..', '..ww......ww..', '..ww......ww..']),
    ('cooking pot', 'Home and food', ['.....kk.....', '....SSSS....', '..SSSSSSSS..', '.ssssssssss.', 'SSwsssssssSS', '.ssssssssss.', '.sssssssssS.', '..SSSSSSSS..']),
    ('suitcase', 'Town and travel', ['....OOOO....', '....O..O....', '.oooooooooo.', 'oOooooooooOo', 'oOoowwooooOo', 'oOoowbooooOo', 'oOooooooyoOo', 'oOooooooooOo', '.oooooooooo.']),
    ('desk lamp', 'Work and study', ['......ggg...', '.....gggggg.', '....ggggGGG.', '.....SyyyG..', '......Syy...', '.......S....', '......S.....', '.....S......', '....S.......', '..SSSSSS....', '.SSSSSSSS...']),
    ('potted plant', 'Body, health and nature', ['.....gg.....', '..gg.gg.....', '.gggGgg.gg..', '..ggGgggggg.', '....GggGgg..', '.....GGG....', '......G.....', '..OOOOOOOO..', '...oooooo...', '...ooooooo..', '....oooo....']),
    ('globe', 'Places, body & nature', ['....bbbb....', '..bbgggbbY..', '.bbggggbbbY.', '.bbbggbbbbY.', '.bbbbbbggbY.', '.bbbbbgggbY.', '..bbbbbgbbY.', '....bbbb.Y..', '......YY....', '...YYYYYY...']),
    ('paint set', 'Adjectives, colours & numbers', ['....cccccc....', '..ccrrccyycc..', '.cccrrccyyccc.', '.cggcccccccbbc', 'ccggccccccbbc.', 'ccccccOOcccccc', '.ccvvcOOccc...', '..cvvcccccc...', '....ccccc.....']),
    ('bunting', 'Describing and linking words', ['O..............O', 'OkkkkkkkkkkkkkkO', 'Orrr.yyy.bbb.ggO', 'Orrr.yyy.bbb.ggO', 'O.r...y...b...gO', 'O..............O', 'O..............O', 'O..............O', 'O..............O']),
    ('clock', 'People, time & food', ['..rr....rr..', '.rrrr..rrrr.', '..rRRRRRRr..', '..RwwwwwwR..', '.RwwwkwwwwR.', '.RwwwkwwwwR.', '.RwwwkkkwwR.', '.RwwwwwwwwR.', '..RwwwwwwR..', '...RRRRRR...', '..R......R..']),
]

# Treasures: rarer collectables shown in the book, Arabic's six and then Italian's (the order of TREASURES in pet-core.js)
TREASURES = [
    ('coffee pot', ['......Y.....', '.....YYY....', '......y.....', '....yyyyy...', '.y...yyy....', '.yy..yyy..y.', '..yy.yyy.yy.', '...yyyyyyy..', '....yyyyy...', '...yyyyyyy..', '...yyyyyyy..', '..YYYYYYYYY.']),
    ('lantern', ['.....YY.....', '....Y..Y....', '.....YY.....', '...YYYYYY...', '..YYYYYYYY..', '...YyyyyY...', '...YywwyY...', '...YywwyY...', '...YyyyyY...', '..YYYYYYYY..', '...YYYYYY...']),
    ('pomegranate', ['....R.R.R...', '....RRRRR...', '.....RRR....', '...rrrrrrr..', '..rwwrrrrrr.', '.rwrrrrrrrr.', '.rrrrrrrrrR.', '.rrrrrrrrRR.', '.rrrrrrrRRR.', '..RrrrrRRR..', '...RRRRRR...']),
    ('date palm', ['..gg....gg..', '.gggg..gggg.', 'gg..gggg..gg', '....gGGg....', '..gggooggg..', '.gg.oOOo.gg.', '.g...OO...g.', '.....OO.....', '.....OO.....', '....OOOO....', '...yyyyyy...']),
    ('oud', ['..........OO', '.........OO.', '........OO..', '.......OO...', '.....ooOo...', '....oooooo..', '..ooookoooo.', '.oookkooooo.', '.ooooooooOo.', '.oooooooOOo.', '..OOooOOOo..', '....OOOO....']),
    ('astrolabe', ['.....YY.....', '....Y..Y....', '.....YY.....', '...yyyyyy...', '..yccyccyy..', '.ycccycccyy.', '.yccYyYccyy.', '.yyyykyyyyy.', '.yccYyYccyy.', '.ycccycccyy.', '..yccyccyy..', '...yyyyyy...']),
    ('moka pot', ['....kk......', '...SSSS.....', '..sssssskk..', '.ssssssss.k.', '..ssssss..k.', '...ssss..kk.', '...SSSS.....', '...ssss.....', '..wsssss....', '..ssssss....', '.ssssssss...', '.SSSSSSSS...']),
    ('carnival mask', ['.vv......vv.', '.vvv.yy.vvv.', '.vvvvyyvvvv.', 'vvkkvvvvkkvv', 'vkkkkvvkkkkv', 'vvkkvvvvkkvv', '.vvvvvvvvvv.', '..vvv..vvv..', '...y....y...']),
    ('lemon branch', ['.......GG...', '..gg..Ggg...', '.gggg.G.....', '..ggGGG.....', '.....G.yy...', '....Gyyyyy..', '...yywwyyyy.', '..yywyyyyyy.', '..yyyyyyyyY.', '...yyyyyYY..', '....YYYY....']),
    ('olive jar', ['...OOOOOO...', '...oooooo...', '..wsssssss..', '.ssGgssGgss.', '.sgggsgggss.', '.ssggssggss.', '.sGgssGgsss.', '.sgggsgggss.', '.ssggssggss.', '..ssssssss..']),
    ('violin', ['.....OO.....', '.....kk.....', '.....kk.....', '....okko....', '...ookkoo...', '...ookkoo...', '....okko....', '...okkkko...', '..ooOkkOoo..', '..oookkooo..', '...oooooo...', '....OOOO....']),
    ('gondola', ['.........y....', '.........k....', 'k.......rk...k', 'kk.....rrk..kk', '.kk.....k..kk.', '.kkkkkkkkkkkk.', '..kkkkkkkkkk..', '...rrrrrrrr...', 'bb..bbbbbb..bb', '..bbbb..bbbb..']),
]

def draw(rows):
    im = Image.new('RGBA', (N, N))
    width = max(len(r) for r in rows)
    left, top = (N - width) // 2, N - 1 - len(rows)          # sits on the bottom, one row spare for the outline
    pts = {(left + i, top + j): K[c] for j, r in enumerate(rows) for i, c in enumerate(r) if c != '.'}
    for (x, y) in pts:                                       # outline first, colours on top
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if 0 <= x + dx < N and 0 <= y + dy < N:
                im.putpixel((x + dx, y + dy), INK)
    for xy, h in pts.items():
        im.putpixel(xy, tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,))
    return im

if __name__ == '__main__':
    sheet = Image.new('RGBA', (N * len(ITEMS), N))
    for i, (_, _, rows) in enumerate(ITEMS):
        sheet.paste(draw(rows), (N * i, 0))
    sheet.save(Path(__file__).resolve().parent.parent / 'public/pet/items.png')
    sheet = Image.new('RGBA', (N * len(TREASURES), N))
    for i, (_, rows) in enumerate(TREASURES):
        sheet.paste(draw(rows), (N * i, 0))
    sheet.save(Path(__file__).resolve().parent.parent / 'public/pet/treasures.png')
