import PackingBoard from './PackingBoard.js';
import { createFighter } from './Combat.js';
import { getCombatItem, combatRules } from '../data/combatItems.js';
import { itemRecipes } from '../data/itemRecipes.js';
import { sellPrice } from '../data/economy.js';
import { getStarTargets, getStarCells } from '../utils/itemStars.js';
import { getReadyFusions, getIronFusionChoices } from '../utils/itemFusions.js';
import { rotateFootprint, getFootprintCells } from '../utils/rotation.js';

export const rivalStrategies = {
  bulwark: { weapons: ['spear', 'knight-greatsword', 'excalibur'], defense: 1.15 },
  fire: { weapons: ['quick-daggers', 'flaming-daggers'], defense: 0.95 },
  berserker: { weapons: ['hatchet', 'battle-axe'], defense: 1 },
  duelist: { weapons: ['sword', 'iron-sword', 'bloody-sword', 'knight-greatsword', 'excalibur'], defense: 1.05 },
};
const idOf = piece => piece.catalogId ?? piece.id;
const area = pieces => pieces.reduce((sum, piece) => sum + getFootprintCells(piece).length, 0);

export function chooseRivalStrategy(board, preferred = 'duelist') {
  const scores = Object.keys(rivalStrategies).map(strategy => ({ strategy,
    score: board.items.reduce((sum, piece) => sum + (rivalStrategies[strategy].weapons.includes(idOf(piece))
      ? piece.acquisition === 'fusion' ? 3 : 1 : 0), 0) + (strategy === preferred ? 0.2 : 0),
  }));
  return scores.sort((a, b) => b.score - a.score)[0].strategy;
}

function chooseFusions(board) {
  for (const iron of board.items.filter(piece => idOf(piece) === 'refined-iron')) {
    const choices = getIronFusionChoices(board.items, iron.id, null, board.classId);
    const priority = option => ({ 'knight-greatsword': 8, 'iron-sword': 6, 'iron-armor': 5, 'iron-helmet': 4, 'iron-shield': 3 })[option.resultId] ?? 0;
    choices.sort((a, b) => priority(b) - priority(a));
    if (choices.length > 1) iron.fusionTargetId = choices[0].targetId;
    else delete iron.fusionTargetId;
  }
  return board;
}

