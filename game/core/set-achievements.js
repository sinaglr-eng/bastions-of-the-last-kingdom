import {ARTIFACT_SETS, RARITIES, setPieces} from './artifacts.js';

const rewards = {
  rare: {reward: 5, xp: 8},
  epic: {reward: 8, xp: 12},
  legendary: {reward: 12, xp: 20},
};

export const SET_ACHIEVEMENTS = Object.values(ARTIFACT_SETS)
  .filter(set => Object.hasOwn(rewards, set.rarity))
  .sort((left, right) => rewards[left.rarity].reward - rewards[right.rarity].reward || left.name.localeCompare(right.name, 'en'))
  .map(set => {
    const requiredPieces = setPieces(set.id).map(piece => piece.id);
    return {
      id: `set:global:${set.id}`, setId: set.id, kind: 'set', factionId: null,
      name: `${set.name} Collector`, rarity: set.rarity, target: requiredPieces.length, requiredPieces,
      description: `Collect all ${requiredPieces.length} pieces of the ${RARITIES[set.rarity].name} ${set.name} set. Claim once per account.`,
      ...rewards[set.rarity],
    };
  });

export const setAchievementById = new Map(SET_ACHIEVEMENTS.map(row => [row.id, row]));

export function ownedSetPieces(achievement, owned) {
  return achievement.requiredPieces.filter(id => owned.has(id)).length;
}
