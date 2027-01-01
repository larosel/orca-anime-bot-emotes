import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const pngMagic = Buffer.from([137,80,78,71,13,10,26,10]);
const maxPackBytes = 8 * 1024 * 1024;
const maxDecodedBytes = 16 * 1024 * 1024;
function validPng(bytes,name) {
 const side = name==='avatar.png'?512:200, height=name==='avatar.png'?512:150;
 return bytes.length>=33 && bytes.length<=2*1024*1024 && bytes.subarray(0,8).equals(pngMagic) &&
   bytes.toString('ascii',12,16)==='IHDR' && bytes.readUInt32BE(16)===side && bytes.readUInt32BE(20)===height;
}
export function matchesImage(bytes,entry,name) {
 return validPng(bytes,name) && ((bytes.length===entry.bytes && sha(bytes)===entry.sha256) ||
   (entry.legacySha256 && bytes.length===entry.legacyBytes && sha(bytes)===entry.legacySha256));
}
export function readCachedImage(file,entry,name) {
 if(!fs.existsSync(file))return null;
 const stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size>2*1024*1024)throw Error('Unexpected cached image: '+name);
 const bytes=fs.readFileSync(file);
 if(!matchesImage(bytes,entry,name))throw Error('Existing image differs from its verified version; refusing to overwrite chat history: '+file);
 return bytes;
}
export function decodePack(bytes,pack,character,names) {
 if(bytes.length!==pack.bytes||bytes.length>maxPackBytes||sha(bytes)!==pack.sha256)throw Error('Image pack checksum or size mismatch: '+character);
 const obj=JSON.parse(gunzipSync(bytes,{maxOutputLength:maxDecodedBytes}).toString('utf8'));
 if(obj.format!==1||obj.character!==character||obj.revision!==pack.revision||!obj.files||
   Object.keys(obj.files).length!==names.length||Object.keys(pack.files).length!==names.length)throw Error('Unexpected image pack structure.');
 const result=new Map();
 for(const name of names) {
  if(typeof obj.files[name]!=='string'||!pack.files[name])throw Error('Missing expected image: '+name);
  const png=Buffer.from(obj.files[name],'base64');
  if(!validPng(png,name)||png.length!==pack.files[name].bytes||sha(png)!==pack.files[name].sha256)throw Error('Image verification failed: '+name);
  result.set(name,png);
 }
 return result;
}
async function downloadPack(release,pack) {
 if(!/^v\d+\.\d+\.\d+$/.test(release)||!(/^[a-z0-9-]+\.json\.gz$/.test(pack.name))||
   !Number.isSafeInteger(pack.bytes)||pack.bytes<1||pack.bytes>maxPackBytes)throw Error('Invalid release image pack metadata.');
 let url=new URL('https://github.com/larosel/orca-anime-bot-emotes/releases/download/'+release+'/'+pack.name);
 const signal=AbortSignal.timeout(60000);
 for(let i=0;i<6;i++){
  if(url.protocol!=='https:'||!['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(url.hostname)||
   url.username||url.password)throw Error('Unexpected image pack download location.');
  const res=await fetch(url,{redirect:'manual',signal});
  if([301,302,303,307,308].includes(res.status)){
   const loc=res.headers.get('location');await res.body?.cancel();
   if(!loc)throw Error('Invalid image pack redirect.');url=new URL(loc,url);continue;
  }
  if(!res.ok||!res.body)throw Error('Image pack download failed (HTTP '+res.status+').');
  const reader=res.body.getReader();let n=0;const chunks=[];
  try{for(;;){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>pack.bytes)throw Error('Image pack exceeds verified size.');chunks.push(Buffer.from(value));}}
  finally{await reader.cancel().catch(()=>{});}
  return Buffer.concat(chunks,n);
 }
 throw Error('Too many image pack redirects.');
}
export async function prepareCharacter({index,character,revision,destination,names,packDir=null}) {
 const pack=index.packs?.[character];
 if(index.format!==1||!pack||pack.revision!==revision||pack.name!==character+'.json.gz')throw Error('Unknown or mismatched image pack: '+character);
 const cached=new Map();
 if(fs.existsSync(destination)&&path.resolve(fs.realpathSync(destination))!==path.resolve(destination))throw Error('Unexpected cached image folder redirection.');
 for(const name of names){
  const image=readCachedImage(path.join(destination,name),pack.files[name],name);
  if(image)cached.set(name,image);
 }
 if(cached.size===names.length)return {images:cached,pack,downloaded:false};
 let bytes;
 if(packDir){
  const file=path.join(packDir,pack.name),stat=fs.lstatSync(file);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size!==pack.bytes)throw Error('Invalid offline image pack.');
  bytes=fs.readFileSync(file);
 }else bytes=await downloadPack(index.release,pack);
 const images=decodePack(bytes,pack,character,names);
 for(const [name,image] of cached)images.set(name,image);
 return {images,pack,downloaded:true};
}
export function installPrepared(destination,prepared) {
 fs.mkdirSync(destination,{recursive:true});
 if(path.resolve(fs.realpathSync(destination))!==path.resolve(destination))throw Error('Unexpected sticker folder redirection.');
 for(const [name,bytes] of prepared.images){
  const target=path.join(destination,name);
  if(!readCachedImage(target,prepared.pack.files[name],name)){
   try{fs.writeFileSync(target,bytes,{flag:'wx'});}
   catch(err){if(err.code!=='EEXIST'||!readCachedImage(target,prepared.pack.files[name],name))throw err;}
  }
 }
}
