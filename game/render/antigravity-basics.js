import champions from '../../data/antigravity-human-champions.json' with {type:'json'};

export function defenderReplacement(faction,family,rank){
  const model=rank===1&&champions.models[faction+'__'+family];
  if(model)return {model,revision:champions.revision,file:'assets/factions/'+champions.revision+'/'+faction+'/'+family+'.glb'};
}

// Keep visual release markers separate from the simulation's versioned faction data.
export function currentDefenderModel(entry){
  const {factionId,family,tier}=entry,replacement=defenderReplacement(factionId,family,tier);
  if(!replacement)return entry;
  const {model:art,file}=replacement;
  const attack={...entry.attack,releasePhase:art.release,eventSemantics:{...entry.attack.eventSemantics,releasePhase:art.release}};
  return {...entry,file,packedFile:file+'.gz',sha256:art.sha256,modelSocket:art.socket,
    modelScale:0.8163993756125414,attack,modelFacing:art.facing??'+Z',
    magicGlowMaterials:art.magicGlowMaterials,fireFlickerMaterials:art.fireFlickerMaterials};
}
