export const SUPPORT_EFFECT_STYLES=Object.freeze({
  haste:Object.freeze({label:'Attack speed',color:'#53dcff',glyph:'clock'}),
  damage:Object.freeze({label:'Damage',color:'#ffc36b',glyph:'blade'}),
  range:Object.freeze({label:'Range',color:'#54e5c1',glyph:'arrows'}),
  controlResistance:Object.freeze({label:'Control protection',color:'#b393ff',glyph:'shield'}),
  trueStrike:Object.freeze({label:'Unfailing aim',color:'#fff8e4',glyph:'target'}),
  dread:Object.freeze({label:'Dread',color:'#dd71df',glyph:'spiral'}),
  disarm:Object.freeze({label:'Disarmed',color:'#ff514e',glyph:'brokenSword'}),
  weakened:Object.freeze({label:'Barricade disruption',color:'#e69b69',glyph:'crack'}),
  melancholy:Object.freeze({label:'Melancholy',color:'#9bb4ed',glyph:'moon'}),
});

export const auraMarks={
  haste:[[[18,3],[8,17],[15,17],[13,29],[25,14],[18,14],[18,3]],[[3,10],[7,10]],[[3,22],[8,22]]],
  damage:[[[13,20],[25,4],[28,4],[28,8],[16,23]],[[9,17],[18,25]],[[13,21],[5,29]]],
  range:[[[5,12],[5,5],[12,5]],[[5,5],[13,13]],[[20,5],[27,5],[27,12]],[[27,5],[19,13]],[[5,20],[5,27],[12,27]],[[5,27],[13,19]],[[27,20],[27,27],[20,27]],[[27,27],[19,19]]],
  controlResistance:[[[16,3],[6,7],[6,17],[8,22],[16,29],[24,22],[26,17],[26,7],[16,3]],[[11,15],[15,19],[21,12]]],
  trueStrike:[[[16,7],[22,9],[25,16],[22,23],[16,25],[10,23],[7,16],[10,9],[16,7]],[[16,2],[16,12]],[[16,20],[16,30]],[[2,16],[12,16]],[[20,16],[30,16]]],
};
