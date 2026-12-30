import {siteUrl} from './site-url.js';

import packageInfo from '../package.json' with {type:'json'};
export const GAME_VERSION=packageInfo.version.replace('+','.');
export const validGameVersion=value=>typeof value==='string'&&/^\d{1,3}(?:\.\d{1,3}){2,3}$/.test(value);
export const FACTION_ART_VERSION='approved-faction-models-v3-20261030';
export const DEFENDER_ART_VERSION='basic-defenders-v7';
export const CHAMPION_ART_VERSION='champions-v8';
export const ENEMY_ART_VERSION='approved-enemies-v7';
export const SCENERY_ART_VERSION='scenery-v20';
export const BATTLEFIELD_ASSET='assets/scenery/borderland-meadow.glb';
export const STRONGHOLD_ASSETS=Object.freeze({
  crown:'assets/scenery/royal-keep.glb',
  forge:'assets/scenery/dwarven-fortress.glb',
  grove:'assets/scenery/elven-city.glb'
});
export const sceneryTransport=path=>import.meta.env?.PROD?path+'.gz':path;
const basicFamilies=new Set(['soldier','archer','mage','frostwarden','stormcaller','cleric','druid','runebreaker']);
// Every revised roster has its own cache key; unchanged scenery and enemies
// retain their reviewed native export revision.
export function releaseAsset(path){
  if(path===STRONGHOLD_ASSETS.crown||path===STRONGHOLD_ASSETS.crown+'.gz')return siteUrl(path)+'?v=royal-farm-24';
  const champion=/geometric-champions\.json$|\/champions\//.test(path)||/\/portraits\/([^/]+)\.png$/.test(path)&&!basicFamilies.has(path.match(/\/portraits\/([^/]+)\.png$/)[1].replace(/-\d+$/,''));
  const revision=/\/scenery\//.test(path)?SCENERY_ART_VERSION:/(geometric|reviewed)-enemies\.json$|\/enemies\/|\/approved-enemies-v7\/|\/portraits\/host_/.test(path)?ENEMY_ART_VERSION:/source-manifest\.json$/.test(path)?GAME_VERSION:champion?CHAMPION_ART_VERSION:DEFENDER_ART_VERSION;
  return siteUrl(path)+'?v='+(path.startsWith('assets/factions/')?FACTION_ART_VERSION:revision);
}
export const defenderPortrait=(family,tier=1)=>releaseAsset('assets/geometric/portraits/'+family+(basicFamilies.has(family)?'-'+tier:'')+'.png');
export const enemyPortrait=id=>releaseAsset('assets/geometric/portraits/'+id+'.png');
