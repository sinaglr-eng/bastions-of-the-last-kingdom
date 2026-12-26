// Current complete defender voice catalogue. Approved original recording files
// remain exact; includes 24 user-approved v2 custom/creature-DSP defender voices.
export const CURRENT_DEFENDER_VOICE_REVISION="voice-completion-20261129-v5-807630e24a29";
export const CURRENT_DEFENDER_VOICE_CATALOGUE=`assets/audio/voice-completion-current/catalogue.json?v=${CURRENT_DEFENDER_VOICE_REVISION}`;
export const CURRENT_DEFENDER_VOICE_CHARACTER_COUNT=136;
export const CURRENT_DEFENDER_VOICE_CLIP_COUNT=CURRENT_DEFENDER_VOICE_CHARACTER_COUNT*2;
export const CURRENT_VOICE_REVIEW=Object.freeze({revision:CURRENT_DEFENDER_VOICE_REVISION,expected:CURRENT_DEFENDER_VOICE_CLIP_COUNT});
