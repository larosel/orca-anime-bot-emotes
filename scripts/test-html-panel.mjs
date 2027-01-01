import fs from 'node:fs'
import vm from 'node:vm'
import path from 'node:path'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const code=fs.readFileSync(path.join(root,'panel','index.html'),'utf8').split('<script>')[1].split('</script>')[0]
let selected=null,copied='',allowCopy=true
function element(){return {value:'',textContent:'',children:[],dataset:{},style:{},events:{},attrs:{},disabled:false,append(...xs){this.children.push(...xs);if(!this.value&&xs[0]?.value)this.value=xs[0].value},setAttribute(k,v){this.attrs[k]=v},querySelectorAll(){return this.children},addEventListener(k,v){this.events[k]=v},focus(){},select(){selected=this},setSelectionRange(){}}}
const nodes=new Map()
const document={documentElement:{lang:''},getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)},createElement:element,execCommand(cmd){assert.equal(cmd,'copy');if(!allowCopy)return false;copied=selected.value;return true}}
const host={locale:'ko-KR'};const storage=new Map();let tick;
for(const id of ['language','mode']){const el=document.getElementById(id);el.options=[element(),element(),element()];}
document.getElementById('mode').value='both';
vm.runInNewContext(code,{document,orca:host,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setInterval:f=>{tick=f}})
const $=id=>document.getElementById(id)
assert.equal($('gallery').children.length,32)
assert.equal($('countBadge').textContent,'32 × 18')
assert.equal($('copyRequest').disabled,true)
assert.equal(copied,'')
$('mode').value='both';$('bot').value='astra';$('bot').events.input()
assert.equal($('copyRequest').disabled,false)
$('character').value='cat-ear';$('character').events.change()
assert.equal($('avatar').src,'../assets/cat-ear/avatar.webp')
assert.equal($('sheet').src,'../assets/cat-ear/sheet.webp')
$('copyRequest').events.click()
assert.match(copied,/--bot astra --character cat-ear --avatar/)
assert.match($('status').textContent,/복사했습니다/)
$('mode').value='stickers';$('mode').events.change();$('copyCommand').events.click()
assert.ok(copied.endsWith('--character cat-ear'));assert.ok(!copied.includes('--avatar'))
allowCopy=false;$('copyList').events.click()
assert.match($('status').textContent,/Ctrl\+C/)
console.log('PASS: 32 characters, bot alias, copy request, direct command and copy fallback.')


for(const b of $('gallery').children){ $('character').value=b.dataset.id;$('character').events.change();assert.equal($('avatar').src,'../assets/'+b.dataset.id+'/avatar.webp');assert.equal($('sheet').src,'../assets/'+b.dataset.id+'/sheet.webp'); }
assert.equal($('gallery').children.length*2,64);
console.log('PASS: all 32 preview selections stay within 64-image path budget.');

// Locale switching must preserve the selected character and command.
$('bot').value='astra';$('bot').events.input();$('character').value='cat-ear';$('character').events.change();
const before=$('command').value;
assert.equal(document.documentElement.lang,'ko');assert.equal($('galleryLabel').textContent,'캐릭터 선택');
assert.equal($('sheetLabels').children[0].textContent,'기뻐요');
$('language').value='en';$('language').events.change();
assert.equal(document.documentElement.lang,'en');assert.equal($('galleryLabel').textContent,'Choose a character');
assert.equal($('sheetLabels').children[0].textContent,'Happy');assert.match($('name').textContent,/Cat Girl/);
assert.equal($('command').value,before);assert.match($('request').value,/Apply the Cat Girl/);
$('copyRequest').events.click();assert.match($('status').textContent,/Ctrl\+C/);
assert.equal(storage.get('anime-bot-emotes-language'),'en');
$('language').value='auto';$('language').events.change();assert.equal(document.documentElement.lang,'ko');
host.locale='en-US';tick();assert.equal(document.documentElement.lang,'en');
assert.equal($('character').value,'cat-ear');assert.equal($('avatar').src,'../assets/cat-ear/avatar.webp');
console.log('PASS: Orca locale autodetection, Korean/English manual switching, localized labels, unchanged selection and commands.');
