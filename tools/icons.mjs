// Bakes the pictures of the seven drinks for the phone page from drinkart.js:
//   nice -n 19 node tools/icons.mjs [folder]      (default pad/cast)
// drink-<id>.webp (384 x 384), on a transparent ground, with the ids of items. Run it again after a
// change to a picture.
import {spawnSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
const folder=process.argv[2]??'pad/cast'
const bake=`JSON.stringify(Object.fromEntries(items.map((d,id)=>id&&['drink-'+id,drinkCard(id,384).toDataURL('image/webp',.9)]).filter(Boolean)))`
const run=spawnSync('node',['tools/drive.mjs',':.2','='+bake],{encoding:'utf8',maxBuffer:16e6})
const line=run.stdout.split('\n').find(l=>l.startsWith('{"drink-1"'))
if(!line)throw Error('Nothing baked\n'+run.stdout.slice(-600)+run.stderr.slice(-900))
mkdirSync(folder,{recursive:true})
let total=0
for(const [name,url] of Object.entries(JSON.parse(line))){
 const data=Buffer.from(url.split(',')[1],'base64');total+=data.length
 writeFileSync(`${folder}/${name}.webp`,data)
}
console.log(`7 pictures in ${folder}, ${Math.round(total/1024)} kB`)