// An estimate over a 20-second engagement, independent of the player's backpack or combat RNG.
export function scoreRivalBoard(board, strategy = 'duelist', { recipes = true } = {}) {
  const style = rivalStrategies[strategy];
  const fighter = createFighter(board);
  const pieces = board.items.filter(piece => piece.x !== null);
  let staminaDemand = 0, damage = 0, burns = 0;
  const staminaSupply = combatRules.staminaPerSecond + (fighter.maxStamina
    + pieces.reduce((sum, piece) => sum + (getCombatItem(piece).restoreStamina ?? 0), 0)) / 20;
  for (const weapon of fighter.weapons) {
    const cost = weapon.freeStaminaAboveArmor != null && fighter.armor > weapon.freeStaminaAboveArmor
      ? weapon.staminaCost * 0.35 : weapon.staminaCost;
    staminaDemand += cost / weapon.cooldown;
    const extra = 1 + (weapon.extraAttackChance ?? 0) * weapon.accuracy
      * (1 + (weapon.followUpAttackChance ?? 0) * weapon.accuracy);
    const pressureDamage = weapon.damage * 0.35 + Math.max(0, weapon.damage - 2.5) * 0.65;
    damage += pressureDamage * weapon.accuracy * (1 + weapon.criticalChance * (weapon.criticalMultiplier - 1))
      * extra / weapon.cooldown;
    burns += (weapon.burnChance ?? 0) * (weapon.burnDamage ?? 0) * (weapon.burnTurns ?? 0) * weapon.accuracy
      * (weapon.damage >= 2.5 ? 1 : 0.5) / weapon.cooldown;
    damage += (weapon.bleedChance ?? 0) * (weapon.bleedDamage ?? 0) * (weapon.bleedTurns ?? 0) * weapon.accuracy / weapon.cooldown;
    damage += (weapon.lightDamage ?? 0) / ((weapon.lightEvery ?? 1) * weapon.cooldown);
  }
  const uptime = Math.min(1, staminaSupply / Math.max(0.01, staminaDemand));
  let offense = (damage + burns * 0.65) * uptime;
  // Red crystals need an actual source of burns. Respect the engine's maximum cooldown reduction.
  if (burns) offense += pieces.reduce((sum, piece) => {
    const stats = getCombatItem(piece);
    return sum + (stats.weaponDamagePerBurn ?? 0) * Math.min(3, burns / 2)
      * getStarTargets(piece, pieces).filter(target => getCombatItem(target).damage).length;
  }, 0) * uptime;
  const block = pieces.reduce((sum, piece) => {
    const stats = getCombatItem(piece);
    return sum + (stats.blockChance ?? 0) * (stats.blockDamage ?? 0);
  }, 0);
  const healing = pieces.reduce((sum, piece) => {
    const stats = getCombatItem(piece);
    return sum + (stats.healing ?? 0) + (stats.regeneration ?? 0) * (stats.regenerationTicks ?? 0);
  }, 0);
  const regeneration = fighter.armorGenerators.reduce((sum, generator) => sum + generator.amount / generator.interval, 0);
  const triggerArmor = pieces.reduce((sum, piece) => {
    const stats = getCombatItem(piece);
    if (!stats.triggerArmorChance) return sum;
    return sum + stats.triggerArmorChance * stats.triggerArmor * getStarTargets(piece, pieces)
      .reduce((rate, target) => rate + (getCombatItem(target).damage ? 1 / getCombatItem(target).cooldown : 0.2), 0);
  }, 0);
  const effectiveHealing = fighter.maxHealth * (1 - Math.exp(-healing / fighter.maxHealth));
  const damageHealing = Math.min(0.5, fighter.damageHealers.reduce((sum, healer) => sum + healer.ratio, 0));
  const effectiveHealth = (fighter.maxHealth + effectiveHealing * 0.7 + Math.min(60, fighter.armor) * 0.65
    + 12 * Math.min(2, regeneration) + 8 * Math.min(2, triggerArmor) + 8 * Math.min(2.5, block)) / Math.max(0.55, fighter.armoredDamageMultiplier);
  let score = 45 * Math.log1p(offense) + 25 * style.defense * Math.log(effectiveHealth / (30 * (1 - damageHealing)));
  score += Math.min(3, fighter.resistance) + (1 - fighter.criticalDamageMultiplier) * 3;
  score += 18 * Math.log(1 / Math.max(0.4, fighter.fatigueDamageMultiplier));
  score += pieces.filter(piece => getCombatItem(piece).damage && style.weapons.includes(idOf(piece)))
    .reduce((sum, piece) => sum + (piece.acquisition === 'fusion' || idOf(piece) === 'spear' ? 8 : 4), 0);
  if (recipes) {
    const ready = getReadyFusions(pieces, board.classId);
    for (const fusion of ready) {
      const target = pieces.find(piece => piece.id === fusion.targetId);
      const result = getCombatItem({ id: fusion.resultId });
      score += result.damage ? Math.min(14, Math.max(2, (result.damage - (getCombatItem(target).damage ?? 0)) * 1.8)) : 3;
    }
    // Credit ingredients already bought for an upgrade, without requiring all parts in one shop.
    for (const recipe of itemRecipes) {
      if (recipe.pool && recipe.pool !== board.classId) continue;
      if (!pieces.some(piece => idOf(piece) === recipe.ingredients[0])) continue;
      const owned = pieces.map(idOf);
      let present = 0;
      for (const id of recipe.ingredients) {
        const index = owned.indexOf(id);
        if (index >= 0) { present++; owned.splice(index, 1); }
      }
      if (present > 1) {
        const target = getCombatItem({ id: recipe.ingredients[0] });
        const result = getCombatItem({ id: recipe.result });
        const potential = result.damage ? Math.min(8, Math.max(1, (result.damage - (target.damage ?? 0)) * 0.6)) : 1.5;
        score += potential * (present - 1) / (recipe.ingredients.length - 1);
      }
    }
  }
  return score;
}

