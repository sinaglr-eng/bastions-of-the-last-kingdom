// Current combat bank. Approved original recordings remain exact; includes
// 12 approved music tracks (menu/build/battle/victory) and 34 attack sounds with per-recording approval.
export const CURRENT_ATTACK_REVISION="attack-foley-6bfb05a213e7";
export const CURRENT_ATTACK_CATALOGUE=`assets/audio/combat-effects-current/catalogue.json?v=${CURRENT_ATTACK_REVISION}`;
export const CURRENT_ATTACK_TYPE_COUNT=34;
export const CURRENT_ATTACK_MUSIC_COUNT=12;
export const CURRENT_ATTACK_REVIEW=Object.freeze({revision:CURRENT_ATTACK_REVISION,expectedEffects:CURRENT_ATTACK_TYPE_COUNT,expectedMusic:CURRENT_ATTACK_MUSIC_COUNT});
