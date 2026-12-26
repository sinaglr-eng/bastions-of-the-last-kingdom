import {chroniclePlaque} from './chronicle-art.js';
import {equipmentLayout,chestLayout,setsLayout} from './commander-vault-layout.js';
import {ArtifactForge,artifactCraftState,artifactGemMarkup} from './artifact-forge.js';
import {commanderUtilityArt,commanderImageUrl} from './commander-art.js';
import {ARTIFACT_CATALOG as C,ARTIFACTS,ARTIFACT_SETS,ARTIFACT_SLOTS,RARITIES,CHESTS,ARTIFACT_GEMS,artifactBonuses,artifactModifierText,validateArtifactEquipment,chestTier,equipArtifactSet,setPieces,setThresholds,completeArtifactSet} from '../game/core/artifacts.js';
import {siteUrl} from '../game/site-url.js';
import {artifactBreakdownMarkup,artifactConditionsMarkup,artifactEffectListMarkup} from './artifact-summary.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Number(n||0).toLocaleString('en-US');
export const artifactArt=id=>siteUrl(ARTIFACTS[id]?.art||'assets/ui/commander-v080/silhouette-commander.webp');
const image=(src,alt='',cls='')=>`<img class="${cls}" src="${commanderImageUrl(src)}" alt="${esc(alt)}" loading="lazy" width="256" height="256">`;
const slotLabel=s=>({head:'Head',neck:'Neck',chest:'Chest',weapon:'Weapon',offhand:'Offhand',gloves:'Gloves',cloak:'Cloak',feet:'Feet',ring:'Ring',ring1:'Left ring',ring2:'Right ring'})[s]||s;
const rarityLabel=id=>RARITIES[id]?.name||id;
const empty=()=>({owned:[],equipment:{},presets:[],pity:{},dust:0,highestTier:0,chests:[],counts:[]});
export const readyChestCount=player=>(player.profile?.artifacts?.counts||[]).filter(c=>c.status==='ready').reduce((n,c)=>n+c.count,0);
export function pendingArtifactChests(player){
 const g=player.game,battle=player.lastBattle;
 const runId=g?.runId??battle?.runId;
 if(!runId||g&&(g.developerMode||!g.accountId||player.user&&g.accountId!==player.user.id))return[];
 if(player.battleReceipt?.(runId)?.status==='confirmed')return[];
 const loot=g?Object.values(g.artifactState?.loot||{}):battle.bossLoot||[];
 const confirmed=player.profile?.artifacts?.confirmedBosses,known=new Set(confirmed?.runId===runId?confirmed.ids:[]);
 return loot.filter(row=>!known.has(row.spawnId));
}
function confirmArtifact(title,html,action='Confirm'){
 return new Promise(resolve=>{const d=document.createElement('dialog');d.className='artifact-confirm';if(action==='Dismantle artifact')d.classList.add('rc-dismantle');d.innerHTML=`<form method="dialog"><header><h2>${esc(title)}</h2></header><div>${html}</div><footer><button value="cancel" autofocus>Cancel</button><button value="confirm" class="war-primary">${esc(action)}</button></footer></form>`;document.body.append(d);d.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();d.close('cancel');}});d.addEventListener('close',()=>{const ok=d.returnValue==='confirm';d.remove();resolve(ok);},{once:true});d.showModal();});
}
function comparison(before,after){
 const a=artifactBonuses(before),b=artifactBonuses(after),labels={damage:'Army damage',bossDamage:'Damage vs bosses',speed:'Attack speed',rangeTiles:'Attack range (tiles)',gold:'Starting gold',cp:'Starting CP',keepHealth:'Keep health',controlResistance:'Disruption resistance',shred:'Armor reduction',slow:'Enemy slow',immunityReduction:'Damage through immunity',conditionalPoison:'Damage vs poisoned',conditionalBurn:'Damage vs burning',conditionalControl:'Damage vs slowed/frozen',poisonFraction:'Poison per primary hit',burnFraction:'Burn per primary hit',freezeChance:'Freeze chance',freezeDuration:'Freeze seconds',healingReduction:'Enemy healing reduction',emberTransfer:'Ember Transfer',reinforceKeep:'First boss keep recovery',waveHeal:'Keep recovery after each successful wave'},percent=new Set(['damage','bossDamage','speed','controlResistance','slow','immunityReduction','conditionalPoison','conditionalBurn','conditionalControl','poisonFraction','burnFraction','freezeChance','healingReduction']),format=(key,value)=>key==='waveHeal'?`${num(value)} missing HP (within the existing maximum)`:Number((value*(percent.has(key)?100:1)).toFixed(2)).toLocaleString('en-US')+(percent.has(key)?'%':''),rows=[];
 for(const[key,label]of Object.entries(labels)){const old=a.effects[key]||0,next=b.effects[key]||0,diff=next-old;if(Math.abs(diff)>1e-8)rows.push(`<li class="${diff>0?'is-gain':'is-loss'}">${label}: <b>${format(key,old)} → ${format(key,next)}</b> ${diff>0?'↑':'↓'}</li>`);}
 for(const s of C.sets){const n=a.sets[s.id]||0,m=b.sets[s.id]||0;for(const t of setThresholds(s.id))if((n>=t)!==(m>=t))rows.push(`<li class="${m>=t?'is-gain':'is-loss'}">${esc(s.name)} ${t}-piece bonus ${m>=t?'activated':'lost'}</li>`);}
 return `<ul class="artifact-comparison">${rows.join('')||'<li>No change to the summary stats. Check the individual effects.</li>'}</ul>`;
}
export class CommanderVault{
 constructor({player,render,status}){Object.assign(this,{player,render,notify:status});this.status=(text,error=false)=>{this.message={text,error};this.notify(text,error);};this.tab='skills';this.selected=null;this.targetSlot=null;this.slot='all';this.rarity='all';this.set='all';this.ownership='owned';this.setRarity='all';this.sort='rarity';this.busy=false;this.reveal=null;this.page=0;this.search='';this.selectedSet='celestial';this.chestTier=null;this.forge=new ArtifactForge({player,refresh:render,confirm:(item,state)=>this.confirmCraft(item,state)});}
 get account(){return this.player.profile?.artifacts||empty();}
 tabs(content){
  const count=readyChestCount(this.player);
  const tabs=[['skills','Skills'],['equipment','Equipment'],['chests','Chests'],['sets','Sets']].map(([id,label])=>{
   const ready=id==='chests'&&count>0;
   const current=this.tab===id;
   const accessibleLabel=ready?`${label}, ${count} ready to open`:label;
   return `<button type="button" class="rc-plaque" data-vault-tab="${id}" aria-current="${current?'page':'false'}" aria-label="${accessibleLabel}"><img src="${chroniclePlaque(id,current)}" alt="${label}" width="800" height="245" draggable="false">${ready?`<b class="chest-ready-count" aria-hidden="true">${count}</b>`:''}</button>`;
  }).join('');
  return `<nav class="commander-subnav" aria-label="Commander sections">${tabs}</nav><section class="commander-vault ${this.busy?'is-busy':''}" aria-busy="${this.busy}">${content}${this.message?`<p class="vault-feedback ${this.message.error?'is-error':''}" role="status">${esc(this.message.text)}</p>`:''}</section>`;
 }
 markup(skills){return this.tabs(this.tab==='skills'?skills:this.tab==='chests'?this.chests():this.tab==='sets'?this.sets():this.equipment());}
 equipment(){return equipmentLayout(this);}
 card(item,owned){const equipped=Object.values(this.account.equipment).includes(item.id);return `<button class="vault-item rarity-${item.rarity} ${owned?'is-owned':'is-undiscovered'} ${this.selected===item.id?'is-selected':''}" data-vault-item="${item.id}" aria-label="${esc(item.name)} · ${rarityLabel(item.rarity)} · ${equipped?'Equipped':owned?'Owned':'Not collected'}">${image(item.art,item.name)}<strong>${esc(item.name)}</strong><small>${rarityLabel(item.rarity)} · ${equipped?'Equipped':owned?slotLabel(item.slot):'Not collected'}</small></button>`;}
 nextEquipment(item,slot=null){const a=this.account,e={...a.equipment};slot??=item.slot==='ring'?this.targetSlot?.startsWith('ring')?this.targetSlot:e.ring1===item.id?'ring1':e.ring2===item.id?'ring2':!e.ring1?'ring1':!e.ring2?'ring2':'ring1':item.slot;for(const[s,id]of Object.entries(e))if(id===item.id)delete e[s];e[slot]=item.id;return validateArtifactEquipment(e);}
 detail(item){const a=this.account,owned=a.owned.includes(item.id),equipped=Object.entries(a.equipment).find(([,id])=>id===item.id),next=this.nextEquipment(item),set=ARTIFACT_SETS[item.setId],rarity=RARITIES[item.rarity];
 const craft=artifactCraftState(item,a,this.player.online);
 const previewSlot=Object.keys(next).find(slot=>next[slot]===item.id),previous=ARTIFACTS[a.equipment[previewSlot]];
 const comparePair=previous?.id===item.id?'':`<div class="homeland-compare"><div>${previous?image(previous.art):''}<small>Equipped</small><span>${esc(previous?.name||'Empty slot')}</span></div><b aria-hidden="true">→</b><div>${image(item.art)}<small>Selected</small><span>${esc(item.name)}</span></div></div>`;
 return `<article class="vault-item-detail rarity-${item.rarity}" aria-label="Artifact details"><header>${image(item.art,item.name)}<div><span>${rarity.name} · ${slotLabel(item.slot)}</span><h3>${esc(item.name)}</h3><p>${esc(item.description)}</p>${set?`<button data-vault-inspect-set="${set.id}">${esc(set.name)} · ${artifactBonuses(a.equipment).sets[set.id]||0} / ${set.pieceCount} equipped</button>`:'<small>Standalone artifact</small>'}</div><button class="vault-detail-close" data-vault-action="close-detail" aria-label="Close artifact details">×</button></header>${owned?`<div><h4>Equipment comparison</h4>${comparePair}${comparison(a.equipment,next)}</div>`:''}<section class="artifact-preview-conditions"><h4>Conditions after equipping</h4>${artifactConditionsMarkup(artifactBonuses(next))||'<p>No additional status source is required for this equipment.</p>'}</section><footer>${owned?`${item.slot==='ring'?`<label>Ring slot<span class="vault-select"><select data-vault-filter="targetSlot"><option value="ring1" ${next.ring1===item.id?'selected':''}>Left ring</option><option value="ring2" ${next.ring2===item.id?'selected':''}>Right ring</option></select></span></label>`:''}<button class="war-primary" data-vault-action="equip" data-id="${item.id}" ${this.busy||!this.player.online?'disabled':''}>Equip${item.slot==='ring'?' ring':''}</button>${equipped?`<button data-vault-action="unequip" data-slot="${equipped[0]}" ${this.busy||!this.player.online?'disabled':''}>Unequip</button>`:''}`:`<button class="war-primary" data-vault-action="craft" data-id="${item.id}" ${craft.canCraft&&!this.busy?'':'disabled'}>Craft · ${esc(craft.costLabel)}</button><small>${esc(craft.reason)}</small>`}${this.tab==='equipment'&&owned?this.dismantleControls(item,!!equipped):''}</footer></article>`;
 }
 confirmCraft(item,state){
  const gem=state.gem;
  const remainder=gem?` and ${num(this.account.gems[gem]-1)} ${ARTIFACT_GEMS[gem]}`:'';
  return confirmArtifact('Forge '+item.name,`<p>${esc(item.description)}</p><p>Cost: <b>${esc(state.costLabel)}</b></p><p>Remaining: <b>${num(this.account.dust-state.cost)} Relic Dust${remainder}</b></p>`,'Forge artifact');
 }
 dismantleControls(item,equipped){
  const dust=RARITIES[item.rarity].dust;
  return `<div class="vault-dismantle">
   <button type="button" data-vault-action="salvage" data-id="${item.id}" ${equipped||this.busy||!this.player.online?'disabled':''}>Dismantle · +${num(dust)} Relic Dust</button>
   ${equipped?'<small>Unequip this artifact before dismantling it.</small>':''}
  </div>`;
 }
 chests(){return chestLayout(this,pendingArtifactChests(this.player));}
 rewards(receipt){
 const chest=CHESTS[receipt.tier],items=receipt.items||[];
 const gems=Object.keys(ARTIFACT_GEMS).filter(gem=>receipt.gemsGained?.[gem]).map(gem=>artifactGemMarkup(gem,receipt.gemsGained[gem],'+')).join('');
 const spent=receipt.gemSpent?artifactGemMarkup(receipt.gemSpent,1,'−'):'';
 const dustOnlyLabel=gems?'Chest Dust reward':'Dust-only chest reward';
 return `<section class="vault-reveal vault-reveal-compact ${items.length>2?'has-many-rewards':''}" aria-label="Artifact rewards"><header>${chest?image(chest.openArt,'Opened '+chest.name,'reveal-chest'):''}<div><span class="progression-eyebrow">${receipt.action==='craft'?'Relic Forge':'Chest rewards'}</span><h3>${receipt.action==='craft'?'Artifact forged':esc(chest?.name||'Recovered rewards')}</h3></div><button data-vault-action="close-rewards" aria-label="Close rewards">×</button></header><div class="vault-reward-summary">${receipt.dustSpent?`<span class="vault-dust-spent">−${num(receipt.dustSpent)} Dust spent</span>`:`<span class="vault-dust-reward">${image(commanderUtilityArt('dust'),'Relic Dust')}<strong>+${num(receipt.dustGained)} Relic Dust</strong><small>${items.length?'Total chest Dust':dustOnlyLabel}</small></span>`}${spent}${gems}${!items.length?'<p>No artifact this time. Rewards were added to your vault.</p>':''}</div>${items.length?`<div class="vault-reward-grid">${items.map(row=>{const item=ARTIFACTS[row.id];return `<article class="rarity-${item.rarity}">${image(item.art,item.name)}<div class="vault-reward-copy"><header><strong>${esc(item.name)}</strong><span>${rarityLabel(item.rarity)}</span><b>${row.duplicate?'Duplicate → '+row.dust+' Dust':'New artifact'}</b></header><p>${esc(item.description)}</p></div><div class="vault-reward-actions">${item.slot==='ring'?`<label>Equip to<span class="vault-select"><select data-vault-reward-slot="${item.id}" aria-label="Ring slot for ${esc(item.name)}"><option value="ring1" ${this.nextEquipment(item).ring1===item.id?'selected':''}>Left ring</option><option value="ring2" ${this.nextEquipment(item).ring2===item.id?'selected':''}>Right ring</option></select></span></label>`:''}<button class="war-primary" data-vault-action="equip" data-id="${item.id}" ${this.busy||!this.player.online||!this.account.owned.includes(item.id)||Object.values(this.account.equipment).includes(item.id)?'disabled':''}>${Object.values(this.account.equipment).includes(item.id)?'✓ Equipped':'Equip artifact'}</button><button data-vault-item="${item.id}">Inspect in inventory</button></div></article>`;}).join('')}</div>`:''}${receipt.newSets?.length?`<p class="reveal-set">Set complete: ${receipt.newSets.map(id=>esc(ARTIFACT_SETS[id].name)).join(' · ')}. Equip every piece to activate the full set.</p>`:''}<p class="vault-reward-note">New items stay in your inventory. Equipment changes apply to the next new defense.</p></section>`;
 }

