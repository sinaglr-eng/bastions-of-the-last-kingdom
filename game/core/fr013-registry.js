import approved from '../../data/fr013-approved.json' with {type:'json'};

// Keep the FR-008 registry available for journals created before this change.
export function applyFr013Registry(baseline){
  const registry=structuredClone(baseline);
  registry.fr013=true;
  for(const faction of registry.factions)for(const unit of faction.units){
    const key=faction.id+'/'+unit.id;
    if(approved.recipes[key])unit.recipe=structuredClone(approved.recipes[key]);
    unit.profiles.forEach((profile,index)=>{
      const patch=approved.profiles[key+'/'+(index+1)];
      if(!patch)return;
      const {abilities,coneDps,...values}=patch;
      Object.assign(profile,values);
      if(abilities)profile.abilities=abilities.map(i=>structuredClone(approved.abilities[i]));
      if(coneDps){
        profile.groundOnly=false;
        Object.assign(profile.continuousAttack,{dps:coneDps,targeting:'ground-and-air'});
      }
      if(profile.cycleMetrics){
        const w=profile.weaponCycle;
        const dps=coneDps??(w?profile.damage*w.magazine/((w.spinUpSeconds||0)+w.magazine*w.fixedInterval+w.reload):profile.damage/profile.interval);
        if(Number.isFinite(dps))profile.cycleMetrics.primaryDps=Math.round(dps*100)/100;
      }
      if(faction.id==='crown')profile.fr013Human={id:unit.id,rank:index+1,values};
    });
  }
  return registry;
}

export function fr013HumanStats(stats,profile){
  if(!profile.fr013Human)return stats;
  const {id,rank,values}=profile.fr013Human;
  const s={...stats,...values,abilities:structuredClone(profile.abilities),description:profile.abilities.map(a=>a.text).join(' ')};
  if(id==='soldier'&&rank===6)Object.assign(s,{cleave:.35,cleaveRadius:1.5,cleaveType:'physical'});
  if(id==='archbishop')s.aura={...s.aura,haste:1.75};
  if(id==='dawnspire'||id==='mechanicalgolem')s.fr005CanonicalControl=true;
  if(id==='fireballista')Object.assign(s,{splash:2.5,splashFraction:.6});
  if(id==='archangel')s.bouncingFrostDamage=950;
  return s;
}
