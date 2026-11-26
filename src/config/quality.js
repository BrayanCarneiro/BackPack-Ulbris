const storageKey = 'ulbris-graphics-quality';
let quality = 'normal';
try { if (globalThis.localStorage?.getItem(storageKey) === 'low') quality = 'low'; } catch {}
const listeners = new Set();
const profiles = {
  normal: { fps: 60, battleHudFps: 30 },
  low: { fps: 30, battleHudFps: 10 },
};

function syncDocument() {
  if (typeof document !== 'undefined') document.documentElement.dataset.quality = quality;
}
syncDocument();
export function getQuality() { return quality; }
export function isLowQuality() { return quality === 'low'; }
export function getQualityProfile() { return profiles[quality]; }
export function setQuality(value) {
  if (!Object.hasOwn(profiles, value) || quality === value) return;
  quality = value;
  syncDocument();
  try { globalThis.localStorage?.setItem(storageKey, quality); } catch {}
  for (const listener of listeners) listener();
}
export function subscribeQuality(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Both modes use Phaser's FPS limiter. Updating its interval applies the
// preference immediately without restarting the game or touching combat time.
export function applyQualityToGame(game) {
  game.loop.fpsLimit = getQualityProfile().fps;
  game.loop._limitRate = 1000 / game.loop.fpsLimit;
}

export function filterQualityAssets(assets) {
  return isLowQuality() ? [] : assets;
}
