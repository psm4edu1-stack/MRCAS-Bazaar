import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const base=process.argv[2],manifest=JSON.parse(readFileSync('manifest.json'));
const pending=Object.entries(manifest);
async function worker(){
 while(pending.length){
 const [path,hash]=pending.shift();
 let good=false;
 for(let i=0;i<3&&!good;i++){
 try{const response=await fetch(base+'/'+path,{redirect:'error',signal:AbortSignal.timeout(25000)});
 const buf=Buffer.from(await response.arrayBuffer());
 good=response.ok&&createHash('sha256').update(buf).digest('hex')===hash;
 }catch{}
 }
 assert(good,path);
 }}
await Promise.all(Array.from({length:5},worker));
console.log(Object.keys(manifest).length,'public files matched the reviewed local hashes');