import assert from 'node:assert/strict';
import {beforeEach, test} from 'node:test';
import {playerNewsHistory} from '../ui/player-news-history.js';

const now = Date.UTC(2026, 11, 6);
const guest = {owner:'guest'};
let stored;

beforeEach(() => {
  stored = new Map();
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
    getItem:key => stored.get(key) ?? null,
    setItem:(key, value) => stored.set(key, value)
  }});
});

test('a new inbox includes ten distinct dated announcements and keeps its history after reading', () => {
  const inbox = playerNewsHistory(guest, {now});
  assert.ok(inbox.notices.filter(item => !item.id.startsWith('season:')).length >= 10);
  assert.equal(new Set(inbox.notices.map(item => item.id)).size, inbox.notices.length);
  const dates = inbox.notices.map(item => item.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert.equal(inbox.unread, 2);
  playerNewsHistory(guest, {now, markRead:true});
  assert.deepEqual(playerNewsHistory(guest, {now}), {notices:inbox.notices, unread:0});
});

test('legacy read IDs carry forward, and a season summary survives a month change and stays private', () => {
  stored.set('fa:news:alice', JSON.stringify(['release:0.9.6.3','season:2026-11:summary','season:2026-12']));
  const alice = {owner:'alice', profile:{achievementSeason:'2026-12'}};
  const migrated = playerNewsHistory(alice, {now});
  assert.equal(migrated.unread, 1);
  assert.ok(migrated.notices.some(item => item.id === 'season:2026-11'));
  playerNewsHistory(alice, {now, markRead:true});
  alice.profile.seasonReset = {previous:'2026-11', xpBefore:313, xpAfter:62};
  assert.equal(playerNewsHistory(alice, {now}).unread, 1);
  playerNewsHistory(alice, {now, markRead:true});
  delete alice.profile.seasonReset;
  assert.equal(playerNewsHistory(alice, {now}).unread, 0);
  alice.profile.achievementSeason = '2027-01';
  const january = playerNewsHistory(alice, {now:Date.UTC(2027,0,3)});
  assert.equal(january.unread, 1);
  assert.equal(january.notices.filter(n => n.title === 'December 2026 season').length, 1);
  assert.ok(january.notices.find(n => n.id === 'season:2026-12:summary').text.includes('251 Commander XP'));
  assert.ok(!playerNewsHistory(guest, {now}).notices.some(n => n.text.includes('251 Commander XP')));
});

test('the 30 newest messages survive repeat visits and a fresh module instance', async () => {
  const player = {owner:'alice', profile:{artifacts:{counts:[]}, eligible:[]}, readyAchievements:[]};
  for (let count = 1; count <= 35; count++) {
    player.profile.artifacts.counts = [{status:'ready', count}];
    playerNewsHistory(player, {now});
  }
  const inbox = playerNewsHistory(player, {now, markRead:true});
  assert.equal(inbox.notices.length, 30);
  assert.match(inbox.notices[0].text, /^35 chests/);
  assert.match(inbox.notices.at(-1).text, /^6 chests/);
  const reload = await import('../ui/player-news-history.js?reload');
  assert.deepEqual(reload.playerNewsHistory(player, {now}), inbox);
  assert.ok(!playerNewsHistory(guest, {now}).notices.some(n => n.id.startsWith('rewards:')));
});
