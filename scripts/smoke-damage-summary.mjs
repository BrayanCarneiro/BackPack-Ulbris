// Temporary database and browser profile; does not change the player's account.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const output = await mkdtemp(join(tmpdir(), 'damage-summary-'));
process.env.ULBRIS_DATA_DIR = join(output, 'data');
const app = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
await app.listen();
const browser = spawn(process.env.EDGE_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=9279', `--user-data-dir=${join(output, 'profile')}`, 'about:blank'],
  { windowsHide: true, stdio: 'ignore' });
let socket;
try {
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    try { page = (await (await fetch('http://127.0.0.1:9279/json/list')).json()).find(row => row.url === 'about:blank'); } catch {}
    if (!page) await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(page, 'Edge started');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let serial = 0;
  const pending = new Map(), errors = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    if (!message.id) return;
    const callback = pending.get(message.id); pending.delete(message.id);
    message.error ? callback.reject(message.error) : callback.resolve(message.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++serial; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    assert.ok(!response.exceptionDetails, JSON.stringify(response.exceptionDetails));
    return response.result.value;
  };
  const wait = async expression => {
    for (let i = 0; i < 200; i++) {
      if (await evaluate(expression).catch(() => false)) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.fail(expression);
  };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: `http://127.0.0.1:${app.httpServer.address().port}` });
  await wait('Boolean(document.querySelector("canvas"))');
  await evaluate(`(async()=>{window.game=(await import('/src/main.js')).default;})()`);
  await wait('game.scene.isActive("MenuScene")');
  const statistics = await evaluate(`(async()=>{
    const {default:Session}=await import('/src/systems/ShoppingSession.js');
    const {default:Combat}=await import('/src/systems/Combat.js');
    const {encodeRun,decodeRun}=await import('/src/systems/runCodec.js');
    const session=new Session({classId:'arthur'});
    session.offers=['sword','sword','shield','potion','potion','potion'].map(id=>({id,sold:false,locked:false}));
    session.buy('sword',0);session.buy('sword',1);session.buy('shield',2);
    session.board.move('item','sword',0,0);session.board.move('item','sword#2',1,0);session.board.move('item','shield',2,0);
    for(let i=0;i<10;i++) {
      const combat=new Combat(session.board,{bags:[],items:[{id:'sword',x:0,y:0}]},{random:()=>0.5});
      combat.advance(180000);
      if(combat.result!=='victory') throw new Error('Expected victory');
      session.beginBattle();session.finishBattle(combat.result,combat.statistics.player);
    }
    window.victorySession=decodeRun(encodeRun(session,'victory')).session;
    for(const scene of game.scene.getScenes(true))game.scene.stop(scene.scene.key);
    game.scene.start('VictoryChoiceScene',{session:victorySession});
    return victorySession.damageStats;
  })()`);
  assert.ok(statistics.damageReceived > 0);
  assert.ok(statistics.maxHitDamage > 0);
  for (const [width,height] of [[1440,900],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 900 });
    await evaluate('new Promise(resolve=>setTimeout(resolve,250))');
    for (const sceneName of ['VictoryChoiceScene', 'RunEndScene']) {
      await evaluate(`(()=>{for(const scene of game.scene.getScenes(true))game.scene.stop(scene.scene.key);game.scene.start('${sceneName}',{session:victorySession});})()`);
      await wait(`Boolean(game.scene.getScene('${sceneName}').damageSummaryText?.active)`);
      await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
      const labels = await evaluate(`(()=>{const scene=game.scene.getScene('${sceneName}');return {text:scene.damageSummaryText.text,note:scene.damageSummaryNote.text,overlap:scene.damageSummaryNote.getBounds().bottom >= (scene.continueButton??scene.winningBackpackButton).getBounds().top};})()`);
      assert.match(labels.text, /Maior dano causado em um golpe:/);
      assert.match(labels.text, /Total de dano recebido:/);
      assert.match(labels.note, /Nesta jornada/);
      assert.equal(labels.overlap, false, 'Damage summary fits above the actions');
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      await writeFile(join(output, `${sceneName}-${width}.png`), Buffer.from(shot.data, 'base64'));
    }
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ result: 'passed', statistics, screenshots: output }));
} finally { socket?.close(); browser.kill(); await app.close(); }