function affinity(piece, grid, incoming, classId, hasBurns) {
  const stats = getCombatItem(piece);
  const adjacent = [...new Set(piece.neighbors.map(index => grid[index]).filter(Boolean))];
  let score = 0;
  if (classId === 'arthur') {
    if (stats.damage) score += Math.min(3, adjacent.filter(target => getCombatItem(target).isArmor).length) * 2;
    if (stats.isArmor) score += adjacent.filter(target => getCombatItem(target).damage).length * 2;
  }
  const link = (source, target) => {
    const a = getCombatItem(source), b = getCombatItem(target);
    if (a.starArmorInterval && b.isArmor) return a.starArmorAmount * 0.7;
    if (a.triggerArmorChance && (b.damage || b.blockChance || b.starArmorInterval)) return 1.8;
    if (!b.damage) return 0;
    return (a.weaponCooldownMultiplier ? 3.5 : 0) + (a.weaponDamageBonus ? 1.4 : 0)
      + (a.weaponLifeStealChance ? 1 : 0)
      + (a.weaponDamagePerBurn && hasBurns ? 3 : 0)
      + (a.fusionCatalyst && idOf(target) === 'quick-daggers' ? 6 : 0);
  };
  for (const target of new Set(piece.stars.map(index => grid[index]).filter(Boolean))) score += link(piece, target);
  const sources = new Set(piece.indices.flatMap(index => incoming[index]));
  for (const source of sources) score += link(source, piece);
  for (const recipe of itemRecipes) {
    if (recipe.pool && recipe.pool !== classId) continue;
    if (!recipe.ingredients.includes(idOf(piece))) continue;
    if (adjacent.some(target => target.id !== piece.id && recipe.ingredients.includes(idOf(target))
      && (idOf(target) !== idOf(piece) || recipe.ingredients.filter(id => id === idOf(piece)).length > 1))) score += 2;
  }
  return score;
}

const placementCache = new Map();
function placements(piece, source) {
  const key = JSON.stringify([source.columns, source.rows, source.bags.map(bag => [bag.x, bag.y, bag.width, bag.height]),
    piece.width, piece.height, piece.rotation ?? 0, piece.cells ?? null, getCombatItem(piece).singleRightStar ?? false]);
  if (placementCache.has(key)) return placementCache.get(key);
  const covered = new Set(source.bags.filter(bag => bag.x !== null).flatMap(bag => getFootprintCells(bag)
    .map(cell => (bag.y + cell.y) * source.columns + bag.x + cell.x)));
  const result = [];
  for (let turn = 0; turn < 4; turn++) {
    const shape = rotateFootprint(piece, turn);
    for (let y = 0; y + shape.height <= source.rows; y++) for (let x = 0; x + shape.width <= source.columns; x++) {
      const indices = getFootprintCells(shape).map(cell => (y + cell.y) * source.columns + x + cell.x);
      if (indices.some(index => !covered.has(index))) continue;
      let low = 0, high = 0;
      for (const index of indices) { if (index < 32) low |= 1 << index; else high |= 1 << (index - 32); }
      const candidate = { ...shape, x, y };
      const neighbors = new Set();
      for (const index of indices) {
        if (index % source.columns) neighbors.add(index - 1);
        if (index % source.columns < source.columns - 1) neighbors.add(index + 1);
        if (index >= source.columns) neighbors.add(index - source.columns);
        if (index + source.columns < source.rows * source.columns) neighbors.add(index + source.columns);
      }
      for (const index of indices) neighbors.delete(index);
      const stars = getStarCells(candidate).filter(cell => cell.x >= 0 && cell.x < source.columns && cell.y >= 0 && cell.y < source.rows)
        .map(cell => cell.y * source.columns + cell.x);
      // Cache geometry only; instance IDs, prices, oath progress and fusion choices belong to the caller.
      result.push({ x, y, width: shape.width, height: shape.height, rotation: shape.rotation,
        ...(shape.cells ? { cells: shape.cells } : {}), indices, neighbors: [...neighbors], stars, low, high });
    }
  }
  if (placementCache.size >= 96) placementCache.clear();
  placementCache.set(key, result);
  return result;
}

