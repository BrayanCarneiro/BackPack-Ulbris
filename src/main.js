import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig.js';
import './styles.css';
import './ui/light-theme.css';
import { applyQualityToGame, subscribeQuality } from './config/quality.js';
import { releaseDetailedTextures } from './utils/qualityAssets.js';

const game = new Phaser.Game(gameConfig);
const unsubscribeQuality = subscribeQuality(() => {
  applyQualityToGame(game);
  releaseDetailedTextures(game);
});
game.events.once('destroy', unsubscribeQuality);
export default game;

// Vite can replace this module during development without leaving another canvas.
if (import.meta.hot) {
  import.meta.hot.dispose(() => { game.loop.wake(); game.destroy(true); });
}
