import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from '@playwright/test';
import { SAVE_KEY as adventureKey, freshState as newAdventure, SAMPLES as adventureSamples } from '../exhibition-core.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outputDir = path.join(root, 'screenshots');
const outputFile = path.join(outputDir, 'mobile-preview.html');
const host = '127.0.0.1';
const port = Number(process.env.PORT || 9321);
const baseURL = `http://${host}:${port}`;
// Private test coordinates stay outside version control; public campus fallback for other checkouts.
let testLocation={lat:35.0325428,lng:135.7240146};
try {
  const point=JSON.parse(await fs.readFile(path.join(root,'test-location.local.json'),'utf8'));
  if(Number.isFinite(point.lat)&&Number.isFinite(point.lng)&&Math.abs(point.lat)<=90&&Math.abs(point.lng)<=180)testLocation={lat:point.lat,lng:point.lng};
}catch {}

const routes = [
  { path: '/exhibition.html', title: '日语展出版 · 冒险开场', readySelector: '[data-action="start"]', adventurePreview:'intro' },
  { path: '/exhibition.html', title: '日语展出版 · ポコ介绍照片的力量', readySelector: '.opening-dialogue', adventurePreview:'opening' },
  { path: '/exhibition.html', title: '日语展出版 · 初始3件道具', readySelector: '[data-action="depart"]', adventurePreview:'prep' },
  { path: '/exhibition.html', title: '日语展出版 · 遗迹与行动组合', readySelector: '.scene-art', adventurePreview:'play' },
  { path: '/', title: '首次进入 · 拍照、音效与定位授权', readySelector: '#courier-dialog.before-play[open]', beforePlay:true, locationPermission:'prompt' },
  { path: '/?test=before-play&preview=research', title: '研究记录 · 自愿同意与隐私说明', readySelector: '#research-consent', researchNotice:true, locationPermission:'prompt' },
  { path: '/?test=before-play', title: '未授权定位 · 自动使用OIC校园中心', readySelector: '[data-location-state][data-state="fallback"]', locationPermission:'denied', locationHelp:true },
  { path: '/?test=welcome', title: '言葉ハンター · 认识波可', readySelector: '.courier-story' },
  { path: '/?test=reply', title: '开场演出 · 拿出信纸准备写信', readySelector: '[data-opening-beat="reply"]' },
  { path: '/?test=missing-pen', title: '找不到笔 · 波可的困惑表情', readySelector: '[data-expression="confused"]' },
  { path: '/?test=pen-thanks', title: '笔已送达 · 波可开心道谢', readySelector: '[data-opening-beat="thanks"]' },
  { path: '/?preview=pen', title: '波可的对话 · 拍笔送到游戏世界', readySelector: '.courier-story', penDialogue: true },
  { path: '/?test=letter', title: '写信页直达 · 本地测试', readySelector: '.reply-letter' },
  { path: '/?test=letter&preview=restart', title: '旅途手帐 · 固定的重新开始入口', readySelector: '.reply-letter', restartPreview:true },
  { path: '/?test=letter&preview=sample', title: '无相机也能练习 · 明确标注示例', readySelector: '.reply-letter', samplePreview:true },
  { path: '/?test=letter&preview=mismatch', title: '拍摄不匹配 · 照片预览与重新拍摄', readySelector: '[data-letter-slot="food"]', photoMismatch: true },
  { path: '/?test=letter&preview=word', title: '词语特写 · 照片与日语单词卡', readySelector: '[data-letter-slot="food"]', wordReward: true },
  { path: '/?test=drink', title: '任选测试起点 · 午休饮品', readySelector: '[data-letter-beat="drink"]' },
  { path: '/?test=sent', title: '委托完成 · 拍摄卡片与完整信件', readySelector: '.letter-completion' },
  { path: '/?test=sent&preview=poco', title: '波可的感谢 · 角色头像与漫画对话', readySelector: '.completion-poco', completionDialogue: true },
  { path: '/?preview=letter-delivery', title: '词语送达 · 盖章与下一段展开', readySelector: '.courier-story', letterWriting: true, letterDelivery: true },
  { path: '/?preview=letter-second', title: '逐段写信 · 第二个问题', readySelector: '.courier-story', letterWriting: true, letterSecond: true },
  { path: '/?test=departure', title: '准备送信 · 波可收好信封', readySelector: '.journey-departure-stage' },
  { path: '/?test=route', title: '原地体验 · 地图与可收起的详情', readySelector: '.courier-map-explore .courier-sheet-toggle' },
  { path: '/?test=nearby', title: '默认测试位置 · 附近探索（模拟定位）', readySelector: '.courier-map-explore .courier-sheet-toggle', nearbyCity:true },
  { path: '/?test=nearby&preview=open', title: '探索详情 · 上拉面板与固定按钮', readySelector: '.courier-map-explore .courier-sheet-toggle', nearbyCity:true, sheetOpen:true },
  { path: '/?test=nearby&preview=guide', title: '先去便利店 · 波可引导与目标对焦', readySelector: '.courier-map-explore .courier-sheet-toggle', nearbyCity:true, mapGuide:true },
  { path: '/?test=shop-arrival', title: '便利店相遇 · 米娜登场', readySelector: '.journey-shop-stage' },
  { path: '/?test=shop', title: '便利店委托 · 自由挑选旅途食物', readySelector: '.journey-quest-ticket' },
  { path: '/?test=shop-receipt', title: '补给特写 · 等待装进邮包', readySelector: '.journey-item-card' },
  { path: '/?test=shop-receipt&preview=packed', title: '补给完成 · 邮包与地点邮戳', readySelector: '.journey-item-card', supplyPacked: true },
  { path: '/?test=park', title: '送信途中 · 公园风景', readySelector: '.journey-quest-ticket', courierPark: true },
  { path: '/?test=ending', title: '旅程完成 · 照片单词本', readySelector: '.journey-ending .wordbook' },
  { path: '/?test=mailbox', title: '七日邮局 · 新来信与每日进度', readySelector: '.week-mail-list' },
  { path: '/?test=day2', title: '第2天 · 收到朋友的回信', readySelector: '.week-letter' },
  { path: '/?test=day2&preview=bridge', title: '第2天 · 小桥坏了，寻找能送来的东西', readySelector: '.week-letter', bridgePreview:'seek' },
  { path: '/?test=day2&preview=pen-bridge', title: '第2天 · 拍来的笔变成窄桥', readySelector: '.week-letter', bridgePreview:'pen' },
  { path: '/?test=day2&preview=leaf-boat', title: '第2天 · 拍来的叶子变成小船', readySelector: '.week-letter', bridgePreview:'leaf' },
  { path: '/?test=day6&preview=field-map', title: '第6天 · 当前位置与车站目标', readySelector: '.field-letter', fieldPreview:0, fieldLocate:true },
  { path: '/?test=day3&preview=position', title: '第3天 · 把照片物品放到指定位置', readySelector: '.field-letter', fieldPreview:2 },
  { path: '/?test=day7&preview=compose', title: '第7天 · 用照片和日语写一周回信', readySelector: '.field-letter', fieldPreview:7 },
  { path: '/?test=ending&preview=wordbook', title: '照片单词本 · 全部收集与读音', readySelector: '.journey-ending .wordbook', wordbook: true },
  { path: '/cleaner.html', title: 'Data Cleaner', readySelector: '.container' }
];

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.geojson': 'application/geo+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function createStaticServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, baseURL);
    let filePath = decodeURIComponent(url.pathname);
    if (filePath === '/' || filePath === '') filePath = '/index.html';

    const target = path.normalize(path.join(root, filePath));
    if (!target.startsWith(root)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.readFile(target)
      .then(data => {
        res.writeHead(200, {
          'Content-Type': contentTypes[path.extname(target).toLowerCase()] || 'application/octet-stream',
          'Cache-Control': 'no-store'
        });
        res.end(data);
      })
      .catch(() => {
        res.writeHead(404);
        res.end('Not found');
      });
  });
}

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
}

