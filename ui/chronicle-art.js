import {siteUrl} from '../game/site-url.js';
import {accountRank} from '../game/core/account-progression.js';
export const chronicleArt = name => siteUrl(`assets/ui/war-table/chronicle/${name}.webp`);
export const factionPage = {
 crown: {name:'human', panorama:'crown', scene:'ink-human'},
 forge: {name:'dwarves', panorama:'forge-banner', scene:'ink-dwarves'},
 grove: {name:'elves', panorama:'grove-banner', scene:'ink-elves'}
};
export const chroniclePlaque = (name,selected) => chronicleArt(`controls/${name}-${selected?'selected':'idle'}`);
export const portraitChoices = [
 {id:'officer', name:'Royal Captain'},
 {id:'ironwarden', name:'Iron Warden'},
 {id:'grovewarden', name:'Grove Warden'}
];
export function rankedPortrait(choice,profile){
 const {level}=accountRank(profile?.xpTotal);
 const path=`ranks/${choice.id}-${String(level).padStart(2,'0')}`;
 return {...choice,level,art:path+'-portrait',badge:path+'-badge',body:path+'-body',environment:siteUrl(`assets/ui/war-table/chronicle/environments/${choice.id}-${String(level).padStart(2,'0')}.avif`)};
}
export function currentPortrait(owner,profile) {
 let id;
 try { if (owner) id = globalThis.localStorage?.getItem('chronicle-portrait:'+owner); } catch {}
 return rankedPortrait(portraitChoices.find(choice=>choice.id===id)||portraitChoices[0],profile);
}
export function choosePortrait(owner,id) {
 if (!owner || !portraitChoices.some(choice=>choice.id===id)) return false;
 try { globalThis.localStorage.setItem('chronicle-portrait:'+owner,id); return true; }
 catch { return false; }
}
