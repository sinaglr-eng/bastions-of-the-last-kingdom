import {currentSeason, seasonName} from '../game/core/seasons.js';
import {GAME_VERSION} from '../game/release.js';
import {readyChestCount} from './commander-vault.js';

const historyLimit = 30;
const seasonKey = /^\d{4}-(0[1-9]|1[0-2])$/;
const memory = new Map();

// Keep published items immutable. Items published on the same day are newest first.
const announcements = [
  ['release:0.9.6.4', '2026-12-06', 'Version 0.9.6.4', 'Open Notifications to scroll back through game updates, monthly season notices and your reward history.'],
  ['release:0.9.6.3', '2026-12-06', 'Version 0.9.6.3', 'Mystery recruits have a new portrait. The recipe book groups champions by class and gives each ability its own color.'],
  ['release:0.9.6.1', '2026-12-06', 'Keyboard camera controls', 'Use WASD or the arrow keys to pan around the battlefield. During combat, the enemy counter sits below the pause and speed controls.'],
  ['update:wave-statistics', '2026-12-05', 'Defender statistics', 'Open Statistics in Settings to compare damage, DPS and kills for each defender, wave by wave.'],
  ['update:endless-rewards', '2026-12-05', 'Endless boss waves', 'Clearing a boss wave awards one chest and 5 CP. From wave 60, the enemy count grows by ten every ten waves.'],
  ['update:basic-models', '2026-12-04', 'New defender models', 'All three factions have new battlefield models for their eight basic defender families across all six ranks.'],
  ['release:0.9.6', '2026-12-04', 'Version 0.9.6', 'Explore enemy waves and champion recipes in the field guide. The recruit draft highlights merges and ingredients for your pinned recipe.'],
  ['update:faction-standards', '2026-12-04', 'Faction standards', 'Look for lions on Human platforms, anvils on Dwarven platforms and trees on Elven platforms.'],
  ['update:human-farm', '2026-12-04', 'At the Human keep', 'A flock of sheep grazes beside the farm and wheat field outside the Human market.'],
  ['release:0.9.5', '2026-12-03', 'Seasonal Commander XP', 'Your monthly season notice shows how much Commander XP you carried over from the previous season.']
].map(([id, date, title, text]) => ({id, date, title, text}));

function seasonNotice(season, reset) {
  const notice = {id:'season:' + season, date:season + '-01', title:seasonName(season) + ' season',
    text:'Seasonal achievements and Hall of Fame standings start fresh each season.'};
  if (Number.isSafeInteger(reset?.xpBefore) && Number.isSafeInteger(reset.xpAfter) && reset.xpBefore >= reset.xpAfter && reset.xpAfter >= 0) {
    const format = value => value.toLocaleString('en-US');
    const since = seasonKey.test(reset.previous) ? ' since ' + seasonName(reset.previous) : '';
    notice.id += ':summary';
    notice.text = `Seasonal achievements and Hall of Fame standings have reset. You lost ${format(reset.xpBefore - reset.xpAfter)} Commander XP${since}. You had ${format(reset.xpBefore)} XP and carried over ${format(reset.xpAfter)} XP.`;
  }
  return notice;
}

function read(key) {
  if (memory.has(key)) return memory.get(key);
  try { return JSON.parse(localStorage.getItem(key)); }
  catch { return null; }
}

function isSavedNotice(item) {
  return item && typeof item.id === 'string' && /^(season|rewards|release):/.test(item.id)
    && typeof item.title === 'string' && typeof item.text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
    && Number.isFinite(Date.parse(item.date));
}

export function playerNewsHistory(player, {markRead = false, now = Date.now()} = {}) {
  const key = 'fa:news-history:' + player.owner;
  const saved = read(key);
  const previous = Array.isArray(saved?.entries) ? saved.entries.filter(isSavedNotice) : [];
  const profile = player.profile;
  const month = seasonKey.test(profile?.achievementSeason) ? profile.achievementSeason : currentSeason(now);
  const season = seasonNotice(month, profile?.seasonReset);
  const releaseId = 'release:' + GAME_VERSION;
  let seen = saved?.seen;
  if (!Array.isArray(seen)) {
    const legacy = read('fa:news:' + player.owner);
    // Archive items are available immediately without a burst of old unread alerts.
    seen = announcements.filter(item => item.id !== releaseId).map(item => item.id);
    for (const id of Array.isArray(legacy) ? legacy : []) {
      if (typeof id !== 'string') continue;
      seen.push(id);
      const oldMonth = /^season:(\d{4}-(?:0[1-9]|1[0-2]))(?::summary)?$/.exec(id)?.[1];
      if (oldMonth) {
        const oldNotice = seasonNotice(oldMonth);
        seen.push(oldNotice.id);
        if (oldMonth !== month && !previous.some(item => item.id === oldNotice.id)) previous.push(oldNotice);
      }
    }
  }
  const monthId = season.id.replace(/:summary$/, '');
  const existingSummary = previous.find(item => item.id === monthId + ':summary');
  const entries = previous.filter(item => item.id !== monthId && item.id !== monthId + ':summary'
    && !announcements.some(news => news.id === item.id));
  entries.push(existingSummary && season.id === monthId ? existingSummary : season);
  const today = new Date(now).toISOString().slice(0, 10);
  if (saved?.edition !== GAME_VERSION && !announcements.some(news => news.id === releaseId) && !entries.some(news => news.id === releaseId)) {
    entries.unshift({id:releaseId, date:today, title:'Version ' + GAME_VERSION, text:'This game update is now available.'});
  }

  let rewardCounts = saved?.rewardCounts;
  if (player.profile?.artifacts && Array.isArray(player.profile.eligible)) {
    const chests = readyChestCount(player);
    const claims = player.readyAchievements?.length || 0;
    const counts = chests + '/' + claims;
    if (counts !== rewardCounts && (chests || claims)) {
      const text = [
        chests && `${chests} ${chests === 1 ? 'chest was' : 'chests were'} ready to open.`,
        claims && `${claims} ${claims === 1 ? 'achievement was' : 'achievements were'} ready to claim.`
      ].filter(Boolean).join(' ');
      entries.unshift({id:'rewards:' + crypto.randomUUID(), date:today, title:'Rewards available', text});
    }
    rewardCounts = counts;
  }

  const notices = [...entries, ...announcements].sort((a, b) => b.date.localeCompare(a.date)).slice(0, historyLimit);
  const ids = notices.map(item => item.id);
  const state = {edition:GAME_VERSION, entries:entries.filter(item => ids.includes(item.id)), seen:markRead ? ids : ids.filter(id => seen.includes(id)), rewardCounts};
  const json = JSON.stringify(state);
  if (json !== JSON.stringify(saved)) {
    try { localStorage.setItem(key, json); memory.delete(key); }
    catch { memory.set(key, state); }
  }
  return {notices, unread:ids.length - state.seen.length};
}
