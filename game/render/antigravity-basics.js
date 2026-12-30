import reviewed from '../../data/reviewed-champions.json' with {type:'json'};
import roster from '../../data/antigravity-basic-models.json' with {type:'json'};
import champions from '../../data/antigravity-human-champions.json' with {type:'json'};

export function basicModelArt(faction,family,rank){
  return roster.models[faction+'__'+family+'-'+rank];
}

export function basicModelFile(faction,family,rank){
  return 'assets/factions/'+roster.revision+'/'+faction+'/'+family+'-'+rank+'.glb';
}

export function defenderReplacement(faction,family,rank){
  const basic=basicModelArt(faction,family,rank);
  if(basic)return {model:basic,revision:roster.revision,file:basicModelFile(faction,family,rank)};
  const catalog=faction==='crown'?champions:reviewed;
  const model=rank===1&&catalog.models[faction+'__'+family];
  if(model)return {model,revision:catalog.revision,file:'assets/factions/'+catalog.revision+'/'+faction+'/'+family+'.glb'};
}

// Keep visual release markers separate from the simulation's versioned faction data.
export function currentDefenderModel(entry){
  const {factionId,family,tier}=entry,replacement=defenderReplacement(factionId,family,tier);
  if(!replacement)return entry;
  const {model:art,file}=replacement;
  const attack={...entry.attack,releasePhase:art.release,eventSemantics:{...entry.attack.eventSemantics,releasePhase:art.release}};
  return {...entry,file,packedFile:file+'.gz',sha256:art.sha256,modelSocket:art.socket,
    modelScale:art.scale??roster.scale[factionId],attack,modelFacing:art.facing??'+Z',
    magicGlowMaterials:art.magicGlowMaterials,fireFlickerMaterials:art.fireFlickerMaterials};
}
