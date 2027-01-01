"""Packs rendered frames into figures/<movement>.bin: how many, the size of each, then the WebP pictures.
python3 tools/figures/pack.py <folder of name_00.png ...>"""
import glob, io, os, re, struct, sys
from PIL import Image, ImageChops
src, dst = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', '..', 'figures')
def ramp(size, top, bottom):   # the figure melts away where the picture ends, instead of being cut off
    f = lambda x: max(0, min(1, x)); s = lambda x: f(x) ** 2 * (3 - 2 * f(x))
    col = [round(255 * (s(y / (size * top)) if top else 1) * s((size - 1 - y) / (size * bottom))) for y in range(size)]
    im = Image.new('L', (1, size)); im.putdata(col); return im.resize((size, size))
names = sorted({re.sub(r'_\d+\.png$', '', os.path.basename(f)) for f in glob.glob(src + '/*_*.png')}); total = 0
for n in names:
    out = []
    for f in sorted(glob.glob(f'{src}/{n}_*.png')):
        im = Image.open(f).convert('RGBA'); r = ramp(im.width, .14 if n in ('bends', 'circles', 'forearms') else 0, .14); im.putalpha(ImageChops.multiply(im.getchannel('A'), r))
        b = io.BytesIO(); im.save(b, 'WEBP', quality=82, method=6, alpha_quality=90); out.append(b.getvalue())
    with open(f'{dst}/{n}.bin', 'wb') as o: o.write(struct.pack('<I', len(out)) + struct.pack(f'<{len(out)}I', *map(len, out)) + b''.join(out))
    total += sum(map(len, out)); print(n, len(out), round(sum(map(len, out)) / 1024), 'KB')
print('total', round(total / 1024), 'KB')
