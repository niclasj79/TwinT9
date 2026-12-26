from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json
base=Path('public/lab/index.html').absolute().as_uri()
Path('captures').mkdir(exist_ok=True)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader'])
 page=br.new_page(viewport=dict(width=1280,height=800))
 errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto(base);page.wait_for_timeout(300)
 print(page.title(),errors)
 page.screenshot(path='captures/lab1.png')
 page.click('#sv');page.select_option('#choice','Bridge');page.click('#play')
 page.click('[data-tab=replay]');page.set_input_files('#load','experiment/Synthetic-trace.json')
 page.click('#loss');print(page.inner_text('#eventLane'));assert 'dropped' in page.inner_text('#eventLane')
 page.click('#toggle');page.wait_for_timeout(500);page.click('#toggle')
 page.screenshot(path='captures/lab2.png')
 page.click('[data-tab=paper]');assert 'Swedish' in page.inner_text('#report')
 page.click('[data-tab=bench]');page.set_viewport_size(dict(width=375,height=740))
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 page.set_viewport_size(dict(width=1280,height=800))
 for name,groups in json.loads(Path('experiment/results.json').read_text(encoding='utf8'))['schemes'].items():
  for lang in ['en','sv']:
   page.goto(base+'?build='+name+'&lang='+lang)
   page.wait_for_timeout(65)
   assert page.locator('#targets button').count()>4,errors
   expected=''.join(c for c in groups[0] if lang=='sv' or c not in 'åäö').upper()
   assert page.locator('[data-action=left5]').get_attribute('aria-label').endswith(expected)
   target='home' if lang=='en' else 'hej'
   for ch in target:
    pos=next(i for i,g in enumerate(groups) if ch in g)
    page.keyboard.press(['a','w','d','s','ArrowLeft','ArrowUp','ArrowRight','ArrowDown'][pos])
   print(name,lang,page.locator('#text').text_content())
   if name=='OrbitPlus' and lang=='en':page.screenshot(path='captures/lab3.png')
   page.click('#menu')
   assert page.locator('a[data-lab]').count()==2
   assert page.locator('a[data-lab]').last.get_attribute('href')=='?trial=sentences'
   assert 'build='+name in page.locator('[href*="practice"]').get_attribute('href')
 assert not errors,errors
 br.close()
