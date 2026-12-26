import {GENERAL_SKILLS} from '../game/core/general.js';

const skills=['deep-refit','field-promotion'];
const preparedSkills=new WeakMap();

export function draftSkillState(game,id){
 if(id==='field-promotion'){
  const state=game.general.promotionState(game.selected);
  return {...state,price:`${state.cost} CP`};
 }
 const cost=game.general.value('deep-refit');
 const targets=game.roundCandidates.filter(({tower})=>tower.state==='draft'&&tower.tier>=3&&
  game.validFactionUnit(tower)&&!game.data.towers[tower.family].advanced).map(({tower})=>tower.id);
 let reason='';
 if(!cost||game.developerMode)reason='Deep Refit is unavailable.';
 else if(game.phase!=='select'||game.draft.resolved)reason='Available when choosing a keeper.';
 else if(game.commandMove.active)reason='Finish or cancel Move first.';
 else if(game.economy.gold<cost)reason=`Need ${cost} gold.`;
 else if(!targets.length)reason='No basic recruit at rank III or higher.';
 return {available:!reason,reason,targets,price:`${cost} gold`};
}

export function preparedDraftSkill(game){
 const entry=preparedSkills.get(game);
 if(!entry)return null;
 if(entry.round===game.round&&draftSkillState(game,entry.id).available)return entry.id;
 preparedSkills.delete(game);
 return null;
}

export function toggleDraftSkill(game,id){
 if(id!=='deep-refit')return false;
 if(preparedDraftSkill(game)===id)return cancelDraftSkill(game);
 if(!draftSkillState(game,id).available)return false;
 preparedSkills.set(game,{id,round:game.round});
 return true;
}

export const cancelDraftSkill=game=>preparedSkills.delete(game);

// An armed skill consumes the click even on an invalid tile, so a tap can
// never fall through to a normal keeper selection or a double-tap keep.
export function applyPreparedDraftSkill(game,towerId){
 const id=preparedDraftSkill(game);
 if(!id)return false;
 if(!draftSkillState(game,id).targets.includes(towerId)){
  game.message('Choose a highlighted basic recruit or cancel the command.');
  return true;
 }
 cancelDraftSkill(game);
 game.select(towerId);
 game.downgrade(2);
 return true;
}

export function draftSkillActionsMarkup(game){
 if(!game.data.fr010||game.developerMode||!['build','select'].includes(game.phase))return '';
 return skills.filter(id=>game.general.level(id)).map(id=>{
  const state=draftSkillState(game,id),name=GENERAL_SKILLS[id].name;
  const wrongRecruit=id==='deep-refit'&&!state.targets.includes(game.selected);
  const reserve=id==='field-promotion'&&game.selection?.state==='reserved';
  const reason=state.reason||(reserve?'Reserved for the next draft.':'')||(wrongRecruit?'Select a basic recruit at rank III or higher.':'');
  const command=id==='field-promotion'?`data-action="general-promotion" data-tower-id="${state.selectedTowerId??''}"`:`data-action="refit-selected" data-tower-id="${game.selected??''}"`;
  return `<button type="button" class="secondary-button draft-skill-action" ${command} data-skill="${id}" ${reason?'disabled':''} title="${reason||name}" aria-label="${name} · ${state.price}"><span>${name}</span><small class="decision-price">${state.price}</small></button>`;
 }).join('');
}
