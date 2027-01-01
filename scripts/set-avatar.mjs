import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createConnection } from 'node:net';
import { createHash,randomUUID } from 'node:crypto';

// Use only Orca's local named pipe or user-owned Unix socket. Never print, persist, or transmit
// its session credential anywhere other than its own local runtime.
export function localRuntime() {
  const profile=process.env.ORCA_USER_DATA_PATH||(process.platform==='win32'?path.join(process.env.APPDATA||'', 'orca'):process.platform==='darwin'?path.join(os.homedir(),'Library','Application Support','orca'):path.join(process.env.XDG_CONFIG_HOME||path.join(os.homedir(),'.config'),'orca'));
  if(!path.isAbsolute(profile))throw Error('Orca profile path unavailable.');
  const metadata=JSON.parse(fs.readFileSync(path.join(profile,'orca-runtime.json'),'utf8'));
  const transports=Array.isArray(metadata.transports)?metadata.transports:[metadata.transport];
  const pipe=transports.find(x=>x?.kind===(process.platform==='win32'?'named-pipe':'unix'));
  const prefix='\\\\.\\pipe\\orca-'+metadata.pid+'-';
  if(!Number.isInteger(metadata.pid)||metadata.pid<=0||typeof pipe?.endpoint!=='string'||typeof metadata.authToken!=='string'||!metadata.authToken||typeof metadata.runtimeId!=='string') throw Error('No trusted local Orca runtime.');
  if(process.platform==='win32') {
    if(!pipe.endpoint.startsWith(prefix))throw Error('Unexpected local named pipe.');
  }else{
    const uid=process.getuid?.(), parent=path.dirname(pipe.endpoint), dir=fs.lstatSync(parent), socket=fs.lstatSync(pipe.endpoint);
    if(uid===undefined||!path.isAbsolute(pipe.endpoint)||!socket.isSocket()||socket.uid!==uid||!dir.isDirectory()||dir.uid!==uid||(dir.mode&0o022)!==0)throw Error('Orca Unix socket is not owned by this user.');
  }
  return {endpoint:pipe.endpoint, authToken:metadata.authToken, runtimeId:metadata.runtimeId};
}
const methods=new Set(['bots.avatar.read','bots.avatar.upload']);
export function rpc(runtime,method,params) {
  if(!methods.has(method)) throw Error('Unexpected avatar RPC method');
  const id=randomUUID();
  return new Promise((resolve,reject)=>{
    const socket=createConnection(runtime.endpoint);
    let buf='',settled=false;
    const finish=(err,result)=>{
      if(settled)return;
      settled=true;clearTimeout(timer);socket.destroy();
      if(err)reject(err);else resolve(result);
    };
    const timer=setTimeout(()=>finish(Error('Orca avatar request timed out; check the current avatar before retrying.')),15000);
    socket.setEncoding('utf8');
    socket.on('connect',()=>socket.write(JSON.stringify({id,authToken:runtime.authToken,method,params})+'\n'));
    socket.on('error',()=>finish(Error('Could not reach local Orca. Start Orca and try again.')));
    socket.on('close',()=>finish(Error('Orca closed the avatar request; check the current avatar before retrying.')));
    socket.on('data',chunk=>{
      buf+=chunk;
      if(buf.length>4*1024*1024) return finish(Error('Oversize avatar response'));
      while(buf.includes('\n')){
        const end=buf.indexOf('\n'),line=buf.slice(0,end);buf=buf.slice(end+1);
        if(!line.trim())continue;
        let res;try{res=JSON.parse(line)}catch{return finish(Error('Invalid avatar RPC response'))}
        if(res._keepalive)continue;
        if(res.id!==id||(res._meta?.runtimeId&&res._meta.runtimeId!==runtime.runtimeId))return finish(Error('Orca runtime changed or returned mismatched response'));
        if(!res.ok)return finish(Error('Orca avatar API: '+(res.error?.code||'request failed')));
        return finish(null,res.result);
      }
    });
  });
}
export function pngInfo(png) {
  if(!Buffer.isBuffer(png)||png.length<33||!png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||png.toString('ascii',12,16)!=='IHDR'||png.readUInt32BE(16)!==512||png.readUInt32BE(20)!==512||png.length>2*1024*1024) throw Error('Expected a local 512 x 512 PNG avatar under 2 MiB.');
  return createHash('sha256').update(png).digest('hex').slice(0,16);
}
export async function applyAvatar(folder,avatarFile,{dryRun=false}={}) {
  const manifest=path.join(folder,'bot.json');
  const stat=fs.lstatSync(manifest);
  if(stat.isSymbolicLink()||!stat.isFile())throw Error('Expected an existing bot.json file.');
  const bot=JSON.parse(fs.readFileSync(manifest,'utf8'));
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bot.id)) throw Error('Bot manifest has no valid bot ID.');
  const png=fs.readFileSync(avatarFile);
  const version=pngInfo(png);
  if(dryRun)return {changed:false,dryRun:true,version};
  const runtime=localRuntime();
  const old=await rpc(runtime,'bots.avatar.read',{botId:bot.id});
  if(old?.png&&pngInfoSafe(Buffer.from(old.png,'base64'))===version) return {changed:false,version};
  // Backup the previously displayed picture (or built-in mascot label) locally.
  const backup=path.join(folder,'cute-emotes-avatar-backups');
  fs.mkdirSync(backup,{recursive:true});
  const suffix=randomUUID();
  let info={avatar:bot.avatar??null,avatarRevision:bot.avatarRevision??0,avatarRevisionEpoch:bot.avatarRevisionEpoch??null,botId:bot.id,time:new Date().toISOString()};
  if(old?.png) {fs.writeFileSync(path.join(backup,suffix+'.png'),Buffer.from(old.png,'base64'),{flag:'wx'});info.image=suffix+'.png'}
  fs.writeFileSync(path.join(backup,suffix+'.json'),JSON.stringify(info,null,2),{encoding:'utf8',flag:'wx'});
  await rpc(runtime,'bots.avatar.upload',{botId:bot.id,png:png.toString('base64'),expectedAvatarRevision:bot.avatarRevision??0,...(bot.avatarRevisionEpoch?{expectedAvatarEpoch:bot.avatarRevisionEpoch}:{})});
  const current=await rpc(runtime,'bots.avatar.read',{botId:bot.id});
  if(!current?.png||pngInfoSafe(Buffer.from(current.png,'base64'))!==version)throw Error('Avatar upload returned but readback verification failed.');
  return {changed:true,version};
}
function pngInfoSafe(png){try{return pngInfo(png)}catch{return null}}

