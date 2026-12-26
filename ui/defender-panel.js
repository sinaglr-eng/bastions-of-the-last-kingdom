import {towerStats} from '../game/core/math.js';
import {rankLabel} from '../game/core/recipes.js';
import {formatTowerNumber,damageTypeName,ROMAN} from './grimoire.js';
import {defenderRankPreviewMarkup} from './defender-rank-preview.js';
import {mvpDetailsMarkup} from './mvp-details.js';
import {selectedSupportMarkup} from './support-guide.js';
import {mergeTowerKey,drawKeeperKey,eligibleDrawKeeper} from './draft-input.js';
import {wallPanelMarkup} from './wall-panel.js';
import {builtTowerCount} from '../game/core/warband-info.js';
import {preparationEffects,preparationRecipesMarkup} from './preparation-folio.js';
import {defenderEffectiveStatsMarkup} from './defender-effective-stats.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function defenderPanelMarkup(game,t,{data=game.data,images={},rankPreview,peak=null,selectedRecipeId=null,contextRecipeId=null,planningNavigation=null}={}){
  if(t.state==='ruin')return wallPanelMarkup({phase:game.phase,image:images.ruin});
  const stats=towerStats(t,data),view=t.state==='reserved'?t:rankPreview?.view(t,data)||t,preview=towerStats(view,data),ended=['won','lost'].includes(game.phase);
  const state=t.state==='reserved'?'Reserved · Inactive wall':t.state==='draft'?'Candidate':t.attackPaused?'Keeper · Attacks paused':'Keeper';
  const portrait=images[`${view.family}:${view.tier}`]||((stats.advanced||view.tier===1)?images[view.family]:null),actualIdentity=stats.advanced?stats.name:`${stats.name} ${rankLabel(t.tier)}`;
  const heading=`<header class="defender-heading folio-identity">${portrait?`<img src="${escape(portrait)}" alt="${escape(stats.name)}${stats.advanced?'':` · ${view.tier===t.tier?'Rank':'Preview rank'} ${rankLabel(view.tier)}`}" data-portrait-rank="${view.tier}">`:'<span class="folio-portrait-empty" aria-hidden="true"></span>'}<div><div class="defender-name-row"><h2 class="tower-name">${escape(stats.name)}</h2></div><p>${stats.advanced?'Fixed champion':`Actual rank ${rankLabel(t.tier)}`} · ${state}</p><p class="defender-built-count">${builtTowerCount(game.towers,view.family,view.tier)} built at rank ${rankLabel(view.tier)}</p></div></header>`;
  if(t.state==='reserved')return `${heading}<p class="minor-note">Fixed foundation. Blocks the ground route without attacks or support. Returns already placed in the next five-slot draft.</p>`;
  const index=game.draft.draws.findIndex(draw=>draw.towerId===t.id),keep=eligibleDrawKeeper(game,index,t.id),merge=mergeTowerKey(game,t.id);
  const actions=ended?'':`<div class="folio-actions defender-main-actions">${keep?`<button id="folio-keep-${t.id}" class="primary-button" data-action="keep-draw" data-index="${index}" data-tower-id="${t.id}" data-keeper-key="${drawKeeperKey(game,index)}" aria-label="Keep ${escape(actualIdentity)}" title="Keep ${escape(actualIdentity)}">Keep</button>`:''}${merge?`<button id="folio-merge-${t.id}" class="secondary-button" data-action="merge" data-tower-id="${t.id}" data-merge-key="${merge}" aria-label="Merge to rank ${rankLabel(t.tier+1)}"><span>Merge</span><small>Rank ${rankLabel(t.tier+1)}</small></button>`:''}${game.phase==='select'&&t.state==='draft'&&!stats.advanced&&t.tier>1?`<button id="folio-downgrade-${t.id}" class="secondary-button tower-downgrade-keep" data-action="downgrade" data-tower-id="${t.id}" ${game.economy.gold<data.balance.downgradeCost?'disabled':''} title="Downgrade to Tier ${ROMAN[t.tier-2]} &amp; keep" aria-label="Downgrade to Tier ${ROMAN[t.tier-2]} and keep for ${data.balance.downgradeCost} gold"><span>Downgrade</span><small class="decision-price">${data.balance.downgradeCost} gold</small></button>`:''}</div>`;
  const comparing=view.tier!==t.tier;
  const current=t.state==='active'&&!comparing;
  const rankCaption=stats.advanced?`Fixed champion · ${current?'Current':'Base'} profile`:comparing?`Preview rank ${rankLabel(view.tier)} · Actual rank ${rankLabel(t.tier)} unchanged`:`Actual rank ${rankLabel(t.tier)} · ${current?'Current':'Base'} profile`;
  const mvp=t.state==='active'?mvpDetailsMarkup(t,{controls:false}):'';
  const support=t.state==='active'?selectedSupportMarkup(t,game.towers,data,{combat:game.combat,phase:game.phase}):'';
  return `<section class="defender-panel" data-actual-rank="${t.tier}" data-defender-state="${t.state}">${heading}${actions}<div class="defender-core" data-displayed-rank="${view.tier}"><p class="defender-stats-rank"><strong>${rankCaption}</strong></p><span class="damage-tag" data-damage-type="${preview.type}">${damageTypeName(preview.type)}</span>${!stats.advanced?defenderRankPreviewMarkup(t,view,data,images):''}<details class="field-rank-stats" data-detail-key="field-rank-stats"><summary>${formatTowerNumber(preview.damage)} damage / hit · All stats</summary>${defenderEffectiveStatsMarkup(game,t,{data,view})}</details></div>${mvp}${support}${preparationRecipesMarkup(game,t,images,{selectedRecipeId,displayedTower:view,contextRecipeId,planningNavigation})}${ended?'<p class="minor-note">Read-only defender inspection</p>':''}<details class="field-ability-details" data-detail-key="defender-abilities"><summary>Abilities</summary>${peak?.dps>0?`<p class="defender-measured">Measured peak · ${comparing?'Actual rank '+rankLabel(t.tier)+' · ':''}${formatTowerNumber(peak.dps)} DPS</p>`:''}<ul class="tower-effects defender-abilities folio-effects">${preparationEffects(preview).map(line=>`<li>${escape(line)}</li>`).join('')}</ul></details></section>`;
}