// Try several deterministic packing orders. No combat roll is used to select a layout.
export function arrangeRivalItems(source, strategy = 'duelist', attempts = 3) {
  let best = null, bestScore = -Infinity;
  const existing = new PackingBoard(source);
  if (existing.items.every(piece => piece.x !== null && !existing.getPlacementError('item', piece.id, piece.x, piece.y))) {
    best = existing; bestScore = scoreRivalBoard(existing, strategy);
  }
  for (let attempt = 0; attempt < attempts; attempt++) {
    const board = new PackingBoard(source);
    board.items.forEach(piece => { piece.x = null; piece.y = null; delete piece.fusionTargetId; });
    const priority = piece => {
      const stats = getCombatItem(piece);
      return getFootprintCells(piece).length * (attempt === 1 ? 4 : 1)
        + (stats.damage ? 100 : stats.fusionCatalyst ? 90
          : stats.weaponCooldownMultiplier || stats.weaponDamageBonus || stats.weaponDamagePerBurn || stats.weaponLifeStealChance ? 75
            : stats.isArmor ? (attempt === 2 ? 110 : 50) : 0);
    };
    const ordered = [...board.items].sort((a, b) => priority(b) - priority(a) || a.id.localeCompare(b.id));
    const grid = Array(64).fill(null), incoming = Array.from({ length: 64 }, () => []);
    const hasBurns = ordered.some(piece => getCombatItem(piece).burnChance);
    let occupiedLow = 0, occupiedHigh = 0;
    let failed = false;
    for (const piece of ordered) {
      let placement = null;
      for (const geometry of placements(piece, source)) {
        if ((geometry.low & occupiedLow) || (geometry.high & occupiedHigh)) continue;
        const candidate = { ...piece, ...geometry };
        const score = affinity(candidate, grid, incoming, board.classId, hasBurns)
          - (candidate.y * board.columns + candidate.x) * 0.004;
        if (!placement || score > placement.score) placement = { candidate, score };
      }
      if (!placement) { failed = true; break; }
      const { indices, neighbors, stars, low, high, ...position } = placement.candidate;
      Object.assign(piece, position);
      occupiedLow |= low; occupiedHigh |= high;
      for (const index of indices) grid[index] = piece;
      for (const index of stars) incoming[index].push(piece);
    }
    if (failed) continue;
    chooseFusions(board);
    const score = scoreRivalBoard(board, strategy);
    if (score > bestScore) { best = board; bestScore = score; }
  }
  return best;
}

function withBag(source, piece) {
  const board = new PackingBoard(source);
  board.bags.push(piece);
  for (let turn = 0; turn < 2; turn++) for (let y = 0; y < board.rows; y++) for (let x = 0; x < board.columns; x++) {
    const candidate = { ...rotateFootprint(piece, turn), x, y };
    if (board.getDisplacedBags(candidate).length || board.getPlacementError('bag', piece.id, x, y, turn)) continue;
    if (!board.move('bag', piece.id, x, y, turn)) return board;
  }
  return null;
}

function insertItem(source) {
  const board = new PackingBoard(source);
  const piece = board.items.find(item => item.x === null);
  if (!piece || board.items.filter(item => item.x === null).length > 1) return null;
  const grid = Array(64).fill(null), incoming = Array.from({ length: 64 }, () => []);
  let occupiedLow = 0, occupiedHigh = 0;
  for (const item of board.items.filter(item => item.x !== null)) {
    for (const cell of getFootprintCells(item)) {
      const index = (item.y + cell.y) * board.columns + item.x + cell.x;
      grid[index] = item;
      if (index < 32) occupiedLow |= 1 << index; else occupiedHigh |= 1 << (index - 32);
    }
    for (const star of getStarCells(item)) if (star.x >= 0 && star.x < board.columns && star.y >= 0 && star.y < board.rows) {
      incoming[star.y * board.columns + star.x].push(item);
    }
  }
  let best = null;
  const hasBurns = board.items.some(item => getCombatItem(item).burnChance);
  for (const geometry of placements(piece, board)) {
    if ((geometry.low & occupiedLow) || (geometry.high & occupiedHigh)) continue;
    const candidate = { ...piece, ...geometry };
    const score = affinity(candidate, grid, incoming, board.classId, hasBurns);
    if (!best || score > best.score) best = { candidate, score };
  }
  if (!best) return null;
  const { indices, neighbors, stars, low, high, ...position } = best.candidate;
  Object.assign(piece, position);
  return board;
}

