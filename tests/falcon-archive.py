"""Probe the archived SpaceXtract visual example without keeping video or audio."""
from PIL import Image
from urllib.request import urlopen
import subprocess, io
url = "https://raw.githubusercontent.com/shahar603/SpaceXtract/master/docs/SpaceXtract.gif"
with urlopen(url, timeout=30) as f:
    im = Image.open(io.BytesIO(f.read(50_000_000)))
print('Archive', im.size, im.n_frames)
from playwright.sync_api import sync_playwright
from pathlib import Path
import base64, shutil
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    page=browser.new_page()
    page.add_script_tag(path="falcon-ocr.js")
    page.evaluate('window.ocr=makeReader()')
    for n in [0, 25, 50, 73, 100, 125, 146]:
        im.seek(n)
        roi=im.convert('RGB').crop((35,370,200,442))
        data=io.BytesIO()
        roi.save(data,format="PNG")
        if False:
            mono=roi.convert('L')
            for j in range(72):
                xs=[i+35 for i in range(165) if mono.getpixel((i,j))>=160]
                if xs:
                    runs=[[xs[0]]]
                    for i in xs[1:]:
                        if runs[-1][-1]+1!=i:runs.append([])
                        runs[-1].append(i)
                    print('Row',j+370,[(p[0],p[-1]) for p in runs])
        result=page.evaluate("""async src=>{
          const im=new Image();im.src=src;await im.decode();
          const c=document.createElement('canvas');c.width=165;c.height=72;
          c.getContext('2d').drawImage(im,0,0);
          return [100,120,140,160,165,180,200,220].map(t=>[t,...[[44,380,68,26],[59,413,54,20],[141,413,49,20]].map(([x,y,w,h])=>ocr(c,[(x-35)/165,(y-370)/72,w/165,h/72],t)?.value)]);
        }""",'data:image/png;base64,'+base64.b64encode(data.getvalue()).decode())
        print('Reading', n,result)
    browser.close()
