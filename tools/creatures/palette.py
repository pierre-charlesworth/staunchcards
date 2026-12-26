"""Rewrites an RGBA PNG as a palette PNG with exactly the same pixels."""
import sys, warnings
warnings.filterwarnings("ignore", category=DeprecationWarning)
from PIL import Image

path = sys.argv[1]
image = Image.open(path).convert('RGBA')
pixels = [p if p[3] else (0, 0, 0, 0) for p in image.getdata()]
colours = sorted(set(pixels), key=lambda c: (c[3], c))
index = {c: i for i, c in enumerate(colours)}
out = Image.new('P', image.size)
out.putpalette([v for c in colours for v in c], rawmode='RGBA')
out.putdata([index[p] for p in pixels])
assert list(out.convert('RGBA').getdata()) == pixels, 'palette is not exact'
out.save(path, optimize=True)
print(path.rsplit('/', 1)[1], len(colours), 'colours')
