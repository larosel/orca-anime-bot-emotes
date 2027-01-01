import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { applyAvatar, pngInfo } from './set-avatar.mjs';
import {prepareCharacter,installPrepared} from './image-packs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root,'emotes.json'),'utf8'));
const index=JSON.parse(fs.readFileSync(path.join(root,'image-packs.json'),'utf8'));
const imageNames=[...catalog.emotes.map(e=>e.id+'.png'),'avatar.png'];
const BEGIN = '<!-- cute-emotes:begin -->';
const END = '<!-- cute-emotes:end -->';
const argv = process.argv.slice(2);
const opt = {theme:null,dryRun:false,remove:false,list:false,assignments:false,all:false,avatar:false,bot:null,packDir:null,botsRoot:path.join(os.homedir(),'.orca','bots')};
for(let i=0;i<argv.length;i++) {
  const k=argv[i];
  if(k==='--help'){ console.log('node scripts/configure-bot.mjs --list | --bot <id> [--character <character-id>] [--avatar] [--pack-dir <folder>] [--dry-run|--remove] | --all [--theme ...]');process.exit(0)}
  if(['--list','--assignments','--all','--dry-run','--remove','--avatar'].includes(k)){ opt[{'--list':'list','--assignments':'assignments','--all':'all','--dry-run':'dryRun','--remove':'remove','--avatar':'avatar'}[k]]=true;continue}
  if(['--bot','--theme','--character','--bots-root','--pack-dir'].includes(k) && argv[i+1] && !argv[i+1].startsWith('--')){opt[{'--bot':'bot','--theme':'theme','--character':'theme','--bots-root':'botsRoot','--pack-dir':'packDir'}[k]]=argv[++i];continue}
  throw Error('Unexpected argument: '+k);
}
if(opt.theme && !catalog.themes.some(t=>t.id===opt.theme)) throw Error('Unknown theme: '+opt.theme);
if(!fs.existsSync(opt.botsRoot)) throw Error('Orca bot folder not found: '+opt.botsRoot);
const botsRoot=fs.realpathSync(opt.botsRoot);
if(opt.avatar&&(opt.remove||opt.all))throw Error('Apply avatar to one explicitly named bot at a time.');
if(opt.avatar&&botsRoot!==fs.realpathSync(path.join(os.homedir(),'.orca','bots')))throw Error('Avatar upload is restricted to the local Orca bot home.');
const dirs=fs.readdirSync(botsRoot,{withFileTypes:true}).filter(d=>d.isDirectory()&&!d.isSymbolicLink()&&fs.existsSync(path.join(botsRoot,d.name,'SOUL.md'))).map(d=>d.name).sort();
function existingTheme(text){const start=text.indexOf(BEGIN),end=text.indexOf(END); if(start<0||end<start)return null; const match=text.slice(start,end).match(/\/assets\/([a-z0-9-]+)\/[a-z0-9-]+\.png/); return match && catalog.themes.some(t=>t.id===match[1])?match[1]:null;}
if(opt.list){ console.log(dirs.join('\n'));process.exit(0)}
if(opt.assignments){for(const id of dirs){const t=existingTheme(fs.readFileSync(path.join(botsRoot,id,'SOUL.md'),'utf8'));console.log(id+': '+(t||'(unassigned)'))}process.exit(0)}
if(Boolean(opt.bot)===opt.all) throw Error('Choose exactly one --bot <id or name> or --all. Use --list to find bot IDs.');
function resolveBot(selector){
 // Folder identity wins. Otherwise accept an exact, case-insensitive display name or UUID.
 if(dirs.includes(selector))return selector;
 const key=selector.toLowerCase();
 const matches=dirs.filter(folder=>{
  try{const file=path.join(botsRoot,folder,'bot.json'),st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink())return false;const b=JSON.parse(fs.readFileSync(file,'utf8'));return [b.name,b.id].some(v=>typeof v==='string'&&v.toLowerCase()===key)}catch{return false}
 });
 if(matches.length!==1)throw Error(matches.length?'Bot name is ambiguous; specify its folder ID.':'No local bot found: '+selector);
 return matches[0];
}
const targets=opt.all?dirs:[resolveBot(opt.bot)];
if(targets.some(t=>!dirs.includes(t))) throw Error('Bot ID does not match an existing SOUL.md: '+targets.join(', '));
const normalBotsRoot=path.resolve(os.homedir(),'.orca','bots');
const profile=process.env.ORCA_USER_DATA_PATH||(process.platform==='win32'?path.join(process.env.APPDATA||'', 'orca'):process.platform==='darwin'?path.join(os.homedir(),'Library','Application Support','orca'):path.join(process.env.XDG_CONFIG_HOME||path.join(os.homedir(),'.config'),'orca'));
if(!path.isAbsolute(profile))throw Error('Orca profile path unavailable.');
// Orca updates its current pointer when a new plugin bundle is installed.
// Keep the pointer, not a version-specific guide path, in each bot's SOUL.
// Orca uses <repository owner>.<manifest id> for Git installs and local.<id> for folder installs.
const manifest=JSON.parse(fs.readFileSync(path.join(root,'orca-plugin.json'),'utf8'));
const pluginParent=path.resolve(profile,'plugins');
const localKey='local.'+manifest.id;
const repoKey='larosel.'+manifest.id;
const installedKey=path.basename(path.dirname(root));
const runningInstalledBundle=path.resolve(path.dirname(path.dirname(root)))===pluginParent &&
 /^[a-f0-9]{64}$/.test(path.basename(root)) && [localKey,repoKey].includes(installedKey);
