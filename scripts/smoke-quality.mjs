import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const webgl = process.argv.includes('--webgl');
const output = await mkdtemp(join(tmpdir(), 'quality-browser-'));
process.env.ULBRIS_DATA_DIR = join(output, 'data');
const app = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
await app.listen();
const origin = `http://127.0.0.1:${app.httpServer.address().port}`;
const debugPort = webgl ? 9279 : 9278;
const browser = spawn(process.env.EDGE_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', [
  '--headless=new', '--no-first-run',
  ...(webgl ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu']),
  `--remote-debugging-port=${debugPort}`, `--user-data-dir=${join(output, 'profile')}`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
let socket;
const errors = [];
try {
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()).find(p => p.type === 'page'); } catch {}
    if (!page) await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(page, 'Edge started');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let serial = 0;
  const pending = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    if (!message.id) return;
    const callback = pending.get(message.id);
    if (!callback) return;
    pending.delete(message.id); clearTimeout(callback.timer);
    message.error ? callback.reject(message.error) : callback.resolve(message.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timed out: ${method}`)); }, 40000);
    pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const wait = async expression => {
    for (let i = 0; i < 400; i++) {
      if (await evaluate(expression).catch(() => false)) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.fail(`Timed out: ${expression}`);
  };
  const click = async selector => {
    const point = await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)});b.scrollIntoView({block:'nearest'});
      const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
  };
  const shot = async name => {
    const result = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(output, `${name}.png`), Buffer.from(result.data, 'base64'));
  };
  const initialize = async () => {
    await wait(`!window.beforeQualityReload&&Boolean(document.querySelector('canvas'))`);
    await wait(`(async()=>{window.game=(await import('/src/main.js')).default;return game.scene.isActive('MenuScene');})()`);
    await evaluate(`(async()=>{
      window.quality=await import('/src/config/quality.js');
      window.themeSettings=await import('/src/config/theme.js');
      window.Session=(await import('/src/systems/ShoppingSession.js')).default;
      const assets=await import('/src/data/sceneAssets.js');
      window.artworkKeys=[...assets.menuAssets,...assets.itemAssets,...assets.selectionAssets,...assets.battleAssets]
        .flatMap(a=>[a.key,a.key+'-gray',a.key+'-burn']);
      window.startScene=async(key,data)=>{
        for(const s of game.scene.getScenes(true))game.scene.stop(s.scene.key);
        game.scene.start(key,data);
        for(let i=0;i<600;i++){
          await new Promise(r=>setTimeout(r,20));
          const s=game.scene.getScene(key);
          if(s.sys.isActive()&&s.assetsReady!==false&&!s.load.isLoading())return;
        }
        throw new Error('Scene failed: '+key);
      };
      window.check=(condition,message)=>{if(!condition)throw new Error(message);};
      window.flatten=objects=>objects.flatMap(o=>[o,...(o.list?flatten(o.list):[])]);
    })()`);
  };
  const metrics = () => evaluate(`(()=>{
    const resources=performance.getEntriesByType('resource').filter(r=>r.name.includes('/assets/')&&['.png','.webp'].some(ext=>new URL(r.name).pathname.endsWith(ext)));
    const keys=game.textures.getTextureKeys();
    return {renderer:game.renderer.gl?'WebGL':'Canvas',quality:quality.getQuality(),imageRequests:resources.length,
      imageBytes:resources.reduce((sum,r)=>sum+r.decodedBodySize,0),textureCount:keys.length,
      artworkTextures:keys.filter(key=>artworkKeys.includes(key)).length,
      textureBytes:keys.reduce((sum,key)=>sum+game.textures.get(key).source.reduce((s,source)=>s+source.width*source.height*4,0),0)};
  })()`);
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    if(!sessionStorage.getItem('quality-smoke-seeded')){
      localStorage.setItem('ulbris-graphics-quality','low');sessionStorage.setItem('quality-smoke-seeded','1');
    }
    let namespace;
    Object.defineProperty(globalThis,'Phaser',{configurable:true,get:()=>namespace,set:value=>{
      namespace=value;const Game=value.Game;value.Game=class extends Game{constructor(config){super({...config,type:${webgl ? 2 : 1}});}};
    }});
  ` });
  await send('Page.navigate', { url: origin }); await initialize();
  const low = await metrics();
  assert.equal(low.renderer, webgl ? 'WebGL' : 'Canvas');
  assert.equal(low.imageRequests, 0, 'Cold start in low quality downloads no raster artwork');
  assert.equal(low.artworkTextures, 0, 'Low quality creates no artwork textures');
  assert.equal(await evaluate('game.loop.fpsLimit'), 30);
  await click('.settings-button'); await click('#settings-tab-graphics');
  assert.equal(await evaluate('document.querySelector("[name=graphics-quality][value=low]").checked'), true);
  await shot('settings-low');
  await click('.settings-dialog .account-primary');

  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 900 });
    for (const mode of ['dark', 'light']) {
      await evaluate(`themeSettings.setThemeMode('${mode}');void startScene('CharacterSelectScene');`);
      await wait(`game.scene.isActive('CharacterSelectScene')&&game.scene.getScene('CharacterSelectScene').assetsReady`);
      assert.equal(await evaluate(`flatten(game.scene.getScene('CharacterSelectScene').children.list).filter(o=>['Image','Sprite'].includes(o.type)).length`), 0);
      await shot(`selection-low-${mode}-${width}`);
      await evaluate(`(async()=>{
        window.session=new Session({classId:'arthur',opponentSeed:7});
        session.offers[0]={id:'sword',sold:false,locked:false};
        session.offers[1]={id:'refined-iron',sold:false,locked:false};
        check(!session.buy('sword'),'buy sword');check(!session.buy('refined-iron'),'buy iron');
        check(!session.board.move('item','sword',0,0),'place sword');
        check(!session.board.move('item','refined-iron',1,1),'place iron');
        await startScene('ShopScene',{session});
        const shop=game.scene.getScene('ShopScene');
        check(shop.boardView.views.every(v=>!v.art),'board uses blocks');
        check(!session.getCompletionError(),'formation can fight');
        check(flatten(shop.children.list).every(o=>!o.getData?.('itemArtId')),'no item art in shop');
      })()`);
      await shot(`shop-low-${mode}-${width}`);
      await evaluate(`(async()=>{
        const {openItemInfo}=await import('/src/utils/openItemInfo.js');
        openItemInfo(game.scene.getScene('ShopScene'),session.board.items[0]);
      })()`);
      await wait(`game.scene.isActive('ItemInfoScene')&&Boolean(game.scene.getScene('ItemInfoScene').nameText)`);
      assert.equal(await evaluate(`flatten(game.scene.getScene('ItemInfoScene').children.list).some(o=>o.getData?.('itemArtId'))`), false);
      await shot(`item-low-${mode}-${width}`);
      await evaluate(`game.scene.getScene('ItemInfoScene').close();void startScene('ItemCatalogScene');`);
      await wait(`game.scene.isActive('ItemCatalogScene')&&game.scene.getScene('ItemCatalogScene').assetsReady`);
      await shot(`catalog-low-${mode}-${width}`);
      await evaluate(`void startScene('BattleScene',{session})`);
      await wait(`game.scene.isActive('BattleScene')&&Boolean(game.scene.getScene('BattleScene').combat)`);
      await shot(`battle-low-${mode}-${width}`);
      const fight = await evaluate(`(async()=>{
        const b=game.scene.getScene('BattleScene');
        const {default:Combat}=await import('/src/systems/Combat.js');
        const {seededRandom}=await import('/src/utils/seededRandom.js');
        clearInterval(b.backgroundTimer);b.backgroundTimer=null;
        const expected=new Combat(b.board,b.opponent.board,{random:seededRandom(42)});expected.advance(180000);
        b.combat=new Combat(b.board,b.opponent.board,{random:seededRandom(42)});
        b.battleSpeed=5;b.syncBattleSpeed();b.battleClock={tick:()=>1000/30*5};
        let hudUpdates=0;const refresh=b.refreshCombat.bind(b);b.refreshCombat=()=>{hudUpdates++;refresh();};
        for(let i=0;i<20000&&!b.combat.result;i++)b.advanceBattle(true);
        check(b.combat.result===expected.result&&b.combat.elapsedMs===expected.elapsedMs,'same result and combat duration');
        check(JSON.stringify(b.combat.fighters)===JSON.stringify(expected.fighters),'same damage, stamina, effects and rolls');
        check(b.characters.player.lowDetail&&!b.characters.player.attackSprite,'static fighter without sprites');
        check(b.backpacks.player.itemViews.every(v=>!v.art&&!v.colorFill&&!v.extraFlash),'no art or per-item animation layers');
        check(game.scene.getScene('BattleScene').tweens.getTweens().length===0,'no decorative tweens');
        check(session.round===2&&session.pendingFusions===null&&session.board.items[0].catalogId==='iron-sword','fusion and progression work');
        const gold=session.gold;b.advanceBattle(true);check(session.gold===gold,'result applied once');
        check(b.nextBattleButton.visible&&b.returnButton.visible,'result choices remain available');
        return {result:b.combat.result,elapsedMs:b.combat.elapsedMs,hudUpdates};
      })()`);
      assert.ok(fight.hudUpdates < fight.elapsedMs / 5 / 1000 * 12 + 3, 'Low quality limits HUD updates');
      await shot(`result-low-${mode}-${width}`);
      await evaluate(`game.scene.getScene('BattleScene').startNextBattle()`);
      await wait(`game.scene.getScene('BattleScene').battleRound===2&&!game.scene.getScene('BattleScene').combat.result`);
    }
  }
  assert.equal((await metrics()).imageRequests, 0, 'Selection, shop, catalog, item info and battle still download no raster artwork');
  await evaluate(`void startScene('MenuScene')`); await wait(`game.scene.isActive('MenuScene')`);
  await click('.settings-button'); await click('#settings-tab-graphics'); await click('[name=graphics-quality][value=normal]');
  assert.equal(await evaluate('game.loop.fpsLimit'), 60, 'Normal quality restores render limit immediately');
  await click('.settings-dialog .account-primary');
  await evaluate('window.beforeQualityReload=true');
  await send('Page.reload'); await initialize();
  const normal = await metrics();
  assert.ok(normal.imageBytes > 0 && normal.textureBytes > 0, 'Normal quality loads the full artwork again');
  assert.equal(normal.quality, 'normal', 'Quality preference survives reload');
  await evaluate(`(async()=>{
    const s=new Session({classId:'arthur'});
    s.offers[0]={id:'sword',sold:false,locked:false};
    s.buy('sword');s.board.move('item','sword',0,0);
    await startScene('ShopScene',{session:s});
    check(game.scene.getScene('ShopScene').boardView.views.some(v=>v.art),'normal quality restores item images');
    await startScene('BattleScene',{session:s});
    check(Boolean(game.scene.getScene('BattleScene').characters.player.attackSprite),'normal quality restores animated fighters');
    await startScene('MenuScene');
  })()`);
  await click('.settings-button'); await click('#settings-tab-graphics'); await click('[name=graphics-quality][value=low]');
  assert.equal((await metrics()).artworkTextures, 0, 'Switching back to low releases loaded artwork textures');
  assert.equal(await evaluate('game.anims.exists("arthur-attack-normal")'), false);
  await evaluate(`document.querySelector('[name=graphics-quality][value=normal]').click();
    document.querySelector('[name=graphics-quality][value=low]').click();`);
  await wait(`!game.scene.getScene('MenuScene').load.isLoading()`);
  assert.equal((await metrics()).artworkTextures, 0, 'A late normal-mode logo download cannot keep artwork in low quality');
  await click('.settings-dialog .account-primary');
  await evaluate('window.beforeQualityReload=true');
  await send('Page.reload'); await initialize();
  assert.equal((await metrics()).imageRequests, 0, 'Saved low quality skips artwork after reload');
  assert.deepEqual(errors, [], 'No browser runtime errors');
  await writeFile(join(output, 'report.json'), JSON.stringify({ low, normal, errors }, null, 2));
  console.log(JSON.stringify({ result: 'passed', low, normal, screenshots: output }));
} finally { socket?.close(); browser.kill(); await app.close(); }
