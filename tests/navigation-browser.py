"""Follow internal navigation with asynchronous catalogues, including slow fleet responses."""
from pathlib import Path
from urllib.parse import urlparse,urljoin,unquote
from playwright.sync_api import sync_playwright,expect
import os,sys,re
root=Path(__file__).resolve().parents[1]
site='http://localhost/'
def router(route):
    u=urlparse(route.request.url)
    f=(root/u.path.lstrip('/')).resolve()
    if u.hostname=='localhost' and root in f.parents and f.is_file():return route.fulfill(path=f)
    if 'future_missions' in u.path:return route.fulfill(json={})
    route.abort()

def destination(page,url):
    page.wait_for_url(url)
    key=unquote(urlparse(url).fragment)
    if key:
        page.wait_for_function("""id=>{
          const el=document.getElementById(id);
          if(!el||!el.getClientRects().length)return false;
          const header=document.querySelector('.tracker-header')?.getBoundingClientRect().bottom||0;
          const top=el.getBoundingClientRect().top;
          return top>=header-3&&top<innerHeight-12;
        }""",arg=key,timeout=4200)
    else:
        expect(page.locator("main")).to_be_visible()

def run(browser,width):
    p=browser.new_page(viewport={'width':width,'height':844},is_mobile=width<600,service_workers='block')
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.route('**/*',router)
    paths={'Vehículos':'explorar.html#vehiculos','Vuelos':'explorar.html#vuelos','Plataformas':'platforms.html','Alertas':'alertas.html'}
    for label,path in paths.items():
        p.goto(site+'index.html')
        if label=='Vuelos':
            p.add_init_script("""if(location.pathname.endsWith('/explorar.html')){
              const fetchNow=window.fetch;
              window.fetch=async(...args)=>{
                const response=await fetchNow(...args);
                if(String(args[0]).endsWith('vehicles.json'))await new Promise(r=>setTimeout(r,350));
                return response;
              };
            }""")
        p.locator('.shortcuts').get_by_role('link',name=label,exact=True).click()
        if label=='Vuelos':
            expect(p.locator('.fleet-card')).to_have_count(14)
            expect(p.locator('#flight-list .flight-card')).to_have_count(16)
            p.wait_for_timeout(250)
            expect(p.locator('#vuelos h2')).to_be_in_viewport()
        destination(p,site+path)
    print(width,"shortcuts OK",flush=True)
    p.goto(site+'index.html')
    p.click('#menu')
    links=p.locator('#content a').evaluate_all('a=>a.map(x=>x.href)')
    assert len(links)>=20
    for i,url in enumerate(links):
        if i:
            p.goto(site+'index.html')
            p.click('#menu')
        a=p.locator('#content a').nth(i)
        if a.locator('xpath=..').evaluate("e=>e.tagName==='DETAILS'"):
            a.locator('xpath=..').locator('summary').click()
        a.click()
        try:destination(p,url)
        except Exception:
            print("Wrong landing",width,url,p.url,flush=True)
            raise
    print(width,len(links),"menu destinations OK",flush=True)
    # Check all other distinct section links, including ones only visible after expanding a panel.
    extra=set()
    for f in root.glob('*.html'):

        for href in re.findall(r'<a\b[^>]*\bhref="([^"]+)"',f.read_text()):
            url=urljoin(site+f.name,href)
            if url.startswith(site) and '#' in url and url not in links and not url.endswith('#main-content'):
                extra.add(url)
    for url in sorted(extra):
        p.goto(url)
        try:destination(p,url)
        except Exception:
            print("Wrong section",width,url,p.url,flush=True)
            raise
    assert not errors,errors
    print(width,len(extra),"additional anchors OK",flush=True)
    p.close()

with sync_playwright() as pw:
    engine=sys.argv[1] if len(sys.argv)>1 else 'chromium'
    exe=os.environ.get('TRACKER_BROWSER') if engine=='chromium' else None
    with getattr(pw,engine).launch(executable_path=exe) as browser:
        for width in [390,1440]:run(browser,width)