export function shopRivalStrategically(session, { strategy = 'duelist', maxRerolls = 4 } = {}) {
  const actions = [];
  session.board = chooseFusions(arrangeRivalItems(session.board, strategy) ?? session.board);
  let rerolls = 0;
  for (let step = 0; step < 28; step++) {
    const baseScore = scoreRivalBoard(session.board, strategy);
    const ownWeapons = session.board.items.filter(piece => getCombatItem(piece).damage);
    const replaceable = session.board.items.map(piece => ({ piece,
      remainingScore: scoreRivalBoard({ ...session.board, items: session.board.items.filter(item => item.id !== piece.id) }, strategy, { recipes: false }),
    })).sort((a, b) => b.remainingScore - a.remainingScore).slice(0, 3).map(entry => entry.piece);
    let best = null;
    for (let slot = 0; slot < session.offers.length; slot++) {
      const offer = session.offers[slot];
      const item = session.catalog.find(item => item.id === offer.id);
      if (offer.sold || !item) continue;
      const stats = getCombatItem(item);
      const copies = session.board.items.filter(piece => idOf(piece) === item.id).length;
      const limit = stats.healing ? 3 : stats.weaponCooldownMultiplier ? 4 : stats.weaponDamageBonus ? 3
        : stats.triggerArmorChance ? 3 : stats.isArmor || stats.restoreStamina || stats.weaponDamagePerBurn ? 2
          : stats.resistanceInterval ? 1 : stats.health ? 8 : stats.fatigueDamageMultiplier ? 5 : 3;
      if (copies >= limit) continue;
      if (stats.healing && session.board.items.filter(piece => getCombatItem(piece).healing).length >= 4) continue;
      const serial = (session.purchaseCounts.get(item.id) ?? 0) + 1;
      const piece = { ...item, catalogId: item.id, id: serial === 1 ? item.id : `${item.id}#${serial}`, x: null, y: null };
      const removals = [[]];
      if (item.kind !== 'bag') {
        // Consider replacements as well as additions, keeping the same real sale prices.
        for (const old of [...new Map([...ownWeapons, ...replaceable].map(piece => [piece.id, piece])).values()]) removals.push([old]);
      }
      for (const removed of removals) {
        if (item.price > session.gold + removed.reduce((sum, piece) => sum + sellPrice(piece), 0)) continue;
        const source = new PackingBoard(session.board);
        source.items = source.items.filter(piece => !removed.some(old => old.id === piece.id));
        let board;
        if (item.kind === 'bag') {
          if (area(source.bags) - area(source.items) >= 10 || area(source.bags) >= 56) continue;
          board = withBag(source, piece);
        } else {
          if (getCombatItem(item).damage && source.items.filter(piece => getCombatItem(piece).damage).length >= 2) continue;
          source.items.push(piece);
          board = insertItem(source);
          if (!board && !removed.length) board = arrangeRivalItems(source, strategy, 1);
        }
        if (!board) continue;
        const gain = item.kind === 'bag' ? (removed.length ? 0 : 1.5) : scoreRivalBoard(board, strategy) - baseScore;
        const cost = item.price - removed.reduce((sum, piece) => sum + sellPrice(piece), 0);
        const value = (gain - removed.length * 0.5) / (1 + Math.max(0, cost) * 0.025);
        if (value > 0.18 && (!best || value > best.value)) best = { board, item, slot, removed, value };
      }
    }
    if (best) {
      for (const piece of best.removed) {
        const error = session.sell('item', piece.id);
        if (error) throw new Error(error);
        actions.push({ sell: piece.id, kind: 'item', price: sellPrice(piece), gold: session.gold });
      }
      const error = session.buy(best.item.id, best.slot);
      if (error) throw new Error(error);
      session.board = best.board;
      actions.push({ buy: best.item.id, slot: best.slot, price: best.item.price, gold: session.gold });
      continue;
    }
    if (session.gold < 5 || rerolls >= maxRerolls) break;
    const error = session.reroll();
    if (error) throw new Error(error);
    rerolls++;
    actions.push({ reroll: true, gold: session.gold });
  }
  session.board = chooseFusions(arrangeRivalItems(session.board, strategy) ?? session.board);
  return actions;
}
