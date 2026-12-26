import {supportArtwork} from '../game/render/status-art.js';
import {fieldGlyph} from './field-heraldry.js';

const friendlyAuras = {
  'attack-speed-aura':'haste', 'damage-aura':'damage', 'range-aura':'range',
  'protection-aura':'controlResistance', 'true-strike-aura':'trueStrike'
};
const heraldry = {
  'armor-reduction':'armor', 'bonded-formation':'troops', 'keep-recovery':'keepHealth',
  'lone-vigil':'vigil', multishot:'multi', visibility:'eye', 'sky-hunt':'fly'
};
// Small, open silhouettes cut from the same stroke weight as the aura marks.
const engravings = {
  disarm:'M6 3l8 6-2 4 5 3-4 3-8-12zm15 17 7 6-3 3-7-7m0-5-3 3m2-18-1 5m7-3-3 4',
  dread:'M16 28C-1 22 3 6 16 4c12-2 17 14 8 18-7 4-14-1-12-7 2-4 8-4 9 0',
  disruption:'M3 25V9h11l-4 8h7l-4 9H3zm15 0 5-12h-7l5-6h8v18z',
  lightning:'M21 3 6 18h10l-5 11L27 12H17z',
  berserker:'M5 5l4 1 15 19m2-20-4 1L7 25 M3 21l8 6m10 0 8-6',
  'true-strike':'M5 16a11 11 0 1 0 22 0 11 11 0 1 0-22 0 M15 17 28 4m-6 1 6-1-1 6',
  'armor-reduction-aura':'M5 8l11-4 11 4v7l-4 2-4-3-5 9-2-4-4 2z M5 26h8m-4-4-4 4 4 3',
  'slow-aura':'M9 5h14m-12 1q0 5 5 9-5 4-5 8m10-17q0 5-5 9 5 4 5 8M9 24h14 M4 27q12 6 24 0',
  'cancel-magic-immunity-aura':'M5 15 16 4l11 11-11 13z M4 28 28 4',
  'cancel-physical-immunity-aura':'M5 7l11-3 11 3v9c0 6-6 10-11 13-5-3-11-7-11-13z M4 27 28 4',
  'fire-aura':'M8 21c-3-6 4-9 5-16l3 8 4-6c8 11 6 16-2 17 M4 26q12 6 24 0',
  'anti-regeneration':'M12 5h8v7h7v8h-7v7h-8v-7H5v-8h7z M3 29 29 3',
  poison:'M11 4h10m-8 1v7L6 23q-2 5 3 5h14q5 0 3-5l-7-11V5 M10 22q4-3 8-1t6 0',
  freeze:'M16 3v26M5 9l22 14M5 23 27 9M12 6l4 4 4-4m-8 20 4-4 4 4',
  stun:'m16 3 4 9 9 2-7 6 1 9-8-5-8 4 2-9-7-6 10-1z',
  'armor-penetration':'M5 8l10-3 9 3v8c0 5-5 10-9 12l-3-2 M3 25L27 7m-6 0h6v6',
  'armor-reduction-air':'M4 13l8-3 7 3v5l-7 9-7-8z M18 10l10-6-4 8-5 3',
  'burn':'M15 28C3 23 10 16 13 12c0 5 3 6 3 6s5-5 3-14c12 11 12 21-4 24z',
  'charged-attack':'M6 26L21 8m-1 0 7-4-3 8 M6 18l7 6 M3 9l4-1-2-4m6 0 1 4',
  'cleave-magical':'M5 25Q9 12 22 7Q15 16 5 25z M23 15l2 4 4 2-4 2-2 5-2-5-4-2 4-2z',
  'cleave-physical':'M3 25Q10 10 27 5Q21 20 9 24l5-7 M4 28l5-5',
  'critical-strike':'M4 27L22 7l5-2-1 6L8 28 M6 18l8 7 M6 5l2 5m5-7-1 5',
  execution:'M5 5h21M8 5v21m16-21v21 M11 9h10v4l-10 6z M5 27h22',
  'fire-splash':'M17 4q6 8 2 12c10-1 6 9-3 10s-15-6-9-11l4 4q-1-8 6-15z M3 25l2-2m22 3 2 2',
  'flame-cone':'M4 17L25 6l-4 7 8-2-5 9 3 6z M10 17l9-2m-7 3 9 3',
  'frost-bounce':'M3 23l8-12 9 12 7-9 M11 5v10m-4-8 8 6m-8 0 8-6',
  heat:'M7 23c-5-7 6-10 1-17m8 17c-5-7 6-10 1-17m8 17c-5-7 6-10 1-17 M5 28h23',
  'moon-strike':'M19 4A11 11 0 1 0 27 21 12 12 0 0 1 19 4z M20 15l7-9m-4 0h4v4',
  ricochet:'M3 23l9-15 9 15 7-12m-5 1 5-1v6 M5 27h22',
  root:'M15 5l2 12-6 6-6 4m12-10 6 6 5 1M9 18l2 5 1 5m6-9-1 9m6-5 1 5',
  slow:'M8 4h16M8 28h16 M10 5q0 7 6 11-6 4-6 11m12-22q0 7-6 11 6 4 6 11 M13 24h6',
  spark:'M15 3l2 9 8-5-5 9 9 2-10 2 3 8-7-7-8 5 4-9-8-3 10-2z',
  splash:'M16 4q-9 10-5 14t10-1q2-3-5-13z M7 21q-7 3 0 6t18-1q4-3-1-5'
};
const socket = content => '<span class="guide-ability-art" aria-hidden="true">'+content+'</span>';
const lineArt = (content,color) => '<svg viewBox="0 0 32 32" fill="none" stroke="'+color+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'+content+'</svg>';
const abilityHues = {
  'anti-regeneration':322, 'armor-reduction':209, 'armor-reduction-air':192, 'armor-penetration':221,
  'attack-speed-aura':182, 'damage-aura':24, 'range-aura':156, 'protection-aura':272,
  'true-strike-aura':48, 'armor-reduction-aura':204, 'slow-aura':234, 'fire-aura':12,
  'cancel-magic-immunity-aura':302, 'cancel-physical-immunity-aura':218,
  'bonded-formation':145, 'keep-recovery':96, 'lone-vigil':164, 'sky-hunt':198,
  'critical-strike':37, 'moon-strike':257, 'charged-attack':55, 'true-strike':44,
  'cleave-magical':283, 'cleave-physical':19, 'fire-splash':7, 'flame-cone':17, 'frost-bounce':186,
  berserker:358, burn:9, disarm:39, disruption:291, dread:306, execution:345,
  freeze:196, heat:27, lightning:250, multishot:134, poison:84, ricochet:178,
  root:109, slow:211, spark:49, splash:203, stun:53, visibility:168
};
const abilityKey = ability => ability.familyId === 'armor-reduction' && /anti.air/i.test(ability.name) ? 'armor-reduction-air' : ability.familyId;
export const abilityHue = ability => abilityHues[abilityKey(ability)] ?? 139;
export function abilityIcon(ability) {
  const id = abilityKey(ability);
  const key = friendlyAuras[id];
  if (key) {
    return socket('<img alt="" src="'+supportArtwork('',key)+'">');
  }
  if (heraldry[id]) return socket(fieldGlyph(heraldry[id]));
  if (engravings[id]) return socket(lineArt('<path d="'+engravings[id]+'"/>','#f7dda3'));
  return socket(fieldGlyph('ward'));
}

const supportFamilies = {
  haste:'attack-speed-aura', damage:'damage-aura', range:'range-aura', controlResistance:'protection-aura',
  trueStrike:'true-strike-aura', burn:'fire-aura', slow:'slow-aura', armor:'armor-reduction-aura',
  physicalPass:'cancel-physical-immunity-aura', magicalPass:'cancel-magic-immunity-aura',
  detection:'visibility', reaction:'frost-bounce', support:'bonded-formation',
  dread:'dread', disarm:'disarm', weakened:'disruption', melancholy:'moon-strike'
};
export function supportIcon(key,glyph){
  return '<span class="support-glyph" data-glyph="'+glyph+'">'+abilityIcon({familyId:supportFamilies[key]||key})+'</span>';
}
