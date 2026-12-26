import {createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {runtimeAssetPlan} from './package-runtime-assets.mjs';

const edition=/^(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})(?:\.(0|[1-9]\d{0,2}))?$/;
const packageVersion=version=>version.replace(/^(\d+\.\d+\.\d+)\.(\d+)$/,'$1+$2');

export function nextEdition(version,kind='fix'){
 if(!edition.test(version))throw Error('Invalid current edition: '+version);
 const [major,minor,patch,revision=0]=version.split('.').map(Number);
 if(kind==='fix'&&revision<999)return [major,minor,patch,revision+1].join('.');
 if(kind!=='fix'&&kind!=='feature')throw Error('Expected fix or feature');
 if(patch===999)throw Error('This edition series is full. A new series requires an explicit release decision.');
 return [major,minor,patch+1].join('.');
}

function sourceFiles(root,dir){
 return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(entry=>{
  const file=dir+'/'+entry.name;
  return entry.isDirectory()?sourceFiles(root,file):entry.isFile()?[file]:[];
 });
}

function contentFingerprint(root,manifest,pkg){
 const plan=runtimeAssetPlan(root);
 const media=[...plan.copies,plan.factionManifest,plan.portraitManifest,...plan.models.map(m=>m.packedFile),...plan.enemies];
 const files=new Set([...media.map(f=>'public/'+f),...['game','ui','data'].flatMap(dir=>sourceFiles(root,dir)),
  ...sourceFiles(root,'backend').filter(file=>/\.(?:[cm]?js|ts|sql)$/.test(file)),
  'index.html','package.json','pnpm-lock.yaml','vite.config.js','tools/package-runtime-assets.mjs','tools/build-offline-game.mjs',
  'wrangler.production.json','wrangler.staging.json']);
 const digest=createHash('sha256');
 for(const name of [...files].sort()){
  let bytes;
  if(name==='package.json'){
   const {version,...rest}=pkg;
   bytes=JSON.stringify(rest);
  }else if(name==='public/release.json'){
   const {version,date,sourceFingerprint,...rest}=manifest;
   bytes=JSON.stringify(rest);
  }else{
   bytes=fs.readFileSync(path.join(root,name));
   if(/\.(?:[cm]?js|ts|css|html|json|svg|sql|ya?ml|txt|md)$/i.test(name))bytes=bytes.toString('utf8').replace(/\r\n/g,'\n');
  }
  digest.update(name+'\0').update(createHash('sha256').update(bytes).digest());
 }
 return digest.digest('hex');
}

function writeJson(file,value){
 const tmp=file+'.'+randomUUID()+'.tmp';
 try{fs.writeFileSync(tmp,JSON.stringify(value,null,2)+'\n');fs.renameSync(tmp,file);}
 finally{fs.rmSync(tmp,{force:true});}
}

export function prepareGameVersion({root=process.cwd(),kind='fix',check=false,fingerprint=contentFingerprint}={}){
 const releaseFile=path.join(root,'public/release.json'),packageFile=path.join(root,'package.json');
 const manifest=JSON.parse(fs.readFileSync(releaseFile,'utf8')),pkg=JSON.parse(fs.readFileSync(packageFile,'utf8'));
 const hash=fingerprint(root,manifest,pkg);
 const changed=hash!==manifest.sourceFingerprint;
 const version=changed?nextEdition(manifest.version,kind):manifest.version;
 if(check){
  if(changed||pkg.version!==packageVersion(version))throw Error('Game release metadata is stale. Run pnpm release:prepare and retain the updated package.json and public/release.json.');
  return version;
 }
 // Publish the canonical record first. A retry can finish an interrupted package update.
 if(changed)writeJson(releaseFile,{...manifest,version,date:new Date().toISOString().slice(0,10),sourceFingerprint:hash});
 if(pkg.version!==packageVersion(version))writeJson(packageFile,{...pkg,version:packageVersion(version)});
 return version;
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const args=process.argv.slice(2);
 if(args.some(arg=>!['--check','--feature'].includes(arg)))throw Error('Usage: prepare-game-version.mjs [--feature | --check]');
 console.log('Game edition '+prepareGameVersion({kind:args.includes('--feature')?'feature':'fix',check:args.includes('--check')}));
}
