// Run with Vite running: node scripts/smoke-spear-art.mjs [--png]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const output = await mkdtemp(join(tmpdir(), 'item-art-test-'));
const browser = spawn(process.env.EDGE_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=9244',
  `--user-data-dir=${join(output, 'profile')}`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
let socket;
try {
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    try { page = (await (await fetch('http://127.0.0.1:9244/json/list')).json()).find(entry => entry.type === 'page'); } catch {}
    if (!page) await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(page, 'Edge started');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let serial = 0;
  const pending = new Map();
  const errors = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    if (message.id) {
      const callback = pending.get(message.id);
      pending.delete(message.id);
      message.error ? callback.reject(message.error) : callback.resolve(message.result);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++serial;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    assert.ok(!result.exceptionDetails, JSON.stringify({evaluation:result.exceptionDetails,errors}));
    return result.result.value;
  };
  const waitFor = async expression => {
    for (let i = 0; i < 40; i++) {
      if (await evaluate(expression)) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.fail(`Timed out waiting for ${expression}`);
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  if (process.argv.includes('--png')) { await send('Network.enable'); await send('Network.setBlockedURLs', { urls: ['*assets/atlases/*.webp'] }); }
  await send('Page.navigate', { url: 'http://127.0.0.1:5173/' });
  for (let i = 0; i < 100; i++) {
    if (await evaluate('Boolean(document.querySelector("canvas"))')) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  await evaluate(`(async () => {
    window.artGame = (await import(document.querySelector('script[src*="/src/main.js"]').src)).default;
    if (document.querySelectorAll('canvas').length !== 1) throw new Error('Expected one game canvas');
    window.frame = async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); };
    while (!artGame.scene.isActive('MenuScene')) await frame();
    window.start = async (key, data) => {
      for (const scene of artGame.scene.getScenes(true)) artGame.scene.stop(scene.scene.key);
      artGame.scene.start(key, data);
      const started = performance.now();
      while (!artGame.scene.isActive(key) || artGame.scene.getScene(key).assetsReady === false) {
        if (performance.now() - started > 20000) throw new Error('Timed out loading ' + key);
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      await frame();
    };
    await start('ShopScene');
    window.shop = artGame.scene.getScene('ShopScene'); window.artSession = shop.session;
  })()`);
  await evaluate(`(() => {
    artSession.offers[0] = { id: 'spear', sold: false, locked: false };
    shop.refreshStock();
  })()`);
  assert.equal(await evaluate("shop.offersLayer.list.some(card => card.art?.getData('itemArtId') === 'spear')"), true, 'Shop offer displays spear art');
  await evaluate(`(() => {
    const error = artSession.buy('spear'); if (error) throw new Error(error);
    shop.boardView.refresh();
  })()`);
  assert.equal(await evaluate("shop.boardView.views.some(view => view.piece.catalogId === 'spear' && view.art)"), true, 'Spear art appears in reserve');
  await evaluate(`(async () => {
    const { rotateFootprint } = await import('/src/utils/rotation.js');
    const spear = artSession.board.items.find(item => item.catalogId === 'spear');
    for (let turn = 0; turn < 4; turn++) {
      shop.boardView.refresh();
      const view = shop.boardView.views.find(view => view.piece.id === spear.id);
      const bounds = view.art.getBounds();
      if (bounds.width > spear.width * shop.boardView.layout.cellSize * view.object.scaleX + 1
        || bounds.height > spear.height * shop.boardView.layout.cellSize * view.object.scaleY + 1
        || (view.art.angle + 360) % 360 !== (spear.rotation ?? 0)) throw new Error('Spear art does not fit rotated footprint');
      Object.assign(spear, rotateFootprint(spear, 1));
    }
    const error = artSession.board.move('item', spear.id, 0, 0); if (error) throw new Error(error);
    shop.boardView.refresh();
    shop.refreshStock();
  })()`);
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 900 });
    await new Promise(resolve => setTimeout(resolve, 200));
    await evaluate('frame()');
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(output, `spear-shop-${width}.png`), Buffer.from(shot.data, 'base64'));
  }
  await evaluate("start('BattleScene', { session: artSession })");
  assert.equal(await evaluate("artGame.scene.getScene('BattleScene').backpacks.player.itemViews.some(view => view.art?.getData('itemArtId') === 'spear')"), true, 'Battle displays spear art');
  await evaluate("start('ItemCatalogScene')");
  await evaluate(`(() => {
    const catalog = artGame.scene.getScene('ItemCatalogScene');
    catalog.typeFilter = 'weapon'; catalog.rarityFilter = 'rare'; catalog.renderCatalog();
    const index = catalog.filteredItems.findIndex(item => item.id === 'spear');
    if (index < 0) throw new Error('Spear missing from rare weapons');
    catalog.page = Math.floor(index / 12); catalog.renderCatalog();
  })()`);
  assert.equal(await evaluate("artGame.scene.getScene('ItemCatalogScene').children.list.some(child => child.getData?.('itemArtId') === 'spear')"), true, 'Rare weapon filter displays spear art');
  await evaluate("start('ItemInfoScene', { item: artSession.board.items.find(item => item.catalogId === 'spear'), sourceKey: 'ItemCatalogScene' })");
  assert.equal(await evaluate("artGame.scene.getScene('ItemInfoScene').children.list.some(child => child.getData?.('itemArtId') === 'spear')"), true, 'Item details display spear art');
  assert.equal(errors.length, 0, JSON.stringify(errors));
  console.log(JSON.stringify({ result: 'passed', item: 'spear', pngFallback: process.argv.includes('--png'), screenshots: output }));
} finally { socket?.close(); browser.kill(); }
