"""Probe the archived SpaceXtract visual example without keeping video or audio."""
from PIL import Image
from urllib.request import urlopen
import subprocess, io
url = "https://raw.githubusercontent.com/shahar603/SpaceXtract/master/docs/SpaceXtract.gif"
with urlopen(url, timeout=30) as f:
    im = Image.open(io.BytesIO(f.read(50_000_000)))
print('Archive', im.size, im.n_frames)
for n in sorted({0, im.n_frames//2, im.n_frames-1}):
    im.seek(n)
    data = io.BytesIO()
    im.convert('RGB').resize((im.width*2, im.height*2)).save(data,format='PNG')
    out=subprocess.check_output(['tesseract','stdin','stdout','--psm','11','tsv'],input=data.getvalue())
    for line in out.decode().splitlines():
        p=line.split('\t')
        if len(p)==12 and p[-1] and any(c.isdigit() for c in p[-1]):
            print('Reading', n, p[6:10],p[-1][:16])
