import assert from 'node:assert/strict';
import test from 'node:test';
import {accountResultMarkup} from '../ui/account-results.js';
import {accountRank} from '../game/core/account-progression.js';
import {currentPortrait,chronicleArt} from '../ui/chronicle-art.js';

test('result badges follow the account portrait and earned frame during a projected promotion',t=>{
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key==='chronicle-portrait:account'?'ironwarden':null}});
 t.after(()=>{if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else delete globalThis.localStorage;});
 const profile={xpTotal:199},model={accountId:'account',won:false,wave:42,estimate:{waveXP:4,bossXP:1}};
 const html=accountResultMarkup(model,{profile});
 assert.notEqual(accountRank(199).level,accountRank(204).level);
 assert.ok(html.includes(chronicleArt(currentPortrait('account',profile).badge)));
 assert.ok(!html.includes(chronicleArt(currentPortrait('account',{xpTotal:204}).badge)));
 assert.match(html,/class="result-defeat-word">defeat/);
 assert.doesNotMatch(html,/chests ready in Commander|Open your earned chests/);
 assert.match(html,/data-action="result-chests"/);
});
