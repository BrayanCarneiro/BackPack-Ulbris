import { menuAssets, itemAssets, selectionAssets, battleAssets } from '../data/sceneAssets.js';
import { isLowQuality } from '../config/quality.js';
import { arthurAttacks } from '../data/arthurAnimations.js';

export function releaseDetailedTextures(game) {
  if (!isLowQuality()) return;
  // Quality controls live in the menus. Never remove textures from a live fight.
  if (game.scene.getScenes(true).some(scene => !['MenuScene', 'LobbyScene'].includes(scene.scene.key))) return;
  for (const attack of Object.values(arthurAttacks)) game.anims.remove(attack.key);
  for (const { key } of [...menuAssets, ...itemAssets, ...selectionAssets, ...battleAssets]) {
    for (const name of [key, `${key}-gray`, `${key}-burn`]) {
      if (game.textures.exists(name)) game.textures.remove(name);
    }
  }
}
