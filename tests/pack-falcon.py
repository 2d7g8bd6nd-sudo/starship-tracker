"""Generate the private single-file edition, with no network or access key."""
import sys
from pathlib import Path
src=Path("falcon.html").read_text()
def remove(src, a, b):
    return src[:src.index(a)]+src[src.index(b)+len(b):]
src=remove(src,'<!-- gate -->','<!-- /gate -->')
src=src.replace('connect-src https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev',"connect-src 'none'")
src=src.replace('<link rel="stylesheet" href="falcon.css">','<style>'+Path("falcon.css").read_text()+'</style>')
for name in ['falcon-ocr.js','falcon.js']:
    js=Path(name).read_text()
    if name=='falcon.js':
        js=remove(js,'// BEGIN ACCESS','// END ACCESS')
    src=src.replace('<script src="'+name+'"></script>','<script>'+js+'</script>')
assert all(x not in src for x in ('fetch(', 'workers.dev', '<script src', 'type="password"'))
Path(sys.argv[1]).write_text(src)
