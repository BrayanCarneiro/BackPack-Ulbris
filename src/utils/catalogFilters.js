import { getCombatItem } from '../data/combatItems.js';
import { getItemRarity, itemRarities } from '../data/itemRarities.js';

export const catalogTypes = [
  { id: 'armor', name: 'Armaduras' }, { id: 'weapon', name: 'Armas' },
  { id: 'potion', name: 'Poções' }, { id: 'stone', name: 'Pedras' },
  { id: 'crystal', name: 'Cristais' }, { id: 'bag', name: 'Mochilas' },
  { id: 'material', name: 'Materiais' }, { id: 'other', name: 'Outros' },
];
const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });
const rarityOrder = new Map(Object.keys(itemRarities).map((id, index) => [id, index]));
const typeOrder = new Map(catalogTypes.map(({ id }, index) => [id, index]));

export function getCatalogType(item) {
  const id = item.catalogId ?? item.id;
  const stats = getCombatItem(item);
  if (item.kind === 'bag') return 'bag';
  if (item.itemType) return item.itemType;
  if (stats.isArmor) return 'armor';
  if (stats.damage) return 'weapon';
  if (id === 'potion' || id.endsWith('-potion')) return 'potion';
  if (id.endsWith('-crystal')) return 'crystal';
  if (['whetstone', 'haste-stone', 'fire-stone', 'carmine-stone'].includes(id)) return 'stone';
  if (id === 'refined-iron') return 'material';
  return 'other';
}

export function filterCatalog(items, { type = 'all', rarity = 'all', sort = 'type', direction = 'asc' } = {}) {
  return items.map(item => ({ item, type: getCatalogType(item), rarity: getItemRarity(item).id }))
    .filter(entry => (type === 'all' || entry.type === type) && (rarity === 'all' || entry.rarity === rarity))
    .sort((a, b) => {
      const byName = collator.compare(a.item.name, b.item.name);
      if (sort === 'name') return byName * (direction === 'desc' ? -1 : 1);
      const primary = sort === 'rarity'
        ? rarityOrder.get(a.rarity) - rarityOrder.get(b.rarity)
        : (typeOrder.get(a.type) ?? -1) - (typeOrder.get(b.type) ?? -1);
      return primary || byName;
    }).map(({ item }) => item);
}
