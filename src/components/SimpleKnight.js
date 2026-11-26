import { theme } from '../config/theme.js';

// One static Graphics object replaces body, sword, attack sprites and effects.
export default function addSimpleKnight(scene, x, y, { height = 208, enemy = false } = {}) {
  const art = scene.add.graphics().setPosition(x, y).setScale(height / 208);
  const armor = enemy ? 0xbc8580 : 0x819d9b;
  art.fillStyle(theme.shadow, 0.35).fillRect(-48, -8, 96, 8);
  art.fillStyle(armor).fillRect(-32, -146, 64, 94).fillRect(-28, -202, 56, 48);
  art.fillStyle(0xd8bb8a).fillRect(-18, -181, 36, 16);
  art.fillStyle(0x3c5056).fillRect(-26, -52, 20, 44).fillRect(6, -52, 20, 44);
  art.fillStyle(0x536c73).fillRect(enemy ? 28 : -55, -134, 28, 58);
  art.fillStyle(0xc6d2d5).fillRect(enemy ? -46 : 38, -155, 8, 74);
  art.fillStyle(0xa38753).fillRect(enemy ? -54 : 30, -87, 24, 6);
  return art;
}
