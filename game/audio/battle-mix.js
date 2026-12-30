import {bombExplosion} from './recorded-attacks.js';
import {weaponPitch} from './contact-cues.js';
import {attackGain} from './clip-gain.js';

const gates={shot:.065,continuous:.11};

// Repeat the steady flame, excluding both ignition and the quiet ember tail.
// Align both ends to a rising zero crossing so a long attack has no click.
export function sustainWindow(name,start,end,pcm){
  if(name!=='nozzle')return [start+(end-start)*.2,start+(end-start)*.74];
  const bounds=[.08,.27];
  return bounds.map(fraction=>{
    const position=start+(end-start)*fraction;
    if(pcm){
      for(let i=Math.ceil(position);i<Math.min(end,position+256);i++){
        if(pcm[i-1]<=0&&pcm[i]>0)return i;
      }
    }
    return position;
  });
}

export class BattleMix{
  constructor(audio){
    this.audio=audio;
    this.tails=new Map();
    this.onsets=new WeakMap();
  }
  clear(){this.tails.clear();}
  allow(group,name){
    const audio=this.audio;
    // Reserve voices for commander and boss cues during crowded volleys.
    if(audio.voices.size>=audio.maxVoices-4||audio.recent.length>=audio.maxEventsPerSecond-3&&audio.now()/1000-audio.recent[0]<1)return false;
    return audio.allow(group+':'+name,gates[group]);
  }
  async buffer(clip){
    const audio=this.audio,generation=audio.attackGeneration,requested=audio.now();
    if(!clip||audio.context?.state!=='running'||audio.muted||audio.gameState?.paused||audio.disposed)return null;
    if(requested-(audio.effectFailures.get(clip.url)??-Infinity)<5000)return null;
    const buffer=await audio.loadSelectionClip(clip);
    if(!buffer){audio.effectFailures.set(clip.url,audio.now());return null;}
    return generation===audio.attackGeneration&&audio.now()-requested<=250&&!audio.gameState?.paused&&!audio.muted&&!audio.disposed&&audio.voices.size<audio.maxVoices&&audio.context?.state==='running'?buffer:null;
  }
  recordOnset(buffer){
    if(this.onsets.has(buffer))return this.onsets.get(buffer);
    const pcm=buffer.getChannelData?.(0),end=Math.min(pcm?.length||0,Math.floor(.28*(buffer.sampleRate||0)));
    // Ignore MP3 priming silence, retaining 4 ms of pre-roll on the real attack.
    let sample=0;while(sample<end&&Math.abs(pcm[sample])<.002)sample++;
    const offset=sample<end?Math.max(0,sample/buffer.sampleRate-.004):0;
    this.onsets.set(buffer,offset);return offset;
  }
  async oneShot(name,{rate=1}={}){
    const audio=this.audio,clip=audio.recordedEffects.get(name);
    if(!clip||!this.allow('shot',name))return false;
    const buffer=await this.buffer(clip);if(!buffer||audio.voices.size>=audio.maxVoices)return false;
    const c=audio.context,now=c.currentTime,source=c.createBufferSource(),level=c.createGain();
    const offset=this.recordOnset(buffer),seconds=(buffer.duration-offset)/rate;
    if(!(seconds>0))return false;
    const volume=audio.channels.Attacks*attackGain(clip,buffer);
    source.buffer=buffer;source.playbackRate.setValueAtTime(rate,now);
    level.gain.setValueAtTime(volume,now);
    level.gain.setValueAtTime(volume,now+seconds*.85);level.gain.linearRampToValueAtTime(.0001,now+seconds);
    source.connect(level);level.connect(audio.effectOutput('sounds'));audio.register(source,level);
    source.start(now,offset);return true;
  }
  // The simulation keeps this sample alive only while the emitter is active.
  // One shared loop of each timbre avoids phase cancellation between towers.
  async sustain(name,hold,rate,fade=.045){
    const audio=this.audio,c=audio.context,stamp=c.currentTime;
    const row=this.tails.get(name);
    if(row&&row.generation===audio.attackGeneration&&(row.pending||row.until>stamp)){
      if(row.until-stamp>hold-.045)return;
      row.until=stamp+hold;if(row.voice)this.extend(row,stamp);return;
    }
    if(!this.allow('continuous',name))return;
    const clip=audio.recordedEffects.get(name);if(!clip)return;
    const active={generation:audio.attackGeneration,pending:true,until:stamp+hold,fade,voice:null};
    this.tails.set(name,active);
    const buffer=await this.buffer(clip);
    if(this.tails.get(name)!==active)return;
    if(!buffer||audio.voices.size>=audio.maxVoices||active.until<=c.currentTime){this.tails.delete(name);return;}
    const source=c.createBufferSource(),gain=c.createGain(),offset=this.recordOnset(buffer),now=c.currentTime;
    source.buffer=buffer;source.loop=true;
    const hz=buffer.sampleRate;
    const [from,to]=sustainWindow(name,offset*hz,buffer.length,buffer.getChannelData?.(0));
    source.loopStart=from/hz;source.loopEnd=to/hz;
    source.playbackRate.setValueAtTime(rate,now);source.connect(gain);gain.connect(audio.effectOutput('sounds'));
    active.volume=audio.channels.Attacks*(clip.gain||1)*.74;
    active.voice=audio.register(source,gain);active.pending=false;
    const dispose=source.onended;source.onended=()=>{if(this.tails.get(name)===active)this.tails.delete(name);dispose();};
    source.start(now,offset);this.extend(active,now,true);
    return true;
  }
  extend(row,now,start=false){
    const {source,gain}=row.voice,level=gain.gain;
    level.cancelScheduledValues(now);level.setValueAtTime(start?.0001:row.volume,now);
    if(start)level.linearRampToValueAtTime(row.volume,now+.012);
    level.setValueAtTime(row.volume,Math.max(now+.012,row.until-row.fade));
    level.linearRampToValueAtTime(.0001,row.until);source.stop(row.until+.004);
  }
  play(event,p){
    if(event!=='shot'&&event!=='aura-attack'&&event!=='impact')return;
    const source=p.source||p.tower;
    const cue=this.audio.recordedDefenders.get(source?.family)?.cues?.find(c=>c.ranks.includes(source.tier));
    if(!cue||p.visible===false||p.firstPrimary===false)return false;
    const detonation=event==='impact'&&bombExplosion(cue,p);
    if(event==='impact'&&!detonation)return false;
    const pitch=weaponPitch(source.family,source.tier,p.stats?.listedDamage??p.stats?.damage);
    if(detonation)return this.oneShot(detonation,{rate:pitch});
    if(event==='aura-attack'){
      if(!cue.auraAttack)return false;
      if(p.stats?.continuousAttack)return cue.auraAttack==='nozzle'
        ? this.sustain(cue.auraAttack,.46,pitch,.27)
        : this.sustain(cue.auraAttack,.19,pitch);
      return this.oneShot(cue.auraAttack,{rate:pitch});
    }
    if(cue.motion==='gatling-shot')return this.sustain(cue.shot,Math.min(.22,p.stats?.weaponCycle?.fixedInterval||.16),pitch);
    return this.oneShot(cue.shot,{rate:pitch});
  }
}
