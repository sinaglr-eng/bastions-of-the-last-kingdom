// Compensate exceptionally quiet takes once per decoded buffer. Never turn
// silence into noise or boost a replacement recording past the target peak.
const clipPeaks=new WeakMap();
export function quietClipGain(buffer,minimumPeak,limit){
  if(!buffer?.getChannelData)return 1;
  let peak=clipPeaks.get(buffer);
  if(peak===undefined){
    peak=0;
    for(let i=0;i<buffer.numberOfChannels;i++){
      const pcm=buffer.getChannelData(i);
      for(let j=0;j<pcm.length;j++)peak=Math.max(peak,Math.abs(pcm[j]));
    }
    clipPeaks.set(buffer,peak);
  }
  return peak>.001&&peak<minimumPeak?Math.min(limit,minimumPeak/peak):1;
}

export const attackGain=(clip,buffer)=>(clip.gain??1)*(clip.id==='runic_bolt'?quietClipGain(buffer,.65,28):1);
