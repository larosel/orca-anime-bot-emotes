import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {decodePack, prepareCharacter, installPrepared, matchesImage} from './image-packs.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const index=JSON.parse(fs.readFileSync(path.join(root,'image-packs.json'),'utf8'));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'emotes.json'),'utf8'));
const names=[...catalog.emotes.map(e=>e.id+'.png'),'avatar.png'];
assert.equal(Object.keys(index.packs).length,32);
const directory=process.env.ANIME_BOT_EMOTES_TEST_PACK_DIR||null;
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'anime-emote-pack-test-'));
let total=0;
for(const theme of catalog.themes){
 const id=theme.id, pack=index.packs[id], destination=path.join(temp,id);
 const args={index,character:id,revision:theme.assetRevision??2,destination,names,packDir:directory};
 const prepared=await prepareCharacter(args);
 assert.equal(prepared.images.size,19);
 assert.equal(prepared.downloaded,true);
 assert.equal(fs.existsSync(destination),false);
 for(const [name,bytes] of prepared.images)assert.ok(matchesImage(bytes,pack.files[name],name));
 installPrepared(destination,prepared);
 // Nonexistent pack directory would fail if the cached path made another download attempt.
 const cached=await prepareCharacter({...args,packDir:path.join(temp,'nonexistent')});
 assert.equal(cached.downloaded,false);
 for(const [name,bytes] of cached.images)assert.deepEqual(bytes,prepared.images.get(name));
 if(directory){
  const tampered=Buffer.from(fs.readFileSync(path.join(directory,pack.name)));
  tampered[0]^=1;
  assert.throws(()=>decodePack(tampered,pack,id,names),/checksum/);
 }
 total+=prepared.images.size;
}
const id=catalog.themes[0].id,destination=path.join(temp,id),bad=path.join(destination,'happy.png');
const old=fs.readFileSync(bad);
fs.writeFileSync(bad,'corrupt cache');
await assert.rejects(prepareCharacter({index,character:id,revision:catalog.themes[0].assetRevision??2,destination,names,packDir:directory}),/refusing to overwrite/);
assert.equal(fs.readFileSync(bad,'utf8'),'corrupt cache');
fs.writeFileSync(bad,old);
console.log('PASS:',total,'verified PNGs; all 32 packs; no network or writes for complete cached packs; checksum failure and corrupt cache refusal.');
