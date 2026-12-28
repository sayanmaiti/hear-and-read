import os,sys,tempfile,time,shutil,json
from playwright.sync_api import sync_playwright
os.environ['NO_PROXY']='127.0.0.1'
D=sys.argv[1]
INIT='''const A=Audio;window.Audio=function(){return window.__a=new A()};
const W=Worker;window.Worker=function(...x){const w=new W(...x);const pm=w.postMessage.bind(w);w.postMessage=m=>{window.__n=(window.__n||0)+1;if(window.__bad&&window.__bad(m)){setTimeout(()=>w.onmessage({data:{key:m.key,error:'test failure'}}),50);return}if(window.__hang){return}pm(m)};return window.__w=w}'''
S=['The branch opened early that day and the queue was already long.','Nobody minded waiting, because everybody knew the teller by name.','She counted the notes twice and smiled at each of them.','Then the machine arrived, and the queue became a little shorter.','People still came in to talk, and that surprised the bank.','Years later the phone changed all of it, quietly and at once.','The building is an office now, and few remember the queue.','That is the whole story, and it is a short one.']
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(tempfile.mkdtemp(),channel='chromium',headless=True,args=[f'--disable-extensions-except={D}',f'--load-extension={D}','--no-proxy-server','--autoplay-policy=no-user-gesture-required'])
    w=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker',timeout=20000)
    ID=w.url.split('/')[2]
    def case(name,setup,fault,wait=60):
        g=c.new_page();g.add_init_script(INIT);g.goto(f'chrome-extension://{ID}/offscreen.html');q=c.new_page();q.goto(f'chrome-extension://{ID}/popup.html')
        send=lambda m:q.evaluate("m=>chrome.runtime.sendMessage({to:'off',...m})",m)
        if setup:g.evaluate("()=>{"+setup+"}")
        send({'cmd':'open','article':{'url':'u','title':'t','words':90,'paragraphs':S},'speed':1});send({'cmd':'play'})
        t=time.time()
        while send({'cmd':'state'})['status']!='playing' and time.time()-t<30:time.sleep(.2)
        time.sleep(1.5)
        if fault:g.evaluate("()=>{"+fault+"}")
        f0=send({'cmd':'state'})['frac'];t=time.time();s=None
        while time.time()-t<wait:
            time.sleep(1);s=send({'cmd':'state'})
            if s['status'] in('done','error'):break
        print(f'{name:42} ends: {s["status"]:8} moved {f0:.2f} -> {s["frac"]:.2f} silent={g.evaluate("window.__a.paused")}');g.close();q.close()
    case('voice fails once',"window.__c=0;window.__bad=m=>m.key.endsWith(':3')&&window.__c++<1",None)
    case('voice always fails on one sentence',"window.__bad=m=>m.key.endsWith(':3')",None)
    case('sound lost its source',None,"window.__a.removeAttribute('src');window.__a.load()")
    c.close()
