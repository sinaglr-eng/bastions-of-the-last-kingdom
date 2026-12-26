import {chronicleArt,currentPortrait} from './chronicle-art.js';
import {ARTIFACT_CATALOG as C,ARTIFACTS,ARTIFACT_SETS,ARTIFACT_SLOTS,RARITIES,CHESTS,ARTIFACT_GEMS,artifactBonuses,equipArtifactSet,artifactModifierText,bossChestHasGem,chestTier,setPieces,setThresholds} from '../game/core/artifacts.js';
import {siteUrl} from '../game/site-url.js';
import {commanderArt,commanderUtilityArt,commanderImageUrl} from './commander-art.js';
import {artifactBreakdownMarkup,artifactEffectListMarkup,artifactConditionsMarkup,shortArmyEffects} from './artifact-summary.js';

export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const slotLabel=s=>({head:'Head',neck:'Neck',chest:'Chest',weapon:'Weapon',offhand:'Offhand',gloves:'Gloves',cloak:'Cloak',feet:'Feet',ring:'Ring',ring1:'Left ring',ring2:'Right ring'})[s]||s;
export const picture=(src,alt='',cls='')=>`<img class="${cls}" src="${commanderImageUrl(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" width="256" height="256">`;
const count=(a,tier,status)=>a.counts.filter(r=>r.tier===tier&&r.status===status).reduce((n,r)=>n+r.count,0);
function dust(account){
 const resources=[...Object.entries(ARTIFACT_GEMS).map(([key,name])=>({key,name,value:account.gems?.[key]})),{key:'dust',name:'Relic Dust',value:account.dust}];
 return `<div class="vault-balances" role="group" aria-label="Crafting materials">${resources.map(({key,name,value})=>{
  const number=Number(value||0).toLocaleString('en-US'),label=esc(`${number} ${name}`);
  const content=picture(commanderUtilityArt(key))+`<b aria-hidden="true">${number}</b>`;
  return key==='dust'
   ?`<button type="button" class="vault-balance" data-vault-action="forge" title="Open Relic Forge · ${label}" aria-label="Open Relic Forge, ${label}">${content}</button>`
   :`<span class="vault-balance" role="img" title="${label}" aria-label="${label}">${content}</span>`;
 }).join('')}</div>`;
}
export function filteredArtifacts(v){
 const a=v.account,owned=new Set(a.owned),query=(v.search||'').trim().toLowerCase();
 return C.artifacts.filter(i=>(v.ownership==='all'||v.ownership==='missing'?!owned.has(i.id)||v.ownership==='all':owned.has(i.id))&&(v.slot==='all'||i.slot===v.slot)&&(v.rarity==='all'||i.rarity===v.rarity)&&(v.set==='all'||i.setId===v.set||v.set==='none'&&!i.setId)&&(!query||`${i.name} ${RARITIES[i.rarity].name} ${slotLabel(i.slot)} ${ARTIFACT_SETS[i.setId]?.name||'Standalone'}`.toLowerCase().includes(query))).sort((x,y)=>v.sort==='name'?x.name.localeCompare(y.name):C.rarities.findIndex(r=>r.id===y.rarity)-C.rarities.findIndex(r=>r.id===x.rarity)||x.name.localeCompare(y.name));
}
const armyStats=[
 ['damage','Attack damage','damage','percent'],['speed','Attack speed','speed','percent'],
 ['rangeTiles','Attack range','range','tiles'],['gold','Starting gold','gold'],
 ['cp','Starting CP','skill-field-logistics'],['keepHealth','Keep health','skill-fortified-keep']
];

