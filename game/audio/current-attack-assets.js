// Current combat bank. Approved original recordings remain exact; includes
// 12 approved music tracks (menu/build/battle/victory) and 30 approved attack SFX.
export const CURRENT_ATTACK_REVISION="combat-effects-20261129-32243fdc2fa6";
export const CURRENT_ATTACK_CATALOGUE=`assets/audio/combat-effects-current/catalogue.json?v=${CURRENT_ATTACK_REVISION}`;
export const CURRENT_ATTACK_TYPE_COUNT=30;
export const CURRENT_ATTACK_MUSIC_COUNT=12;
export const CURRENT_ATTACK_REVIEW=Object.freeze({revision:CURRENT_ATTACK_REVISION,expectedEffects:CURRENT_ATTACK_TYPE_COUNT,expectedMusic:CURRENT_ATTACK_MUSIC_COUNT});
