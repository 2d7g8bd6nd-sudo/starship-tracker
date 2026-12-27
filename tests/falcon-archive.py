"""Probe the archived SpaceXtract visual example without keeping video or audio."""
from PIL import Image
from urllib.request import urlopen
import io
url = "https://raw.githubusercontent.com/shahar603/SpaceXtract/master/docs/SpaceXtract.gif"
with urlopen(url, timeout=30) as f:
    im = Image.open(io.BytesIO(f.read(50_000_000)))
print('Archive', im.size, im.n_frames)
from playwright.sync_api import sync_playwright
import base64, shutil
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    page=browser.new_page()
    page.add_script_tag(path="falcon-ocr.js")
    page.evaluate('window.ocr=makeReader()')
    # Independent reference points. Read only the lower numerical fields.
    points={0:[1226,10.8],25:[1271,11.3],50:[1319,11.8],73:[1361,12.2],
            100:[1423,12.8],125:[1478,13.3],146:[1530,13.9]}
    rows=[]
    for n in range(im.n_frames):
        im.seek(n)
        roi=im.convert('RGB').crop((35,370,200,442))
        data=io.BytesIO()
        roi.save(data,format="PNG")
        result=page.evaluate("""async src=>{
          const im=new Image();im.src=src;await im.decode();
          const c=document.createElement('canvas');c.width=165;c.height=72;
          c.getContext('2d').drawImage(im,0,0);
          return [[59,413,54,20],[141,413,49,20]].map(([x,y,w,h])=>ocr(c,[(x-35)/165,(y-370)/72,w/165,h/72])?.value);
        }""",'data:image/png;base64,'+base64.b64encode(data.getvalue()).decode())
        rows.append(result)
        if n in points:
            print('Reading', n,result)
    browser.close()
    counts=[sum(r[i] is not None for r in rows) for i in [0,1]]
    print('Archive coverage',counts, 'both',sum(None not in r for r in rows))
    for k in range(2):
        seq=[r[k] for r in rows if r[k] is not None]
        print('Archive decreases', k, sum(b<a for a,b in zip(seq,seq[1:])),min(seq),max(seq))
        print('Archive dips',[(a,b) for a,b in zip(seq,seq[1:]) if b<a])
    assert all(rows[n]==p for n,p in points.items())
    assert min(counts)>=.7*len(rows)
