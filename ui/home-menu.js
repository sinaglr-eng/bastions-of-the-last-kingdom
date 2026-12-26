import {chronicleArt,chroniclePlaque,factionPage} from './chronicle-art.js';
import {siteUrl} from '../game/site-url.js';
import {ornateIcon as icon} from './icons.js';
import {commanderSkillArt} from './commander-art.js';
import {homelandArt} from './homeland-art.js';
import {FACTIONS} from '../game/core/factions.js';
import {formatRunDuration} from './run-clock.js';
import {GENERAL_SKILLS} from '../game/core/general.js';
import {rankLabel} from '../game/core/recipes.js';
import {loadBlueprintLibrary} from '../game/core/blueprints.js';
import {offlinePlayMarkup} from './offline-play.js';
import {pendingArtifactChests} from './commander-vault.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function factionPickerMarkup(id='crown'){
 const selected=FACTIONS.find(f=>f.id===id)||FACTIONS[0];
 const art=factionPage[selected.id];
 const cover=`<img class="rc-front-art" data-faction-scene="${selected.id}" src="${homelandArt(art.panorama)}" alt="" width="1740" height="580" fetchpriority="high">`;
 const tabs=FACTIONS.map(f=>{
  const pressed=f.id===selected.id;
  return `<button type="button" class="rc-choice rc-plaque" data-new-faction="${f.id}" aria-pressed="${pressed}" aria-label="${esc(f.name)}"><img src="${chroniclePlaque(factionPage[f.id].name,pressed)}" alt="${esc(f.name)}" width="800" height="281" draggable="false"></button>`;
 }).join('');
 return `<section class="rc-faction" data-faction-picker aria-label="Faction for your new game"><div class="rc-front">${cover}</div><h2>${allianceTitles[selected.id]}</h2><div class="rc-elect">${tabs}</div></section>`;
}
const allianceTitles={crown:'Human Alliance',forge:'Dwarven Alliance',grove:'Elven Alliance'};
export function selectHomeFaction(panel,faction){
 const scene=panel.querySelector('[data-faction-scene]');
 scene.dataset.factionScene=faction.id;
 scene.src=homelandArt(factionPage[faction.id].panorama);
 for(const button of panel.querySelectorAll('[data-new-faction]')){
  const selected=button.dataset.newFaction===faction.id;
  if(button.getAttribute('aria-pressed')===String(selected))continue;
  button.setAttribute('aria-pressed',String(selected));
  button.querySelector('img').src=chroniclePlaque(factionPage[button.dataset.newFaction].name,selected);
 }
 panel.querySelector('h2').textContent=allianceTitles[faction.id];
 const preview=panel.closest('.war-home')?.querySelector('[data-new-defense-art]');
 if(preview)preview.src=chronicleArt(factionPage[faction.id].scene);
 const start=panel.closest('.war-home')?.querySelector('[data-start-faction]');
 if(start)start.textContent=`${start.dataset.startFaction} ${faction.name} defense`;
}
export function commanderLoadoutMarkup(player){
 const profile=player.profile||{},equipped=(profile.equipped||[]).filter(id=>GENERAL_SKILLS[id]).slice(0,3);
 return `<section class="home-commander-loadout"><header><h2>Skills for your next defense</h2><span>${equipped.length} / 3 equipped</span></header><div class="home-loadout-slots">${Array.from({length:3},(_,i)=>{const id=equipped[i],level=profile.skills?.[id]||0;return id?`<button data-nav="general" class="home-skill-slot"><img src="${commanderSkillArt(id)}" alt=""><strong>${GENERAL_SKILLS[id].name}</strong><span>Rank ${rankLabel(level)}</span></button>`:`<button data-nav="${player.user?'general':'sign-in'}" class="home-skill-slot is-empty" aria-label="${player.user?'Equip commander skill':'Sign in to equip skills'}, slot ${i+1}"><img src="${siteUrl('assets/ui/commander-generated/commander.webp')}" alt=""><strong>Open slot ${i+1}</strong><span>${player.user?'Choose a skill':'Sign in to equip'}</span></button>`;}).join('')}</div></section>`;
}
export function lastBattleRewardText(player,runId){
 const receipt=player.battleReceipt?.(runId);
 if(receipt?.status==='closed')return 'Defense closed without additional rewards.';
 if(receipt?.status==='confirmed')return `+${receipt.amount??0} XP added to your account.`;
 const issue=player.battleIssue?.(runId),pending=pendingArtifactChests(player).length;
 return ['Result saved on this device.',issue||'Account rewards are syncing.',pending?`${pending} ${pending===1?'chest is':'chests are'} awaiting verification.`:''].filter(Boolean).join(' ');
}
export function homeMenuMarkup({player,saved,selectedFaction='crown',cloudUnavailable=false,offlineDownloads=import.meta.env?.PROD}){
 const active=saved&&!['lost','won','abandoned','reset'].includes(saved.meta.phase),f=FACTIONS.find(f=>f.id===saved?.meta.factionId),locked=!player.user;
 const meta=saved?.meta,ended=meta?.accountId===player.user?.id&&(meta?.phase==='lost'||meta?.phase==='won')&&!meta.developerMode;
 const battle=active||locked?null:player.lastBattle||(ended&&(meta.result||{runId:meta.runId,phase:meta.phase,wave:meta.round}));
 const score=battle?.score==null?'':` · ${BigInt(battle.score).toLocaleString('en-US')} score`;
 const lastBattle=battle?`<h3>${battle.phase==='won'?'Victory':'Defeat'} · Wave ${esc(battle.wave)}${score}</h3><p data-last-battle="${esc(battle.runId)}" role="status">${esc(lastBattleRewardText(player,battle.runId))}</p><button type="button" data-menu="retry-result" ${player.battleReceipt?.(battle.runId)?.status==='confirmed'?'hidden':''}>Retry verification</button>` :'';
 let plan=null;try{const library=loadBlueprintLibrary(globalThis.localStorage);plan=library.plans.find(p=>p.id===library.selected)||library.plans[0];}catch{}
 const chosen=FACTIONS.find(row=>row.id===selectedFaction)||FACTIONS[0],verb=active?'New':'Start';
 const action=(attributes,glyph,label,primary=false)=>`<button type="button" ${attributes} class="rc-action ${primary?'rc-primary':''}"><img src="${chronicleArt(glyph.replace('glyph-','line-')+(primary?'-light':''))}" alt="">${label}</button>`;
 const cover=factionPage[chosen.id]||factionPage.crown;
 const heading=active?'Saved defense':battle?'Last defense':'Your first defense';
 return `<div class="menu-home war-home rc-home"><div class="rc-spread">${factionPickerMarkup(selectedFaction)}
  <section class="rc-saved"><header><span>${heading}</span><i></i><img data-new-defense-art src="${chronicleArt(cover.scene)}" alt=""></header>
  ${active?`<h2>${esc(f?.name||'Alliance')} · Wave ${esc(meta.round)}</h2>`:battle?lastBattle:'<h2>Defend the valley</h2>'}
  <div class="rc-actions">${active||cloudUnavailable?action('data-menu="continue"','glyph-play',active?'Continue defense':'Retry cloud save',true):''}
  ${action('data-menu="new"',active?'glyph-plus':'glyph-play',`<span data-start-faction="${verb}">${verb} ${esc(chosen.name)} defense</span>`,!active&&!cloudUnavailable)}
  ${locked&&!active?action('data-nav="sign-in"','glyph-enter','Sign in'):''}</div></section></div>
  <div class="rc-rule" aria-hidden="true"></div>${commanderLoadoutMarkup(player)}
  <div class="home-utility-actions"><button class="rc-utility" data-nav="maze"><img src="${siteUrl('assets/ui/ornate/maze-builder.webp')}" alt=""><span>Maze Builder${plan?`<small>${esc(plan.name)}</small>`:''}</span><span class="rc-utility-arrow" aria-hidden="true">›</span></button>${offlineDownloads?offlinePlayMarkup(player):''}</div></div>`;
}
export function replaceRunMarkup(saved,factionId){
 const previous=FACTIONS.find(f=>f.id===saved.meta.factionId),next=FACTIONS.find(f=>f.id===factionId)||FACTIONS[0];
 return `<section class="menu-replace-panel"><img class="rc-replace-art" src="${chronicleArt(factionPage[previous?.id]?.scene||'home-tower')}" alt=""><p class="menu-eyebrow">A new campaign</p><h2 id="replace-title" tabindex="-1">Replace your current defense?</h2><p>Your saved run will be replaced when the new game starts.</p><div class="menu-saved-seal">${icon('shield')}<div><span>Current defense</span><strong>${previous?.name||'Alliance'} · Wave ${saved.meta.round}</strong><small>${formatRunDuration(saved.meta.elapsedSeconds)} played</small></div></div><p class="menu-replace-next">Your next alliance <strong>${next.name}</strong></p><div class="menu-replace-actions"><button type="button" data-menu="cancel-replace">Keep Current Game</button><button type="button" class="menu-primary" data-menu="confirm-new">Replace & Start New Game</button></div><p class="menu-replace-status" data-menu-status role="status" aria-live="polite" aria-atomic="true"></p></section>`;
}