function close(server) {
  server.closeAllConnections?.();
  return new Promise(resolve => server.close(resolve));
}

async function installOfflineLeafletStubs(page) {
  await page.route('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', route => {
    route.fulfill({ status: 200, contentType: 'text/css', body: '' });
  });

  await page.route('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', route => {
    route.fulfill({
      status: 200,
      contentType: 'text/javascript',
      body: `
        window.L = {
          map: () => ({
            setView() { return this; },
            invalidateSize() { return this; },
            on() { return this; },
            addLayer() { return this; },
            removeLayer() { return this; },
            hasLayer() { return false; },
            createPane() { return this; },
            getPane() { return { style: {} }; },
            setMaxBounds() { return this; },
            getZoom() { return 17; },
            latLngToContainerPoint() { return { x: 200, y: 360 }; }
          }),
          tileLayer: () => ({ addTo() { return this; } }),
          layerGroup: () => ({ addTo() { return this; }, clearLayers() {}, addLayer() {}, eachLayer() {} }),
          marker: () => ({ addTo() { return this; }, bindPopup() { return this; }, openPopup() {}, setIcon() {}, off() {}, on() {} }),
          circle: () => ({ addTo() { return this; }, setStyle() {}, bindTooltip() { return this; } }),
          polygon: () => ({ addTo() { return this; }, setStyle() {}, bindTooltip() { return this; } }),
          polyline: () => ({ addTo() { return this; }, setStyle() {} }),
          divIcon: options => options,
          latLng: (lat, lng) => ({
            lat,
            lng,
            distanceTo(other) {
              const point = Array.isArray(other) ? { lat: other[0], lng: other[1] } : other;
              const dx = (Number(lat) - Number(point.lat)) * 111320;
              const dy = (Number(lng) - Number(point.lng)) * 111320;
              return Math.sqrt(dx * dx + dy * dy);
            }
          }),
          latLngBounds: (...bounds) => ({ bounds })
        };
      `
    });
  });
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function renderGallery(captures) {
  const generatedAt = new Date().toLocaleString('zh-CN', {
    hour12: false,
    timeZone: 'Asia/Tokyo'
  });

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mobile Preview Gallery</title>
  <style>
    :root { color-scheme: light; --ink: #172023; --muted: #66777c; --line: rgba(23,32,35,.12); --panel: #fff; --bg: #eef3f2; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; background: var(--bg); color: var(--ink); font-family: Arial, "Microsoft YaHei", sans-serif; }
    header { padding: 24px clamp(16px, 4vw, 42px) 10px; }
    h1 { margin: 0 0 6px; font-size: clamp(24px, 4vw, 38px); letter-spacing: 0; }
    .meta { color: var(--muted); font-size: 14px; font-weight: 700; }
    main { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 24px; padding: 18px clamp(16px, 4vw, 42px) 42px; align-items: start; }
    article { overflow: hidden; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); box-shadow: 0 12px 34px rgba(23,32,35,.1); }
    .card-head { display: flex; justify-content: space-between; gap: 12px; padding: 14px 16px; border-bottom: 1px solid var(--line); }
    h2 { margin: 0; font-size: 17px; }
    code { color: var(--muted); font-size: 13px; font-weight: 800; }
    img { display: block; width: 100%; height: auto; background: #071214; }
  </style>
</head>
<body>
  <header>
    <h1>Mobile Preview Gallery</h1>
    <div class="meta">Generated at ${escapeHtml(generatedAt)} / iPhone 13 / ${captures.length} routes</div>
  </header>
  <main>
    ${captures.map(capture => `
      <article>
        <div class="card-head">
          <h2>${escapeHtml(capture.title)}</h2>
          <code>${escapeHtml(capture.path)}</code>
        </div>
        <img src="data:image/png;base64,${capture.base64}" alt="${escapeHtml(capture.title)} mobile screenshot">
      </article>
    `).join('')}
  </main>
</body>
</html>`;
}

function openFile(filePath) {
  if (process.env.CI) return;
  const resolved = path.resolve(filePath);
  const command = process.platform === 'win32'
    ? 'cmd'
    : process.platform === 'darwin'
      ? 'open'
      : 'xdg-open';
  const args = process.platform === 'win32'
    ? ['/c', 'start', '', resolved]
    : [resolved];

  const child = spawn(command, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: true
  });
  child.unref();
}
async function captureRoute(context, route) {
  const page = await context.newPage();
  if(route.adventurePreview){
    const saved=newAdventure();saved.phase=route.adventurePreview==='opening'?'intro':route.adventurePreview;
    if(route.adventurePreview==='opening')saved.openingStep=2;
    if(saved.phase!=='intro'){saved.prepared=3;saved.shots=saved.phase==='play'?1:0;saved.bag=adventureSamples.slice(0,3).map((s,i)=>({...s,id:'preview-item-'+i,sample:true}));}
    if(saved.phase==='play')saved.stage=0;
    await page.addInitScript(({key,saved})=>localStorage.setItem(key,JSON.stringify(saved)),{key:adventureKey,saved});
  }
  await installOfflineLeafletStubs(page);
  if(route.nearbyCity)await page.route('**/test-location.local.json',request=>request.fulfill({status:200,contentType:'application/json',body:JSON.stringify(testLocation)}));
  if(route.locationPermission)await page.addInitScript(value=>{
    navigator.permissions.query=async()=>({state:value,onchange:null});
  },route.locationPermission);
  if (route.letterWriting || route.wordReward || route.photoMismatch) {
    const words={pen:['ペン','ぺん'],food:['パン','ぱん'],cute:['花','はな'],drink:['お茶','おちゃ']};
    await page.route('**/api/gemini',requestRoute=>{
      const key=requestRoute.request().postDataJSON().contents[0].parts[0].text.match(/Current task key: (\w+)/)[1];
      const [word,kana]=words[key];
      return requestRoute.fulfill({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({match:!route.photoMismatch,object:key,word,kana})}]}}]})});
    });
  }
  await page.goto(`${baseURL}${route.path}`, { waitUntil: 'domcontentloaded' });
  await page.locator(route.readySelector).waitFor({ state: 'visible', timeout: 15000 });
  if(route.adventurePreview==='opening')await page.locator('.opening-photo img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  if(route.adventurePreview==='play'){
    await page.locator('[data-action="target"][data-id="tablet"]').click();
    await page.locator('[data-action="verb"][data-verb="調べる"]').click();
    await page.locator('[data-action="item"]').first().click();
  }
  if(route.weekExplore)await page.locator('[data-week="explore"]').click();
  if(route.freeLocate){await page.locator('[data-free="locate"]').click();await page.waitForFunction(()=>document.querySelector('.free-map-empty')===null);await page.locator('[data-free="list"]').first().click();await page.locator('[data-free="select"]').first().click();}
  if(route.bridgePreview){
    await page.locator('[data-week="start"]').click();
    if(route.bridgePreview!=='seek'){
      await page.locator('[data-bridge="samples"]').click();
      await page.locator(`[data-bridge="sample-${route.bridgePreview}"]`).click();
      await page.locator('[data-bridge="send"]').click();
      await page.locator('.bridge-object img').evaluate(img=>img.decode());
    }
  }
  if(route.fieldPreview!==undefined){
    await page.locator('[data-week="start"]').click();
    if(route.fieldLocate){await page.locator('[data-field="locate"]').click();await page.locator('.field-place-options').waitFor();}
    const day=Number(route.path.match(/test=day(\d)/)[1]);const tasks=await page.evaluate(day=>SemanticMap.fieldStories[day].tasks,day);
    for(let n=0;n<route.fieldPreview;n++){
      const task=tasks[n];
      if(task.kind==='map')await page.locator('[data-field="local-scene"]').click();
      else if(task.kind==='photo'){await page.locator('[data-field="sample"]').click();await page.locator('[data-field="use-sample"]').click();await page.locator('[data-field="next"]').click();}
      else if(task.kind==='place'){await page.locator('[data-field="zone"][data-zone="'+(task.where==='next'?'right':task.where)+'"]').click();await page.locator('[data-field="check"]').click();await page.locator('[data-field="next"]').click();}
      else if(task.kind==='talk'){await page.locator('[data-field="talk"][data-choice="'+task.answer+'"]').click();await page.locator('[data-field="check"]').click();await page.locator('[data-field="next"]').click();}
      else if(task.kind==='phrase'){for(let i=task.tokens.length-1;i>=0;i--)await page.locator('[data-field="token"][data-index="'+i+'"]').click();await page.locator('[data-field="check"]').click();await page.locator('[data-field="next"]').click();}
    }
  }
  if(route.weeklyTask){
    await page.locator('[data-week="start"]').click();
    const day=Number(route.path.match(/test=day(\d)/)[1]);
    const tasks=await page.evaluate(day=>SemanticMap.dailyStories()[day].tasks,day);
    for(let n=0;n<route.weeklyTask;n++){
      const task=tasks[n];
      if(task.kind==='pick')await page.locator(`[data-week="pick-${task.answer}"]`).click();
      else for(let i=task.tokens.length-1;i>=0;i--)await page.locator(`[data-week="token-${i}"]`).click();
      await page.locator('[data-week="check"]').click();await page.locator('[data-week="next"]').click();
    }
  }
  if(route.restartPreview){
    await page.locator('.courier-header [data-action="journal"]').click();
    await page.locator('#courier-dialog-footer [data-action="restart"]').waitFor();
    await page.locator('#courier-dialog-body').evaluate(e=>e.scrollTop=e.scrollHeight);
    const box=await page.locator('#courier-dialog-footer [data-action="restart"]').boundingBox();
    if(!box||box.y<0||box.y+box.height>page.viewportSize().height)throw new Error('Restart button must remain visible');
  }
  if(route.nearbyCity){
    await page.addStyleTag({content:'.courier-test-menu{display:none!important}'});
    if(route.sheetOpen)await page.locator('.courier-sheet-toggle').click();
    if(route.mapGuide)await page.locator('[data-action="map-final"]').click();
  }
  if(route.wordbook){
    await page.locator('.courier-header [data-action="journal"]').click();
    await page.locator('#courier-dialog.wordbook-dialog').waitFor();
    await page.locator('#courier-dialog-body').evaluate(el=>{el.scrollTop=el.scrollHeight;});
    for(const selector of ['#courier-dialog>header [data-action="close"]','#courier-dialog-footer [data-action="close"]']){
      const box=await page.locator(selector).boundingBox();
      if(!box||box.y<0||box.y+box.height>page.viewportSize().height)throw new Error('Wordbook controls are outside the viewport');
    }
    await page.locator('#courier-dialog-body').evaluate(el=>{el.scrollTop=0;});
  }
  if(route.beforePlay){await fs.writeFile(path.join(outputDir,'before-play-mobile.png'),await page.screenshot({animations:'disabled'}));}
  if(route.researchNotice){await page.locator('#courier-dialog-body').evaluate(e=>e.scrollTop=e.scrollHeight);}
  if(route.samplePreview){
    await page.locator('#courier-actions .photo-backups [data-action="sample"]').click();
    await page.locator('[data-action="use-sample"]').click();
    await page.locator('.letter-word-reward .sample-badge').waitFor();
  }
  if(route.locationHelp){
    await page.locator('[data-location-state]').scrollIntoViewIfNeeded();
    await fs.writeFile(path.join(outputDir,'location-help-mobile.png'),await page.screenshot({animations:'disabled'}));
  }
  if(route.supplyPacked){await page.locator('[data-action="pack"]').click();await page.locator('.supply-packed').waitFor();await page.waitForTimeout(1200);}
  if(route.completionDialogue){
    await page.locator('.completion-poco').scrollIntoViewIfNeeded();
    await page.locator('.completion-poco.dialogue-playing').waitFor();
    await page.waitForTimeout(1800);
  }
  if(route.wordReward){
    await page.locator('#courier-file').setInputFiles(path.join(root,'assets/lumi-avatar.png'));
    await page.locator('.letter-word-reward').waitFor();
  }
  if(route.photoMismatch){
    await page.locator('#courier-file').setInputFiles(path.join(root,'assets/lumi-avatar.png'));
    await page.locator('#courier-dialog[open] #courier-dialog-title').filter({hasText:'もう一度'}).waitFor();
    await fs.writeFile(path.join(outputDir,'photo-mismatch-mobile.png'),await page.screenshot({animations:'disabled'}));
  }
  if (route.letterWriting || route.penDialogue) {
    for(let step=0;step<4;step++)await page.locator('[data-letter-action="open"]').click();
    await page.locator('[data-letter-action="photo"]').waitFor();
  }
  if (route.letterWriting) {
    const fixture=path.join(root,'assets/lumi-avatar.png');
    await page.locator('#courier-file').setInputFiles(fixture);
    await page.locator('[data-letter-action="start-writing"]').click();
    await page.locator('[data-letter-slot="food"]').first().waitFor();
    if(route.letterDelivery||route.letterSecond){
      await page.locator('#courier-file').setInputFiles(fixture);
      await page.locator('.letter-word-stamp').waitFor();
      if(route.letterSecond)await page.locator('[data-letter-beat="cute"]').waitFor();
    }
  }
  if(!route.letterDelivery)await page.waitForTimeout(750);

  if (route.courierPark) {
    await page.locator('#courier-story-body').evaluate(el => { el.scrollTop = el.scrollHeight; });
    const photo = await page.locator('[data-action="photo"]').boundingBox();
    if (!photo || photo.y < 0 || photo.y + photo.height > page.viewportSize().height) throw new Error('Courier photo control is outside the viewport');
    await page.locator('#courier-story-body').evaluate(el => { el.scrollTop = 0; });
  }

  if (route.resident) {
    await page.evaluate(() => {
      window.SemanticMap.state.currentLang = 'zh';
      window.SemanticMap.map.openQuestUI({
        rarity: 'N', text: '[ ? ] の近くを歩きます。', config: { color: '#647e68' },
        instruction: '拍摄公园里可以作为参照物的自然物或设施。', requiredTag: 'Nature', rewardCount: 1
      }, { id: 'preview-garden', name: '风间花园', type: 'park', lat: 34.81036, lng: 135.56108 }, null);
    });
    await page.locator('.place-resident').waitFor({ state: 'visible' });
    const controlsVisible = await page.evaluate(() => {
      const body = document.querySelector('.quest-content');
      body.scrollTop = body.scrollHeight;
      const rect = document.querySelector('#btn-close-quest').getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth;
    });
    if (!controlsVisible) throw new Error('Resident panel controls overflow the mobile viewport');
  }

  const buffer = await page.screenshot({
    fullPage: true,
    animations: 'disabled'
  });
  await page.close();

  return {
    ...route,
    base64: buffer.toString('base64')
  };
}

async function main() {
  await fs.mkdir(outputDir, { recursive: true });

  const server = createStaticServer();
  await listen(server);

  let browser;
  try {
    browser = await chromium.launch();
    const context = await browser.newContext({
      ...devices['iPhone 13'],
      locale: 'zh-CN',
      timezoneId: 'Asia/Tokyo',
      geolocation: { latitude: 34.81036, longitude: 135.56108 },
      permissions: ['geolocation']
    });

    const captures = [];
    for (const route of routes) {
      captures.push(await captureRoute(context, route));
    }
    await context.close();

    await fs.writeFile(outputFile, renderGallery(captures), 'utf8');
    console.log(`Mobile preview gallery generated: ${outputFile}`);
    openFile(outputFile);
  } finally {
    if (browser) await browser.close();
    await close(server);
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

