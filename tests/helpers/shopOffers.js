// Explicit stock for tests of purchases, fusions and saving, independent of RNG.
export function setShopOffers(session, ids = ['traveler-bag', 'sword', 'shield', 'potion', 'refined-iron', 'long-bag']) {
  session.offers = ids.map(id => ({ id, sold: false, locked: false }));
  return session;
}
