import {RECORDED_COMMANDS} from '../game/core/run-journal.js';

export function sameBalanceVersion(snapshot,trusted){
 const version=snapshot?.balanceVersion??1;
 return [1,2].includes(version)&&version===(trusted?.balanceVersion??1);
}

// A work offset counts individual fixed ticks and commands. The full journal
// retains its original digest and wire limits across every partial request.
export function replaySlice(commands,cursor,tickBudget){
  if(!Array.isArray(commands)||commands.length>400)throw Error('Invalid command batch.');
  let ticks=0,total=0;
  for(const command of commands){
    if(command?.action==='advance'){
      if(!Number.isInteger(command.ticks)||command.ticks<1||(ticks+=command.ticks)>600)throw Error('Invalid tick budget.');
      total+=command.ticks;
    }else{
      if(!RECORDED_COMMANDS.includes(command?.action)||!Array.isArray(command.args)||command.args.length>3||command.args.some(value=>typeof value==='object'&&value!==null))throw Error('Invalid player command.');
      total++;
    }
  }
  let offset=0,remaining=tickBudget,next=cursor;
  const slice=[];
  for(const command of commands){
    const span=command.action==='advance'?command.ticks:1,start=Math.max(cursor-offset,0);
    offset+=span;
    if(start>=span)continue;
    if(command.action==='advance'){
      const take=Math.min(span-start,remaining);
      slice.push({action:'advance',ticks:take});next+=take;remaining-=take;
    }else{
      slice.push(command);next++;remaining-=Math.min(remaining,8);
    }
    if(remaining===0)break;
  }
  return {slice,cursor:next,done:next===total};
}
