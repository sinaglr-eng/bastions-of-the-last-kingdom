import {GAME_VERSION} from '../game/release.js';
import {playerNewsHistory} from './player-news-history.js';

const newsDate = new Intl.DateTimeFormat('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'});

export function newsButton(player){
  const {unread}=playerNewsHistory(player);
  return `<button type="button" class="player-news-button" data-player-news="inbox" aria-label="Notifications, ${unread} unread" aria-haspopup="dialog"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 16c2-2 2-4 2-7a5 5 0 0 1 10 0c0 3 0 5 2 7l1 1H4zM10 20a2 2 0 0 0 4 0M12 2v2"/></svg><span ${unread?'':'hidden'}>${unread}</span></button>`;
}

export function refreshNewsButton(button,player){
  if(!button)return;
  const {unread}=playerNewsHistory(player),badge=button.querySelector('span');
  badge.hidden=!unread;badge.textContent=String(unread);button.setAttribute('aria-label',`Notifications, ${unread} unread`);
}

export function openPlayerNews(player,trigger){
  const dialog=document.createElement('dialog');
  dialog.className='player-news-dialog';
  dialog.setAttribute('aria-labelledby','player-news-title');
  dialog.innerHTML='<header><h2 id="player-news-title"></h2><button type="button" aria-label="Close">×</button></header><div class="news-content"></div>';
  const content=dialog.querySelector('.news-content'),heading=dialog.querySelector('h2');
  dialog.querySelector('header button').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{dialog.remove();trigger.focus();},{once:true});
  function reportForm(){
    heading.textContent='Report a bug';
    content.innerHTML='<form><label for="bug-description">What happened?</label><textarea id="bug-description" rows="5" required minlength="5" maxlength="2000" placeholder="What were you doing, and what did you expect to happen?"></textarea><small>Your report includes the game version. Please leave out passwords and personal details.</small><button type="submit">Send report</button><p role="status"></p></form>';
    const form=content.querySelector('form'),area=form.querySelector('textarea'),send=form.querySelector('button'),status=form.querySelector('[role=status]');
    let id=crypto.randomUUID();
    area.addEventListener('input',()=>{id=crypto.randomUUID();});
    form.onsubmit=async event=>{
      event.preventDefault();
      const message=area.value.trim();
      if(message.length<5){status.textContent='Please describe the issue in at least five characters.';area.focus();return;}
      if(send.disabled)return;
      send.disabled=true;area.readOnly=true;status.textContent='Sending report…';
      try{
        const receipt=await player.request('/bug-reports',{id,version:GAME_VERSION,message});
        if(receipt.id!==id)throw Error('Missing receipt');
        area.hidden=true;form.querySelector('label').hidden=true;send.hidden=true;
        status.textContent='Report received. Reference '+id.slice(0,8)+'.';
      }catch(error){status.textContent=error.status===429?'Too many reports. Please try again later.':'Could not send this report. Your text is here to retry.';send.disabled=false;area.readOnly=false;}
    };
  }
  if(trigger.dataset.playerNews==='report')reportForm();
  else{
    const {notices}=playerNewsHistory(player, {markRead:true});
    heading.textContent='Notifications';
    content.innerHTML='<section class="news-history" tabindex="0" aria-label="Notification history"></section><button type="button">Report a bug</button>';
    const history=content.querySelector('.news-history');
    for (const notice of notices) {
      const article=document.createElement('article');
      const date=document.createElement('time');
      const title=document.createElement('h3');
      const text=document.createElement('p');
      date.dateTime=notice.date;
      date.textContent=newsDate.format(new Date(notice.date));
      title.textContent=notice.title;
      text.textContent=notice.text;
      article.append(date,title,text);
      history.append(article);
    }
    content.querySelector('button').onclick=()=>{reportForm();content.querySelector('textarea').focus();};
    refreshNewsButton(trigger,player);
  }
  document.body.append(dialog);dialog.showModal();
}
