import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script,runInNewContext} from 'node:vm'
const read = file => readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n')
const page = read('../public/lab/index.html')
const flight = read('flight.js')

test('standalone page includes current trainer and no host navigation',()=>{
  const shell = read('lab.js').replace('/* FLIGHT_CODE */',()=>flight+'\n')
  assert.ok(page.includes(shell), 'Rebuild with npm run build:lab')
  assert.ok(page.includes(read('flight.css')))
  assert.ok(page.includes('desktop-sentences-1'))
  assert.ok(page.includes('webxr-sentences-1'))
  assert.ok(page.includes('id="enterAB"'))
  assert.ok(page.includes('download="TwinT9-Lab.html"'))
  assert.ok(!/PRIVATE LAB|%BASE_URL%|chatgpt\.site\/verk/i.test(page))
  assert.match(page,/data-tab="flight"/)
  assert.doesNotMatch(page,/data-portal|src="\/door\.js"|FLIGHT_CODE|FLIGHT_STYLE/)
  new Script(page.split('<script>const DATA=')[1].replace(/^/,'const DATA=').split('</script>')[0])
})

test('all route letters have exactly one direction in each build and language',()=>{
  const schemes=JSON.parse(page.split('"schemes":')[1].split(',"pins"')[0])
  const routes=runInNewContext('('+flight.split('const routes=')[1].split('const box=')[0]+')')
  let count=0
  for(const [lang,rows] of Object.entries(routes)){
    assert.equal(rows.length,6)
    for(const groups of Object.values(schemes)){
      assert.equal(groups.length,8)
      for(const [,phrase] of rows){
        for(const letter of phrase.replaceAll(' ','')){
          assert.equal(groups.filter(g=>g.includes(letter)).length,1)
          if(lang==='en') assert.match(letter,/^[a-z]$/)
        }
        count++
      }
    }
  }
  assert.equal(count,84)
})