function armyTotals(effects){
 const notes=shortArmyEffects(effects);
 const stats=armyStats.filter(([key])=>effects[key]).map(([key,label,icon,unit])=>{
  const amount=effects[key],value=(amount>0?'+':'−')+Math.abs(amount*(unit==='percent'?100:1)).toLocaleString('en-US',{maximumFractionDigits:2})+(unit==='percent'?'%':'');
  const src=icon==='gold'?siteUrl('assets/ui/ornate/gold.webp'):commanderUtilityArt(icon);
  return `<span class="army-stat"><b class="${amount>0?'gain':'loss'}"><img src="${src}" alt="">${value}</b><small>${label}${unit==='tiles'?' (tiles)':''}</small></span>`;
 });
 if(!stats.length&&!notes.length)return '<p>Equip artifacts to gain army bonuses.</p>';
 return (stats.length?`<div class="army-stat-row" role="group" aria-label="Army stats">${stats.join('')}</div>`:'')+
  (notes.length?`<ul class="army-effect-list" aria-label="Additional army bonuses">${notes.map(line=>'<li>'+esc(line)+'</li>').join('')}</ul>`:'');
}
export function equipmentLayout(v){
 const portrait=currentPortrait(v.player?.user?.id,v.player?.profile);
 const a=v.account,gear=a.equipment,bonuses=artifactBonuses(gear),selected=ARTIFACTS[v.selected],rows=filteredArtifacts(v),pageSize=globalThis.matchMedia?.('(max-width: 560px)').matches?4:8,pages=Math.max(1,Math.ceil(rows.length/pageSize));v.page=Math.min(v.page||0,pages-1);const start=v.page*pageSize;
 return `<div class="vault-section-caption">${dust(a)}</div><div class="vault-equipment-layout"><section class="vault-character-panel vault-panel" aria-label="Commander Equipment"><div class="commander-paperdoll"><img class="commander-environment" src="${portrait.environment}" alt="" decoding="async"><img class="commander-body" data-commander-art="body" data-commander="${portrait.id}" src="${chronicleArt(portrait.body)}" alt="${esc(portrait.name)}"><div class="paperdoll-slots">${ARTIFACT_SLOTS.map(slot=>{const item=ARTIFACTS[gear[slot]],preview=selected&&!Object.values(gear).includes(selected.id)&&selected.slot===(slot.startsWith('ring')?'ring':slot)&&(selected.slot!=='ring'||slot===(v.targetSlot?.startsWith('ring')?v.targetSlot:'ring1'));return `<button class="vault-slot slot-${slot} ${item?'rarity-'+item.rarity:'is-empty'} ${preview?'is-compatible':''}" data-vault-slot="${slot}" aria-pressed="${v.targetSlot===slot}" aria-label="${slotLabel(slot)}: ${esc(item?.name||'Empty')}">${picture(item?.art||chronicleArt('socket-'+slot.replace(/[12]$/,'')),item?.name||'',item?'':'empty-slot-art')}${item?`<span>${slotLabel(slot)}</span>`:''}${preview?'<small>Preview</small>':''}</button>`;}).join('')}</div></div><section class="vault-army-strip vault-panel" aria-labelledby="equipped-army-bonuses"><header><h2 id="equipped-army-bonuses">Equipped army bonuses</h2></header><div class="vault-army-totals">${armyTotals(bonuses.effects)}</div>${artifactBreakdownMarkup(bonuses)}</section></section><div class="vault-inventory-column"><section class="vault-backpack vault-panel" aria-label="Artifact inventory"><header><div><h2>Inventory</h2><small>${a.owned.length} / ${C.artifacts.length} collected</small></div></header><div class="inventory-tools" role="group" aria-label="Artifact collection">${['owned','all'].map(key=>`<button type="button" data-vault-ownership="${key}" aria-pressed="${v.ownership===key}">${key==='owned'?'Owned':'All'}</button>`).join('')}${v.slot!=='all'?`<button data-vault-action="clear-slot" aria-label="Clear ${slotLabel(v.slot)} filter">${slotLabel(v.slot)} ×</button>`:''}</div><div class="vault-item-grid">${rows.slice(start,start+pageSize).map(item=>v.card(item,a.owned.includes(item.id))).join('')||`<div class="vault-empty">${picture(commanderUtilityArt('equipment'))}<h3>${a.owned.length?'No matching artifacts':'Your armory starts here'}</h3><p>${a.owned.length?'Try another filter or browse the full collection.':'Defeat the boss in wave 10 to earn your first chest.'}</p><button data-vault-action="show-all">Browse all ${C.artifacts.length} artifacts</button></div>`}</div><nav class="vault-pagination" aria-label="Backpack pages"><button data-vault-page="${v.page-1}" ${v.page?'':'disabled'} aria-label="Previous inventory page">‹</button><span>${rows.length?start+1:0}–${Math.min(start+pageSize,rows.length)} / ${rows.length}</span><button data-vault-page="${v.page+1}" ${v.page+1<pages?'':'disabled'} aria-label="Next inventory page">›</button></nav></section><aside class="vault-inspector">${selected?v.detail(selected):`<div class="vault-panel vault-selection-hint"><div class="rc-rule" aria-hidden="true"></div>${picture(commanderUtilityArt('equipment'))}<h2>Inspect an artifact</h2><p>Select an item or equipment slot to compare effects and plan your next defense.</p></div>`}</aside></div></div>`;
}
export function chestLayout(v,pending=[]){
 const a=v.account;
 v.chestTier ||= C.chests.find(c=>count(a,c.tier,'ready'))?.tier || 1;
 const chest=CHESTS[v.chestTier],ready=count(a,chest.tier,'ready'),locked=count(a,chest.tier,'locked');
 const remaining=Math.max(1,chest.pityEvery-(a.pity[chest.tier]||0));
 const nextChest=a.chests?.find(c=>c.tier===chest.tier&&c.status==='ready');
 const gemOdds=nextChest
  ?(bossChestHasGem(nextChest.bossId,nextChest.wave)?'Next chest: guaranteed gem · 50% Aquamarine, 50% Emerald.':'Next chest: 0% gem chance.')
  :'Campaign final boss and Endless boss chests also contain one gem: 50% Aquamarine, 50% Emerald. Other sources have no gem drop.';
 const choices=C.chests.map(c=>{
  const selected=c.tier===chest.tier,available=count(a,c.tier,'ready');
  const verifying=pending.filter(row=>chestTier(row.bossId,row.wave)===c.tier).length;
  return `<button type="button" data-vault-chest="${c.tier}" aria-current="${selected}" aria-label="${esc(c.name)}, ${available} ready to open${verifying?', '+verifying+' awaiting verification':''}"><img src="${chronicleArt('controls/chest-'+c.tier+'-'+(selected?'selected':'idle'))}" alt="${esc(c.name)}"><span class="vault-tier-count" data-empty="${!available}" aria-hidden="true">${available}</span></button>`;
 }).join('');
 return `<div class="vault-section-caption">${dust(a)}</div>
 ${!v.player.online?'<p class="vault-offline" role="status">Connect to verify boss victories and open chests.</p>':''}
 ${pending.length?`<p class="vault-offline">${pending.length} rewards pending battle verification.</p>`:''}${v.reveal?v.rewards(v.reveal):''}
 <div class="vault-chests-layout"><article class="chest-folio vault-panel" aria-labelledby="chest-folio-title">
 <header class="chest-folio-hero"><img class="chest-hero" src="${chronicleArt('chest-'+chest.tier)}" alt="${esc(chest.name)}"></header>
 <section class="chest-folio-rewards"><h2 id="chest-folio-title">${esc(chest.name)}</h2>
 <div class="rc-hairline" aria-hidden="true"></div>
 <div class="rc-chest-stats"><p><img src="${siteUrl('assets/ui/war-table/chronicle/folio/chest-count.svg')}" alt=""><strong>${ready} ready</strong></p>
 <p><img src="${siteUrl('assets/ui/war-table/chronicle/folio/chance.svg')}" alt=""><strong>${chest.artifactChance}% chance for one artifact</strong></p></div>
 ${chest.tier>=4?`<p class="chest-gem-odds">${gemOdds}</p>`:''}
 ${locked?`<small>${locked} available after battle</small>`:''}
 <dl class="chest-rarity-key">${Object.entries(chest.weights).map(([r,n])=>`<div class="rarity-${r}"><dt>${RARITIES[r].name}</dt><dd>${n}%</dd></div>`).join('')}</dl>
 <button class="war-primary rc-open-chest" data-vault-action="open" data-tier="${chest.tier}" data-count="1" ${ready&&v.player.online&&!v.busy?'':'disabled'}><img src="${chronicleArt('folio/glyph-treasure')}" alt=""> Open chest</button>
 <p class="rc-chest-guarantee">${RARITIES[chest.pityRarity].name} guarantee within ${remaining} ${chest.tier===5?(remaining===1?'artifact drop':'artifact drops'):(remaining===1?'opening':'openings')}</p></section></article>
 <div class="rc-rule" aria-hidden="true"></div><nav class="vault-chest-selector" aria-label="Chest tiers">${choices}</nav></div>`;
}
export function setsLayout(v){
 const a=v.account,summary=artifactBonuses(a.equipment),set=ARTIFACT_SETS[v.selectedSet]||C.sets[0];
 const pieces=setPieces(set.id),equipped=summary.sets[set.id]||0,thresholds=setThresholds(set.id),next=thresholds.find(n=>n>equipped);
 const complete=artifactBonuses(equipArtifactSet({},set.id));
 const pieceList=()=>pieces.map(i=>{
  const wearing=Object.values(a.equipment).includes(i.id),has=a.owned.includes(i.id),state=wearing?'Equipped':has?'Owned':'Missing';
  return `<button data-vault-item="${i.id}" class="${has?'is-owned':'is-undiscovered'}" aria-label="${esc(i.name)} · ${state}">${picture(i.art)}<strong>${esc(i.name)}</strong><span>${state}</span></button>`;
 }).join('');
 const ownedIds=new Set(a.owned);
 const groups=[...C.rarities].reverse().map(r=>{
  const sets=C.sets.filter(s=>s.rarity===r.id);
  if(!sets.length)return '';
  return `<h3 class="rc-set-rarity rarity-${r.id}"><span aria-hidden="true">✦</span>${esc(r.name)}</h3>${sets.map(s=>{
   const selected=s.id===set.id,expanded=selected&&!v.setCollapsed;
   const collected=setPieces(s.id).filter(item=>ownedIds.has(item.id)).length;
   return `<button data-vault-inspect-set="${s.id}" aria-expanded="${expanded}" aria-pressed="${selected}">${picture(chronicleArt('seal-'+s.id))}<strong>${esc(s.name)}</strong><small title="Pieces owned">${collected}/${s.pieceCount}<span class="sr-only"> pieces owned</span></small><i aria-hidden="true">${expanded?'−':'+'}</i></button>${expanded?`<div class="vault-set-pieces">${pieceList()}</div>`:''}`;
  }).join('')}`;
 }).join('');
 return `<div class="vault-section-caption"><h2>Equipment sets</h2>${dust(a)}</div><div class="vault-sets-layout"><aside class="vault-set-selector vault-panel"><h2>Set collection</h2>${groups}</aside>
 <article class="vault-set-detail vault-panel rarity-${set.rarity}" id="vault-set-${set.id}"><header><img class="rc-set-crest" src="${chronicleArt('seal-'+set.id)}" alt=""><div><small>${RARITIES[set.rarity].name} set</small><h2>${esc(set.name)}</h2><div class="rc-rule" aria-hidden="true"></div><strong class="rc-equipped-count">${equipped} / ${pieces.length} equipped</strong></div></header>
 <table class="rc-bonus-table" aria-label="Cumulative set bonuses"><thead><tr><th scope="col">Equipped pieces</th><th scope="col">Bonus unlocked</th></tr></thead><tbody>${thresholds.map(n=>`<tr class="${equipped>=n?'is-active':next===n?'is-next':''}"><th scope="row"><span aria-hidden="true">${equipped>=n?'✓':next===n?'✦':''}</span> ${n} pieces</th><td>${artifactModifierText(set.bonuses[n]).map(esc).join(' · ')}${equipped>=n?'<small>Active</small>':next===n?'<small>Next bonus</small>':''}</td></tr>`).join('')}</tbody></table>
 <section class="rc-set-totals" aria-label="Army bonuses"><div><h3>Currently equipped army bonuses</h3>${artifactEffectListMarkup(summary)}${artifactConditionsMarkup(summary)}</div><div><h3>Complete set army bonuses</h3>${artifactEffectListMarkup(complete)}${artifactConditionsMarkup(complete)}</div></section>
 ${ARTIFACTS[v.selected]?.setId===set.id?`<section class="vault-set-inspector" tabindex="-1" aria-label="Selected set artifact">${v.detail(ARTIFACTS[v.selected])}</section>`:''}</article></div>`;
}
