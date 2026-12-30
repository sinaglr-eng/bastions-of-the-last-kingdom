import fs from 'node:fs';
import path from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {BATTLEFIELD_ASSET,STRONGHOLD_ASSETS,GAME_VERSION} from '../game/release.js';
import {GENERAL_SKILLS} from '../game/core/general.js';
import {ARTIFACT_CATALOG} from '../game/core/artifacts.js';
import reviewed from '../data/reviewed-champions.json' with {type:'json'};
import {defenderReplacement} from '../game/render/antigravity-basics.js';
import champions from '../data/antigravity-human-champions.json' with {type:'json'};
import basicRoster from '../data/antigravity-basic-models.json' with {type:'json'};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
export function runtimeAssetPlan(root){
 const source=path.resolve(root,'public');
 const generated=JSON.parse(fs.readFileSync(path.join(source,'assets/ui/commander-generated/manifest.json'),'utf8'));
 const hud=JSON.parse(fs.readFileSync(path.join(source,'assets/ui/hud-generated/manifest.json'),'utf8'));
 const commander=new Set([...ARTIFACT_CATALOG.artifacts.map(a=>a.art),...ARTIFACT_CATALOG.chests.flatMap(c=>[c.art,c.openArt]),'assets/ui/commander-v080/silhouette-commander.webp','assets/ui/commander-feedback/champions.webp','assets/ui/commander-feedback/basic-defenders.webp',...generated.icons.map(i=>i.file)]);
 for(const item of hud.icons)commander.add(item.file);
 const retiredCommander=new Set([...Object.keys(GENERAL_SKILLS).map(id=>`assets/ui/geometric/skill-${id}.svg`),...['equipment','skills','chests','sets','relic-dust','commander','sound',...hud.icons.map(i=>i.id)].map(id=>`assets/ui/geometric/${id}.svg`)]);
 const retiredSkill=file=>Object.keys(GENERAL_SKILLS).some(id=>file===`assets/ui/war-table/${id}.webp`)||file.startsWith('assets/ui/account-progression/')&&(file.endsWith('.png')||file.endsWith('alliance-logo-original.webp'));
 const retiredNavigation=/^assets\/ui\/war-table\/homeland\/(?:(?:human|dwarves|elves|skills|equipment|chests|sets)-(?:oak|ember)|rank-surround|rank(?:[1-9]|1[0-5]))\.webp$/;
 const scenery=[BATTLEFIELD_ASSET,...Object.values(STRONGHOLD_ASSETS)];
 for(const file of scenery)if(!fs.existsSync(path.join(source,file)))throw Error('Missing battlefield scenery: '+file);
 // Keep the old originals available to the local art catalogue. The live menu now
 // resolves these appearances through the achieved rank and the achievement album.
 const retiredChronicle=/^assets\/ui\/war-table\/chronicle\/(?:deed-[\w-]+|(?:body|portrait|cameo)-(?:officer|ironwarden|grovewarden)|commander-(?:ironwarden|grovewarden)|officer|scene-(?:7|10|12)|hall-statue|front-(?:human|dwarves|elves))\.webp$/;
 const retiredAlbum=file=>/^assets\/ui\/war-table\/chronicle\/album\/.+-banner\.webp$/.test(file)||file.startsWith('assets/ui/war-table/achievements/')&&!/\/(?:discovery|sealed)-(?:crown|forge|grove)\.webp$/.test(file);
 // The current authentication layout uses the Chronicle gate and hourglass.
 const retiredIllustrations=new Set(['assets/ui/war-table/auth/alliance-watch.png','assets/ui/war-table/chronicle/folio/dice.webp']);
 const portraitManifest='assets/ui/faction-reference-portraits-v061/manifest.json';
 const sourcePortrait=/^assets\/ui\/faction-reference-portraits-v061\/(?:crown|forge|grove)\/[\w-]+\.png$/;
 const keep=file=>file!==portraitManifest&&!sourcePortrait.test(file)&&!retiredIllustrations.has(file)&&!retiredChronicle.test(file)&&!retiredAlbum(file)&&!retiredNavigation.test(file)&&!retiredSkill(file)&&(commander.has(file)||file.startsWith('assets/factions/v060/')&&!file.endsWith('.png')||['favicon.svg','release.json','privacy.html','terms.html',...scenery].includes(file)||['assets/ui/battle-field-guide/','assets/ui/geometric/','assets/audio/','assets/ui/results/','assets/ui/war-table/','assets/ui/ornate/','assets/ui/ipad-polish/','assets/ui/account-progression/','assets/ui/reference-enemy-fronts/','assets/ui/faction-scenes-v062/','assets/ui/faction-reference-portraits-v061/'].some(prefix=>file.startsWith(prefix))||/^assets\/geometric\/portraits\/host_[^/]+\.png$/.test(file)||file==='assets/geometric/reviewed-enemies.json');
 for(const file of commander)if(!fs.existsSync(path.join(source,file)))throw Error('Missing current Commander art: '+file);
 const factionManifest='assets/factions/v060/manifest.json';
 const factions=JSON.parse(fs.readFileSync(path.join(source,factionManifest)));
 const models=[];
 const replaced=new Set([factionManifest]);
 for(const row of factions.assets){
  const replacement=defenderReplacement(row.factionId,row.unitId,row.rank);
  if(!replacement)continue;
  replaced.add(row.packedFile);
  models.push({row,...replacement,packedFile:replacement.file+'.gz'});
 }
 const enemyManifest=JSON.parse(fs.readFileSync(path.join(source,'assets/geometric/reviewed-enemies.json')));
 const enemies=enemyManifest.entries.map(entry=>entry.packedFile);
 // Keep original recordings for provenance, outside game and offline downloads.
 const retiredCombatAudio=/^assets\/audio\/combat-effects-current\/(?:contact-atlas-\d+\.wav|attack_[a-z_]+\.mp3)$/;
 const copies=walk(source).map(file=>path.relative(source,file).split(path.sep).join('/')).filter(file=>!retiredCombatAudio.test(file)&&!replaced.has(file)&&!retiredCommander.has(file)&&keep(file));
 return {source,scenery,factionManifest,factions,models,copies,portraitManifest,enemies,enemyManifest};
}
export function packageRuntimeAssets({root=process.cwd(),outDir='dist'}={}){
 const {source,scenery,factionManifest,factions,models,copies,portraitManifest,enemyManifest}=runtimeAssetPlan(root);
 const output=path.resolve(root,outDir),rows=[];
 if(output===source||!output.startsWith(path.resolve(root)+path.sep))throw Error('Invalid runtime output');
 const emit=(file,bytes,originalSha256)=>{const dest=path.join(output,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);rows.push({file,bytes:bytes.length,sha256:sha(bytes),...(originalSha256?{decodedSha256:originalSha256}:{})});};
 for(const {row,model,file,packedFile,revision} of models){
  const packed=fs.readFileSync(path.join(source,packedFile));
  if(sha(packed)!==model.packedSha256||sha(gunzipSync(packed))!==model.sha256)throw Error('Incorrect defender: '+packedFile);
  emit(packedFile,packed,model.sha256);
  Object.assign(row,{file,packedFile,source:model.source,modelRevision:revision,
   sha256:model.sha256,bytes:model.bytes,packedSha256:model.packedSha256,packedBytes:packed.length});
 }
 factions.basicModelRevision=basicRoster.revision;
 factions.reviewedChampionModelRevision=reviewed.revision;
 factions.humanChampionModelRevision=champions.revision;
 emit(factionManifest,Buffer.from(JSON.stringify(factions,null,2)+'\n'));
 for(const file of copies)emit(file,fs.readFileSync(path.join(source,file)));
 // Existing browser sessions can still resolve portrait URLs from the preceding release.
 const packedPortraits=rows.filter(row=>row.file.startsWith('assets/ui/faction-reference-portraits-v061/')&&row.file.endsWith('.webp'));
 if(packedPortraits.length){
  const delivery=JSON.parse(fs.readFileSync(path.join(source,portraitManifest),'utf8'));
  const runtimeByPath=new Map(packedPortraits.map(row=>[row.file,row]));
  for(const profile of delivery.profiles){
   const packed=runtimeByPath.get(profile.file.replace(/\.png$/,'.webp'));
   if(!packed)throw Error('Missing lossless portrait: '+profile.file);
   Object.assign(profile,{sourceFile:profile.file,sourceSha256:profile.sha256,file:packed.file,sha256:packed.sha256});
  }
  emit(portraitManifest,Buffer.from(JSON.stringify(delivery,null,2)+'\n'));
  const redirects=packedPortraits.map(row=>'/'+row.file.replace(/\.webp$/,'.png')+' /'+row.file+' 301');
  fs.writeFileSync(path.join(output,'_redirects'),redirects.join('\n')+'\n');
 }
 for(const file of scenery){
  const sourceBytes=fs.readFileSync(path.join(source,file));
  emit(file+'.gz',gzipSync(sourceBytes,{level:6,mtime:0}),sha(sourceBytes));
 }
 for(const {packedFile,sha256} of enemyManifest.entries){
  if(!/^assets\/geometric\/approved-enemies-v7\/host_\d{2}(?:-[a-z]+)?\.glb\.gz$/.test(packedFile))throw Error('Unexpected active enemy path');
  const bytes=fs.readFileSync(path.join(source,packedFile));
  if(sha(gunzipSync(bytes))!==sha256)throw Error('Enemy transport differs: '+packedFile);
  emit(packedFile,bytes,sha256);
 }
 // Required approved modeling sources stay local. The former atelier
 // public entry returns to the current game, which owns the V3 roster.
 const gameBase=process.env.VITE_BASE_PATH||'/';emit('archer.html',Buffer.from(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Forged Alliances TD</title><meta http-equiv="refresh" content="0;url=${gameBase}"><a href="${gameBase}">Open Forged Alliances TD ${GAME_VERSION}</a></html>`));
 const total=rows.reduce((n,r)=>n+r.bytes,0);if(total>980000000)throw Error(`Runtime exceeds publication budget: ${total}`);
 const receipt={status:'passed',version:GAME_VERSION,files:rows.length,bytes:total,allEnemyDecodedHashesMatch:true,scope:'Only current game media. Approved original models, turnarounds and recorded reviews remain local source dependencies.',assets:rows};
 fs.writeFileSync(path.join(output,'runtime-assets.json'),JSON.stringify(receipt,null,2)+'\n');console.log(`Current runtime media: ${rows.length} files, ${(total/1e6).toFixed(1)} MB; lossless model transport.`);return receipt;
}
