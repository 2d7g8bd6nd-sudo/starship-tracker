from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
class Page(HTMLParser):
 def __init__(self,path):
  super().__init__()
  self.ids=set()
  self.links=[]
  self.feed(path.read_text())
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if "id" in a:self.ids.add(a["id"])
  if tag=="a" and "href" in a:self.links.append(a["href"])
pages={p.name:Page(p) for p in Path('.').glob('*.html')}
bad=set()
for k,x in pages.items():
 for href in x.links:
  u=urlparse(href)
  if u.scheme or u.netloc:continue
  name=u.path.removeprefix('./') or k
  if name not in pages or (u.fragment and u.fragment not in pages[name].ids):bad.add((k,name,u.fragment))
print(len(pages),sum(len(x.links) for x in pages.values()),sorted(bad)[:12])
assert not bad
