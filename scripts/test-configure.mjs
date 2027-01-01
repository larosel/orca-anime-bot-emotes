import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const packArgs=process.env.ANIME_BOT_EMOTES_TEST_PACK_DIR?['--pack-dir',process.env.ANIME_BOT_EMOTES_TEST_PACK_DIR]:[];
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'cute-emotes-test-'));
// Exercise the actual installed-bundle pointer with an isolated profile.
const profile=path.join(temp,'profile');
const guideRoot=path.join(profile,'plugins','local.anime-bot-emotes');
const guidePath=path.join(guideRoot,'current');
const firstHash='a'.repeat(64), secondHash='b'.repeat(64);
const guide=fs.readFileSync(path.join(root,'GUIDELINES.md'),'utf8');
for(const hash of [firstHash,secondHash]){
 fs.mkdirSync(path.join(guideRoot,hash),{recursive:true});
 fs.writeFileSync(path.join(guideRoot,hash,'GUIDELINES.md'),guide+(hash===secondHash?'\n# Updated shared rule\n':''));
}
fs.writeFileSync(guidePath,firstHash);
process.env.ORCA_USER_DATA_PATH=profile;
const bot=path.join(temp,'test-bot');
fs.mkdirSync(bot);
const f=path.join(bot,'SOUL.md');
const original='# Test bot\r\n\r\nExisting instructions.\r\n';
fs.writeFileSync(f,original);
function run(...args){
 const r=spawnSync(process.execPath,[path.join(root,'scripts','configure-bot.mjs'),'--bots-root',temp,'--bot','test-bot',...packArgs,...args],{encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);
}
run('--theme','anime-mint','--dry-run');
assert.equal(fs.readFileSync(f,'utf8'),original);
run('--theme','anime-mint');
let text=fs.readFileSync(f,'utf8');
assert.ok(text.startsWith(original));
assert.ok(text.includes('assets/anime-mint/happy.png'));
assert.equal((text.match(/cute-emotes:begin/g)||[]).length,1);
run('--theme','anime-mint');
assert.equal(fs.readFileSync(f,'utf8'),text);
run('--theme','anime-plum');
text=fs.readFileSync(f,'utf8');
assert.ok(!text.includes('/anime-mint/'));
assert.ok(text.includes('/anime-plum/'));
assert.equal((text.match(/cute-emotes:begin/g)||[]).length,1);
run('--remove');
text=fs.readFileSync(f,'utf8');
assert.ok(text.startsWith(original));
assert.ok(!text.includes('cute-emotes:begin'));
assert.equal(fs.readdirSync(bot).filter(n=>n.includes('backup')).length,3);
console.log('PASS: dry run, apply, idempotency, theme switching, backup, remove. Fixture: '+temp);

// Separate local bot identities, including two bots that use the same agent model.
const peer=path.join(temp,'peer-bot');
fs.mkdirSync(peer);
const pf=path.join(peer,'SOUL.md');
const peerOriginal='# Peer bot\n\nIndependent reviewer role.\n';
fs.writeFileSync(pf,peerOriginal);
const catalog=JSON.parse(fs.readFileSync(path.join(root,'emotes.json'),'utf8'));
const invoke=(id,...args)=>{
 const r=spawnSync(process.execPath,[path.join(root,'scripts','configure-bot.mjs'),'--bots-root',temp,'--bot',id,...packArgs,...args],{encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);
};
invoke('test-bot','--character','anime-brown');
invoke('peer-bot','--character','anime-plum');
const peerBefore=fs.readFileSync(pf,'utf8');
assert.ok(peerBefore.startsWith(peerOriginal));
assert.ok(peerBefore.includes('/anime-plum/happy.png'));
assert.ok(peerBefore.includes('Selected character ID: anime-plum'));
assert.ok(guide.includes('anime-plum — Plum (Playful prankster)'));
assert.ok(guide.includes('ice-crystal — Ice Crystal (Cool minimalist)'));
assert.ok(fs.readFileSync(f,'utf8').includes('/anime-brown/happy.png'));
assert.ok(peerBefore.includes(guideRoot.replaceAll('\\','/')+'/current'));
assert.ok(peerBefore.includes(guideRoot.replaceAll('\\','/')+'/<hash>/GUIDELINES.md'));
assert.ok(!peerBefore.includes(firstHash));
assert.ok(peerBefore.includes('always add exactly one appropriate emotion image'));
assert.ok(guide.includes('Speak to other bots like close friends'));
assert.ok(!peerBefore.includes('Speak to other bots like close friends'));
assert.ok(guide.includes('Address the user warmly and respectfully'));
assert.ok(!peerBefore.includes('Address the user warmly and respectfully'));
assert.ok(guide.includes('short, natural exchanges rather than formal reports'));
assert.ok(!peerBefore.includes('short, natural exchanges rather than formal reports'));
assert.ok(guide.includes('Disagree directly with concrete evidence'));
assert.ok(!peerBefore.includes('Disagree directly with concrete evidence'));
assert.ok(!/[가-힣]/.test(peerBefore));
assert.ok(!/[가-힣]/.test(guide));
assert.ok(guide.includes("Follow the user's preferred language"));
assert.ok(peerBefore.includes('Omit only for code-only replies, exact output formats, or sensitive conversations'));
assert.equal((peerBefore.match(/\/assets\/anime-plum\/[a-z]+\.png/g)||[]).length,18);
invoke('test-bot','--character','anime-mint');
assert.equal(fs.readFileSync(pf,'utf8'),peerBefore);
const firstBefore=fs.readFileSync(f,'utf8');
assert.ok(firstBefore.includes('/anime-mint/happy.png'));
invoke('test-bot'); // reapply instructions, preserving selected character
assert.equal(fs.readFileSync(f,'utf8'),firstBefore);
assert.equal(fs.readFileSync(pf,'utf8'),peerBefore);
const report=spawnSync(process.execPath,[path.join(root,'scripts','configure-bot.mjs'),'--bots-root',temp,'--assignments'],{encoding:'utf8'});
assert.equal(report.status,0,report.stderr);
assert.match(report.stdout,/peer-bot: anime-plum/);
assert.match(report.stdout,/test-bot: anime-mint/);
if(catalog.themes.some(c=>c.id==='silver-moon') && catalog.themes.some(c=>c.id==='cat-ear')){
 invoke('test-bot','--character','silver-moon');
 invoke('peer-bot','--character','cat-ear');
 const first=fs.readFileSync(f,'utf8'), second=fs.readFileSync(pf,'utf8');
 assert.ok(first.includes('/silver-moon/happy.png'));
 assert.ok(second.includes('/cat-ear/happy.png'));
 assert.ok(!first.includes('/cat-ear/') && !second.includes('/silver-moon/'));
 invoke('test-bot','--character','anime-brown');
 assert.equal(fs.readFileSync(pf,'utf8'),second);
}
console.log('PASS: independent character assignments, preserve previous role and selection, common rules and assignment report.');



// New release changes the pointer but requires no per-bot rewrite.
const beforeUpdate=fs.readFileSync(pf,'utf8');
fs.writeFileSync(guidePath,secondHash);
const newest=fs.readFileSync(path.join(guideRoot,fs.readFileSync(guidePath,'utf8').trim(),'GUIDELINES.md'),'utf8');
assert.match(newest,/Updated shared rule/);
invoke('peer-bot');
assert.equal(fs.readFileSync(pf,'utf8'),beforeUpdate);
console.log('PASS: shared guide update via current pointer with unchanged bot instructions.');

// Redesigned characters use a new stable sticker revision, leaving v2 messages intact.
const oldSticker=path.join(temp,'.cute-emotes-assets-v2','assets','anime-plum','happy.png');
fs.mkdirSync(path.dirname(oldSticker),{recursive:true});
fs.writeFileSync(oldSticker,'legacy image bytes');
invoke('peer-bot','--character','anime-plum');
const redesignSoul=fs.readFileSync(pf,'utf8');
assert.ok(redesignSoul.includes('.cute-emotes-assets-v3/assets/anime-plum/happy.png'));
assert.equal(fs.readFileSync(oldSticker,'utf8'),'legacy image bytes');
console.log('PASS: redesigned assets in v3, legacy v2 image preserved.');

const beforeExpansion=fs.readFileSync(pf,'utf8');
for(const added of catalog.themes.slice(20)){
 invoke('test-bot','--character',added.id);
 const configured=fs.readFileSync(f,'utf8');
 assert.ok(configured.includes('Selected character ID: '+added.id));
 assert.ok(configured.includes('/assets/'+added.id+'/happy.png'));
 assert.ok(guide.includes('### '+added.id+' —'));
 assert.equal(fs.readFileSync(pf,'utf8'),beforeExpansion);
}
console.log('PASS: twelve added characters configure independently with shared personalities.');

// Verify the public Git install key using a realistic isolated installation.
const publicRoot=path.join(profile,'plugins','larosel.anime-bot-emotes');
fs.mkdirSync(path.join(publicRoot,firstHash),{recursive:true});
fs.writeFileSync(path.join(publicRoot,firstHash,'GUIDELINES.md'),guide);
fs.writeFileSync(path.join(publicRoot,'current'),firstHash);
invoke('peer-bot');
assert.ok(fs.readFileSync(pf,'utf8').includes(publicRoot.replaceAll('\\','/')+'/current'));
assert.ok(!fs.readFileSync(pf,'utf8').includes(guideRoot.replaceAll('\\','/')+'/current'));
console.log('PASS: public Git install key and shared-guide discovery.');

// Revisions preserve the prior v3 chat assets for the five revised characters.
const historic=path.join(temp,'.cute-emotes-assets-v3','assets','rose-princess','happy.png');
fs.mkdirSync(path.dirname(historic),{recursive:true});
if(!fs.existsSync(historic))fs.writeFileSync(historic,'prior sticker');
const prior=fs.readFileSync(historic);
invoke('test-bot','--character','rose-princess');
assert.ok(fs.readFileSync(f,'utf8').includes('.cute-emotes-assets-v4/assets/rose-princess/happy.png'));
assert.deepEqual(fs.readFileSync(historic),prior);
console.log('PASS: v4 artwork uses its own stable path, v3 chat history preserved.');

// Migration from old plugin ID: preserve original role and character; replace only managed block.
const legacyGuide=path.join(profile,'plugins','local.cute-emotes').replaceAll('\\','/');
const legacyBlock=['<!-- cute-emotes:begin -->','Old pointer: '+legacyGuide+'/current','- Done: ![Done](<'+temp.replaceAll('\\','/')+'/.cute-emotes-assets-v3/assets/anime-plum/done.png>)','<!-- cute-emotes:end -->'].join('\n');
fs.writeFileSync(pf,peerOriginal+'\n'+legacyBlock+'\n');
invoke('peer-bot');
const migrated=fs.readFileSync(pf,'utf8');
assert.ok(migrated.startsWith(peerOriginal));
assert.ok(migrated.includes(publicRoot.replaceAll('\\','/')+'/current'));
assert.ok(migrated.includes('Selected character ID: anime-plum'));
assert.equal((migrated.match(/cute-emotes:begin/g)||[]).length,1);
assert.ok(!migrated.includes(legacyGuide+'/current'));
console.log('PASS: old plugin identity migrates without changing role or character.');
