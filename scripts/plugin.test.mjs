import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
for(const script of ['test-html-panel.mjs','test-configure.mjs','test-image-packs.mjs']){
 test(script,()=>{execFileSync(process.execPath,[path.join(root,'scripts',script)],{stdio:'inherit'});});
}
