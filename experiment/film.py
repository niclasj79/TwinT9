from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json,subprocess
base=Path('public/lab/index.html').absolute().as_uri()
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate','12','-vcodec','mjpeg','-i','-','-filter:v','fade=t=in:st=0:d=0.35,fps=24,format=yuv420p','-c:v','libx264','-threads','2','-crf','17','-preset','veryfast','-movflags','+faststart','TwinT9-Demo.mp4'],stdin=subprocess.PIPE)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader'])
 page=br.new_page(viewport=dict(width=1408,height=924))
 def visit(url):
  page.goto(base+url);page.wait_for_timeout(320)
  page.add_style_tag(content='body{min-height:800px!important;height:800px!important} html{overflow:hidden}#narrate{position:fixed;left:0;bottom:0;right:0;background:#04101f;color:#f5fbff;font-family:DM,"DM Sans",Arial,sans-serif;z-index:10000;height:124px;display:flex;align-items:center;padding:0 62px;border-top:2px solid #305168;gap:34px;font-size:25px}#narrate b{font-size:15px;letter-spacing:1px;color:#75ecd4;min-width:190px;text-transform:uppercase}')
  page.evaluate('''()=>{let el=document.createElement("div");el.id="narrate";el.innerHTML="<b></b><span></span>";document.body.appendChild(el)}''')
 def cap(ch,txt):
  page.locator('#narrate b').evaluate('(el,t)=>el.textContent=t',ch);page.locator('#narrate span').evaluate('(el,t)=>el.textContent=t',txt)
 def frame(n):
  b=page.screenshot(type='jpeg',quality=93)
  for _ in range(n):ff.stdin.write(b)
 visit('');page.select_option('#choice','Original');page.wait_for_timeout(400)
 cap('01  ·  Two thumbs','Eight swipes cover the alphabet. Can we predict more words on the first try?');frame(35)
 for i in [2,4,4,1]:
  page.evaluate('i=>wheels(i)',i);frame(5)
 page.evaluate('wheels()');frame(6)
 visit('?build=Original&lang=en');cap('02  ·  Desktop demo','Type “Come home.” With the familiar groups, home and good share four swipes.')
 for k in ['a','ArrowLeft','ArrowLeft','w','Space','d','ArrowLeft','ArrowLeft','w']:
  page.keyboard.press(k);page.wait_for_timeout(40);frame(5)
 frame(18);cap('03  ·  Correction','Preview home, confirm it and add the period. On Quest the right wrist selects words.')
 for k in ['Enter','Space','.']:
  page.keyboard.press(k);page.wait_for_timeout(60);frame(8)
 print('Typed',page.locator('#text').text_content(),flush=True);frame(20)
 visit('');page.select_option('#choice','Bridge');page.wait_for_timeout(410);cap('04  ·  Bridge','A larger vocabulary puts 94.71% of English test words in the top three. The group map stays familiar.');frame(51)
 page.click('#sv');page.select_option('#choice','OrbitPlus');page.wait_for_timeout(470)
 cap('05  ·  OrbitPlus','With new groups too, 89.46% of Swedish test words come first. The learning cost is still unknown.')
 for i in range(10):page.evaluate('i=>wheels(DATA.schemes.OrbitPlus.findIndex(s=>s.toUpperCase().includes("RÄKSMÖRGÅS"[i])))',i);frame(4)
 page.evaluate('wheels()');frame(19)
 page.click('[data-tab=replay]');cap('06  ·  Synthetic trace','The recorder tracks each wrist. Here a correction is followed by a dropped input.')
 for i in range(34):
  page.evaluate('v=>seek(v)',i*69);frame(1)
 page.evaluate('seek(2290)');frame(24)
 cap('07  ·  Replay','Scrub the timeline to inspect a lost hand. This example uses generated data.')
 for i in range(37):page.evaluate('v=>seek(v)',2290+i*114);frame(1)
 page.evaluate('seek(6400)');frame(19)
 page.click('[data-tab=bench]');page.select_option('#choice','Bridge');page.wait_for_timeout(320);cap('08  ·  Headset trial','Try Original against Bridge first. Only real sessions can tell us about comfort and speed.');frame(49)
 br.close()
ff.stdin.close();assert ff.wait()==0