 sets(){return setsLayout(this);}
 input(event){if(!event.target.dataset?.vaultSearch)return false;const input=event.target,caret=input.selectionStart;this.search=input.value;this.page=0;void Promise.resolve(this.render()).then(()=>{const next=document.querySelector(`[data-vault-search="artifacts"]`);next?.focus({preventScroll:true});try{next?.setSelectionRange(caret,caret);}catch{}});return true;}
 change(event){const key=event.target.dataset?.vaultFilter;if(!['slot','rarity','set','ownership','sort','targetSlot','setRarity'].includes(key))return false;this[key]=event.target.value;this.filtersOpen=!!event.target.closest('details[open]');this.page=0;void Promise.resolve(this.render()).then(()=>document.querySelector(`[data-vault-filter="${key}"]`)?.focus({preventScroll:true}));return true;}
 async click(event){const b=event.target.closest('button');if(!b||b.disabled)return false;const id=b.dataset.vaultItem,tab=b.dataset.vaultTab,slot=b.dataset.vaultSlot,set=b.dataset.vaultInspectSet,action=b.dataset.vaultAction;const page=b.dataset.vaultPage,ownership=b.dataset.vaultOwnership,tier=b.dataset.vaultChest;if(!id&&!tab&&!slot&&!set&&!action&&page===undefined&&!ownership&&!tier)return false;
 if(action==='forge'){this.forge.open(b);return true;}
 if(this.busy)return true;
 if(page!==undefined){this.page=Math.max(0,Number(page));await this.render();return true;}if(ownership){this.rarity=this.set='all';this.search='';this.ownership=ownership;this.page=0;await this.render();return true;}if(tier){this.chestTier=Number(tier);await this.render();return true;}if(tab){this.tab=tab;await this.render();return true;}if(id){if(this.tab!=='sets')this.tab='equipment';this.selected=id;this.ownership=this.account.owned.includes(id)?this.ownership:'all';await this.render();this.focusDetail();return true;}if(slot){this.tab='equipment';this.targetSlot=slot;this.slot=slot.startsWith('ring')?'ring':slot;this.set=this.rarity='all';this.search='';this.page=0;if(this.ownership==='missing')this.ownership='owned';this.selected=this.account.equipment[slot]||null;await this.render();return true;}if(set){this.setCollapsed=this.tab==='sets'&&b.hasAttribute?.('aria-expanded')&&set===this.selectedSet&&!this.setCollapsed;this.tab='sets';this.selected=null;this.selectedSet=set;await this.render();globalThis.document?.querySelector(`[data-vault-inspect-set="${set}"][aria-pressed="true"]`)?.focus({preventScroll:true});return true;}
 try{
  if(action==='clear-slot'){this.targetSlot=null;this.slot='all';this.page=0;await this.render();return true;}if(action==='missing-set'){this.tab='equipment';this.set=b.dataset.id;this.ownership='missing';this.slot=this.rarity='all';this.search='';this.page=0;this.selected=null;await this.render();return true;}if(action==='show-all'||action==='clear-filters'){this.sort='rarity';this.targetSlot=null;this.ownership='all';this.slot=this.rarity=this.set='all';this.search='';this.page=0;await this.render();return true;}if(action==='close-detail'){const id=this.selected;this.selected=null;await this.render();globalThis.document?.querySelector?.(`[data-vault-item="${id}"]`)?.focus?.({preventScroll:true});return true;}if(action==='close-rewards'){this.reveal=null;await this.render();return true;}
  let kind=action,body={};
  if(action==='open'){body={tier:Number(b.dataset.tier),count:Number(b.dataset.count)};this.tab='chests';}
  if(action==='equip'){kind='equipment';const slot=b.closest('.vault-reward-actions')?.querySelector('[data-vault-reward-slot]')?.value;body={equipment:this.nextEquipment(ARTIFACTS[b.dataset.id],slot||null)};}
  if(action==='unequip'){kind='equipment';const equipment={...this.account.equipment};delete equipment[b.dataset.slot];body={equipment};}
  if(action==='craft'){
   const item=ARTIFACTS[b.dataset.id],state=artifactCraftState(item,this.account,this.player.online);
   if(!state.canCraft||!await this.confirmCraft(item,state))return true;
   body={artifactId:item.id};
  }
  if(action==='salvage'){
   const item=ARTIFACTS[b.dataset.id];
   if(!item||!this.account.owned.includes(item.id))throw Error('You do not own this artifact.');
   if(Object.values(this.account.equipment).includes(item.id))throw Error('Unequip this artifact before dismantling it.');
   const dust=RARITIES[item.rarity].dust;
   const confirmed=await confirmArtifact('Dismantle '+item.name+'?',`<p>This removes <b>${esc(item.name)}</b> from your inventory and any saved equipment presets.</p><p>You receive <b>+${num(dust)} Relic Dust</b>.</p>`,'Dismantle artifact');
   if(!confirmed)return true;
   body={artifactId:item.id};
  }
  if(action==='equip-set'){const set=ARTIFACT_SETS[b.dataset.id],before=this.account.equipment,after=equipArtifactSet(before,set.id,this.account.owned,{ownedOnly:true});if(!await confirmArtifact('Equip '+set.name,`<p>Replace the conflicting pieces for your next new defense.</p>${comparison(before,after)}`,'Equip set'))return true;body={artifactId:set.id,ownedOnly:true};}
  if(action==='save-preset'){const index=Number(b.dataset.index),input=b.closest('.vault-presets').querySelector(`[data-vault-preset-name="${index}"]`);body={index,preset:{name:input.value,equipment:this.account.equipment}};}
  if(action==='load-preset'){kind='equipment';body={equipment:this.account.presets[Number(b.dataset.index)].equipment};if(!await confirmArtifact('Equip saved preset',comparison(this.account.equipment,body.equipment),'Equip preset'))return true;}
  this.busy=true;
  await this.render();
  const result=await this.player.artifactMutation(kind,body);
  if(kind==='salvage'){
   this.selected=null;
   this.status(ARTIFACTS[body.artifactId].name+' dismantled. +'+num(result.receipt.dustGained)+' Relic Dust.');
  }else{
   if(['open','craft'].includes(kind)){this.reveal=result.receipt;this.tab='chests';}
   if(kind==='equipment'||kind==='equip-set')this.status('Equipment saved for the next new defense.');else this.message=null;
  }
 }catch(error){this.status(error.message,true);}finally{this.busy=false;await this.render();if(['open','craft'].includes(b.dataset.vaultAction)&&this.reveal)globalThis.document?.querySelector?.('.commander-vault .vault-reveal')?.scrollIntoView?.({block:'start',behavior:'auto'});}
 return true;
 }
 focusDetail(){requestAnimationFrame(()=>{const detail=document.querySelector('.vault-set-inspector')||document.querySelector('.vault-item-detail');detail?.focus?.({preventScroll:true});detail?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});}
}
export function fieldArtifactMarkup(game){const summary=artifactBonuses(game?.artifactEquipment||{},game?.artifactVersion);return `<details class="field-artifact-snapshot"><summary>Current defense artifacts · ${Object.keys(summary.equipment).length} / 10</summary><p>This defense keeps its starting equipment and rules.</p><div>${Object.values(summary.equipment).map(id=>`<span title="${esc(ARTIFACTS[id].name)}">${image(ARTIFACTS[id].art,ARTIFACTS[id].name)}</span>`).join('')}</div>${artifactEffectListMarkup(summary)}${artifactBreakdownMarkup(summary)}${Object.entries(summary.sets).map(([id,n])=>`<p>${esc(ARTIFACT_SETS[id].name)} ${n} / ${summary.setSizes[id]}</p>`).join('')}</details>`;}
