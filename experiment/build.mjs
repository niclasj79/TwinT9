import fs from 'node:fs'
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
const read=s=>fs.readFileSync(s,'utf8').replaceAll('\r\n','\n'),uri=(f,m)=>'data:'+m+';base64,'+fs.readFileSync(f).toString('base64')
const font=uri('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2','font/woff2'),logo=uri('public/mark.svg','image/svg+xml'),lake=uri('public/lake.webp','image/webp')
let html=read('index.html').replace(/<link rel="preload".*\n/,'').replace(/<script type="module".*<\/script>/,'')
 .replace(/ *<!-- Online demo -->[\s\S]*?<!-- End online demo -->\n/,'')
 .replace(/ *<a class="lab" .*?<\/a>\n/,'')
 .replace('href="%BASE_URL%lab/"','data-lab href="?"')
 .replace('href="%BASE_URL%lab/?','data-lab href="?')
 .replaceAll('%BASE_URL%mark.svg',logo).replace('href="./"','href="?"').replace('TwinT9</div>','<a id="lab-link" href="?" style="color:inherit;text-decoration:none">Lab</a></div>')
 .replace(/The groups run clockwise.*?with MNO\./,'Read the four labels clockwise from the left on each wheel. Different lab builds put letters in different places.')
 .replace('<p class="fine"><a href="%BASE_URL%THIRD-PARTY.txt">Data and asset credits</a></p>','<details><summary>Credits and licenses</summary><pre style="white-space:pre-wrap">'+credits().replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></details>')
function credits(){return ['LICENSE','public/THIRD-PARTY.txt','public/hands/LICENSE.txt','experiment/wordfreq-notices.txt'].map(read).join('\n')+'\nDerived ranks and extended word lists CC BY-SA 4.0, adapted for this experiment.'}
const css=read('src/style.css').replace('@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',font).replace("'/lake.webp'","'"+lake+"'")
const result=await build({stdin:{contents:`export {createTrial} from './experiment/xr-sentences.js'
export {beginXR} from './src/xr.ts'
export {requestHandsSession} from './src/xr-startup.ts'
export const openKeyboard=()=>require('./src/main.ts')`,resolveDir:process.cwd()},globalName:'TwinEngine',bundle:true,format:'iife',platform:'browser',write:false,minify:true,target:'es2022',define:{'import.meta.env.DEV':'false'},plugins:[{name:'lab',setup(b){
 b.onLoad({filter:/[\\/]src[\\/](?:composer|main|xr|speed|results|check)\.ts$/},async ({path})=>{
  let s=read(path)
  path=path.replaceAll('\\','/')
  if(path.endsWith('/composer.ts'))s=s.replace('export const bindings = map', 'for (const lang of ["en","sv"]) for(const [i,g] of (Object.hasOwn(DATA.schemes,BUILD)?DATA.schemes[BUILD]:DATA.schemes.Original).entries())map.alphabets[lang][i+2]=(lang=="sv"?g:g.replace(/[åäö]/g,"")).toUpperCase();export const bindings = map').replace('for(const lower of ranked){','for(const lower of (["OrbitPlus","Bridge"].includes(BUILD)?WIDE[lang]:["Orbit","Frequency"].includes(BUILD)?ADAPTED[lang]:ranked)){')
  if(path.endsWith('/main.ts'))s=s.replace("import './style.css'",'').replace("state.c.setLanguage('en')","state.c.setLanguage(LANG)").replace("undefined,'en')","undefined,LANG)").replace("const box=speedStore(layout)","const box=speedStore(layout)")
  s=s.replace(/'twint9-(runs|words|check|speed)-v([12])'/g,"('twint9-$1-v$2-'+BUILD)")
  if(path.endsWith('/xr.ts'))s=s.replace("import.meta.env.BASE_URL+'lake.webp'",JSON.stringify(lake)).replace("import.meta.env.BASE_URL+'hands/'+side+'.glb'","(side==='left'?"+JSON.stringify(uri('public/hands/left.glb','model/gltf-binary'))+":"+JSON.stringify(uri('public/hands/right.glb','model/gltf-binary'))+")").replace('trace?.begin({started:', 'trace?.begin({build:BUILD,started:')
  return {contents:s,loader:'ts'}
 })
}}]})
let keyboard=result.outputFiles[0].text
const trials=await build({entryPoints:['experiment/pairs-ui.js'],bundle:true,format:'iife',platform:'browser',write:false,target:'es2022'})
const data=JSON.parse(read('experiment/results.json')),tables=[]
for(const [l,d] of Object.entries(data.data)){
 tables.push('### '+(l==='en'?'English':'Swedish')+'\n\n| Variant | First | First 3 | Spell | Left | Same | Cost | 95% Δ |\n|:---|---:|---:|---:|---:|---:|---:|---:|')
 for(const [name,r] of Object.entries(d.external)){
  tables.push('| '+name+' | '+[r.top1/r.words,r.top3/r.words,r.spell/r.words,r.left/r.actions,r.same/r.within].map(x=>(100*x).toFixed(2)).join(' | ')+' | '+(r.actions/r.words).toFixed(3)+' | '+(name==='Original'?'—':d.ci[name].map(x=>x.toFixed(2)).join(' to '))+' |')
 }
 tables.push('')
}
let paper=read('experiment/Paper.md').replace('TABLES',tables.join('\n'))
fs.writeFileSync('TwinT9-Research.md',paper)
let report=execFileSync('pandoc',['-f','gfm','-t','html','--wrap=none'],{input:paper}).toString().replaceAll('<table>','<div class="matrix"><table>').replaceAll('</table>','</table></div>')
let shell=read('experiment/lab.html').replace('PAPER_CONTENT',report).replace('FONT',font).replace('MARK',logo)
shell=shell.replace('PAIR_STYLE',read('experiment/pairs.css')).replace('PAIR_SCREEN',read('experiment/pairs.html'))
shell=shell.replace('FLIGHT_STYLE',()=>read('experiment/flight.css'))
const lab=read('experiment/lab.js').replace('/* FLIGHT_CODE */',()=>read('experiment/flight.js')+'\n')
let payload='const DATA='+JSON.stringify(data)+',ORDER='+read('experiment/order.json')+',WIDE='+read('experiment/wide.json')+',ADAPTED='+read('experiment/adapted.json')+',SAMPLE='+read('experiment/Synthetic-trace.json')+';\n'
payload+="const PARAMS=new URLSearchParams(location.search),BUILD=PARAMS.get('build'),LANG=PARAMS.get('lang')==='sv'?'sv':'en';\n"
payload+=keyboard+'\n;if(Object.hasOwn(DATA.schemes,BUILD)){document.head.innerHTML='+JSON.stringify(html.match(/<head>([\s\S]+?)<\/head>/)[1]+'<style>'+css+'</style>')+';document.body.innerHTML='+JSON.stringify(html.match(/<body>([\s\S]+?)<\/body>/)[1])+';document.getElementById("lab-link").textContent="‹ "+BUILD;for(const a of document.querySelectorAll("a[href^=\\"?\\"]:not(#lab-link,[data-lab])")){let u=new URL(a.href);u.searchParams.set("build",BUILD);u.searchParams.set("lang",LANG);a.href=u.href;}\n'+'TwinEngine.openKeyboard();\n}else{\n' +lab+'\n;'+trials.outputFiles[0].text+'\n}'
shell=shell.replace('</html>',()=>'<script>'+payload.replaceAll('</script','<\\/script')+'</script></html>')
fs.mkdirSync('public/lab',{recursive:true})
fs.writeFileSync('public/lab/index.html',shell.replaceAll('\r\n','\n'))
console.log('Lab',shell.length)
