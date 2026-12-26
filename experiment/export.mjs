import fs from 'node:fs'
const f='src/composer-inspect.ts'
const src=fs.readFileSync('src/composer.ts','utf8').replace('for(const lower of ranked){','globalThis.__ordering=[...ranked];for(const lower of ranked){')
fs.writeFileSync(f,src)
try{
const {Composer}=await import('../'+f)
const obj={}
for(const lang of ['en','sv']){
 const c=new Composer();c.setLanguage(lang);c.add("2");void c.matches;obj[lang]=globalThis.__ordering
}
fs.writeFileSync('experiment/order.json',JSON.stringify(obj))
}finally{fs.unlinkSync(f)}