const pluginKey=runningInstalledBundle?installedKey:
 [repoKey,localKey].find(key=>fs.existsSync(path.join(pluginParent,key,'current')))||localKey;
const guideRoot=path.resolve(pluginParent,pluginKey);
const guideBase=guideRoot.replaceAll('\\','/');
if(/[\r\n<>]/.test(guideBase))throw Error('Unsupported guide folder path.');
if(!opt.remove){
 const current=fs.readFileSync(path.join(guideRoot,'current'),'utf8').trim();
 if(!/^[0-9a-f]{64}$/.test(current))throw Error('Invalid Anime Bot Emotes installed bundle pointer.');
 const guide=path.join(guideRoot,current,'GUIDELINES.md');
 if(!fs.existsSync(guide)||!fs.lstatSync(guide).isFile()||fs.lstatSync(guide).isSymbolicLink())throw Error('Install or update Anime Bot Emotes before configuring bots: shared GUIDELINES.md missing.');
}

// Each design revision uses a new stable directory; earlier chat image paths remain valid.
function stickerRoot(theme){
 const revision=catalog.themes.find(t=>t.id===theme)?.assetRevision??2;
 if(!Number.isSafeInteger(revision)||revision<2)throw Error('Invalid sticker revision.');
 return path.resolve(path.resolve(opt.botsRoot)===normalBotsRoot?path.join(profile,'plugins-data',pluginKey,'stickers-200x150-v'+revision):path.join(botsRoot,'.cute-emotes-assets-v'+revision));
}
function stickerBase(theme){
 const base=stickerRoot(theme).replaceAll('\\','/');
 if(/[\r\n<>]/.test(base))throw Error('Unsupported sticker folder path.');
 return base;
}
function characterDestination(theme){return path.join(stickerRoot(theme),'assets',theme);}
function assetRevision(theme){return catalog.themes.find(t=>t.id===theme)?.assetRevision??2;}
const preparedByTheme=new Map();
async function prepare(theme){
 if(!preparedByTheme.has(theme)){
  const prepared=await prepareCharacter({index,character:theme,revision:assetRevision(theme),destination:characterDestination(theme),names:imageNames,packDir:opt.packDir});
  preparedByTheme.set(theme,prepared);
  console.log(theme+': '+(prepared.downloaded?'verified image pack':'verified existing image cache'));
 }
 return preparedByTheme.get(theme);
}
function block(eol,theme) {
 const base=stickerBase(theme);
 const body=[
 BEGIN,
 '## Anime Bot Emotes — Emotion stickers',
 '### Shared guidelines (required reading)',
 'When starting or resuming a conversation, first read `'+guideBase+'/current` to obtain the current installed bundle hash.',
 'Use that hash as the folder name and read all of `'+guideBase+'/<hash>/GUIDELINES.md`. Follow its shared tone, discussion and collaboration rules. After an update, the current pointer changes; read the latest guide. If you already read this version during the conversation, reuse it.',
 'If you cannot read the guide, do not claim you did. Keep your existing role instructions and the mandatory sticker rule below.',
 'Selected character ID: '+theme+'. Apply only that character’s personality and expression rules in the guide.',
 '### Emotion images (required)',
 'In ordinary chat and discussion, always add exactly one appropriate emotion image on a separate Markdown line at the end of your reply.',
 'You do not need to read the image or call a tool to display it. Output the matching Markdown syntax below directly, outside code blocks.',
 'Omit only for code-only replies, exact output formats, or sensitive conversations. Choose a fitting expression even for neutral explanations. Completion, errors and work-in-progress emotions must reflect actual state.',
 'Follow the user’s preferred language and use a friendly, respectful tone with the user; speak casually with peers.',
 '### Sticker reference',
 ...catalog.emotes.map(e=>'- '+e.meaningEn+': !['+e.labelEn+'](<'+base+'/assets/'+theme+'/'+e.id+'.png>)'),
 END
 ];
 return body.join(eol);
}
const plans=[];
for(const id of targets){
 const file=path.join(botsRoot,id,'SOUL.md');
 if(fs.lstatSync(file).isSymbolicLink() || !fs.lstatSync(file).isFile())throw Error('Not a normal SOUL.md file: '+file);
 const real=fs.realpathSync(file);
 if(path.relative(botsRoot,real).startsWith('..')||path.isAbsolute(path.relative(botsRoot,real)))throw Error('Invalid bot file path');
 const old=fs.readFileSync(real,'utf8');
 const eol=old.includes('\r\n')?'\r\n':'\n';
 const start=old.indexOf(BEGIN),end=old.indexOf(END);
 if((start===-1)!==(end===-1) || (start!==-1&&(end<start||old.indexOf(BEGIN,start+1)!==-1||old.indexOf(END,end+1)!==-1)))throw Error('Invalid Anime Bot Emotes markers in '+file);
 const theme=opt.theme||existingTheme(old)||'anime-brown';
 let next=old;
 if(start>=0){
  next=old.slice(0,start)+(opt.remove?'':block(eol,theme))+old.slice(end+END.length);
 } else if(!opt.remove) {
  next=old+(old.endsWith(eol+eol)?'':old.endsWith(eol)?eol:eol+eol)+block(eol,theme)+eol;
 }
 const prepared=opt.remove?null:await prepare(theme);
 const avatarFile=path.join(characterDestination(theme),'avatar.png');
 if(opt.avatar){
  pngInfo(prepared.images.get('avatar.png'));
  const botFile=path.join(path.dirname(real),'bot.json'),st=fs.lstatSync(botFile);
  if(!st.isFile()||st.isSymbolicLink()||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(JSON.parse(fs.readFileSync(botFile,'utf8')).id)))throw Error('Expected an existing local bot manifest with valid UUID.');
 }
 plans.push({id,file:real,old,next,theme,avatarFile,prepared});
}
for(const p of plans){
 if(!opt.dryRun&&!opt.remove)installPrepared(characterDestination(p.theme),p.prepared);
 if(p.old===p.next)console.log(p.id+': sticker instructions unchanged');
 else if(opt.dryRun)console.log(p.id+': would '+(opt.remove?'remove':'apply '+p.theme)+' Anime Bot Emotes');
 else {
  // Do not silently replace changes made after reading SOUL.md.
  if(fs.readFileSync(p.file,'utf8')!==p.old) throw Error('SOUL.md changed during configuration: '+p.file);
  const suffix=randomUUID();
  const backup=p.file+'.cute-emotes-backup-'+suffix+'.md';
  fs.writeFileSync(backup,p.old,{flag:'wx',encoding:'utf8'});
  const temp=p.file+'.cute-emotes-'+suffix+'.tmp';
  fs.writeFileSync(temp,p.next,{flag:'wx',encoding:'utf8'});
  fs.renameSync(temp,p.file);
  console.log(p.id+': '+(opt.remove?'removed':'applied '+p.theme)+'; backup '+backup);
 }
 if(opt.avatar&&opt.dryRun){console.log(p.id+': would set profile avatar '+p.theme);}
 else if(opt.avatar){
  const result=await applyAvatar(path.dirname(p.file),p.avatarFile,{dryRun:opt.dryRun});
  console.log(p.id+': '+(result.dryRun?'would set':result.changed?'updated and verified':'already matches')+' profile avatar '+p.theme);
 }
}


