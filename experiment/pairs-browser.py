from pathlib import Path
from playwright.sync_api import sync_playwright
import json,os,csv
base=Path('public/lab/index.html').absolute().as_uri()
Path('captures').mkdir(exist_ok=True)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox'])
 page=br.new_page(viewport=dict(width=1220,height=775))
 errors=[]
 page.set_default_timeout(4500)
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto(base);page.click('#sv');page.click('[data-tab=pairs]')
 assert page.input_value('#copyLang')=='sv'
 page.select_option('#pairCount','4');page.select_option('#sideA','OrbitPlus')
 page.click('#readyAB');assert 'different' in page.inner_text('#pairWarn')
 page.select_option('#sideA','Original');page.click('#readyAB')
 page.click('#beginAB');page.evaluate('window.dispatchEvent(new Event("blur"))')
 assert 'Interrupted' in page.inner_text('#infoAB')
 groups=json.loads(Path('experiment/results.json').read_text(encoding='utf8'))['schemes']
 def enter(i,touch=False):
  page.click('#beginAB')
  word=page.inner_text('#promptAB')
  name=page.inner_text('#pairTitle').split(' / ')[1].split(' · ')[0]
  keys=['a','w','d','s','ArrowLeft','ArrowUp','ArrowRight','ArrowDown']
  if i==2:
   wrong=(next(j for j,k in enumerate(groups[name]) if word[0] in k)+1)%8
   page.keyboard.press(keys[wrong]);page.keyboard.press('Backspace')
   page.keyboard.press('1')
  for ch in word:
   j=next(j for j,k in enumerate(groups[name]) if ch in k)
   if touch:page.click('[data-group="'+str(j)+'"]')
   else:page.keyboard.press(keys[j])
  if i==3:page.screenshot(path='captures/pairlive.png')
  preds=page.locator('#suggestAB button').all_inner_texts()
  choice=next(k+1 for k,v in enumerate(preds) if v.split()[-1]==word)
  if touch:page.locator('#suggestAB button').nth(choice-1).click()
  else:page.keyboard.press(str(choice))
 for i in range(10):enter(i)
 assert '4 complete pairs' in page.inner_text('#measuredAB')
 page.screenshot(path='captures/pairresult.png')
 assert page.is_visible('#drillAB')
 for export in ['#jsonAB','#csvAB']:
  with page.expect_download() as e:page.click(export)
  data=e.value.path().read_text(encoding='utf8')
  if export=='#csvAB':assert len(list(csv.DictReader(data.splitlines())))==10
  else:
   out=json.loads(data)
   assert out['results']['pairs']==4 and out['interrupted']==1
   assert out['rows'][2]['undo']==out['rows'][2]['misses']==1
   assert len(out['rows'][2]['confusion'])==1
 page.click('#drillAB')
 page.locator('#practiceAB button').nth(out['rows'][2]['confusion'][0]['expected']).click()
 assert 'complete' in page.inner_text('#practiceAB')
 page.click('#resetAB')
 page.set_viewport_size(dict(width=375,height=790))
 assert page.input_value('#leadAB')=='B'
 page.select_option('#copyLang','en');page.select_option('#rankMatch','same')
 page.click('#readyAB')
 for i in range(4):enter(i,True)
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 page.click('#stopPair');assert '1 complete pair' in page.inner_text('#measuredAB')
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 assert not errors,errors
 print('A/B setup, interruptions, 4 paired words, corrections, drill, CSV, JSON, 375px touch passed')
 br.close()
