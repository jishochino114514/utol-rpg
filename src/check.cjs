// テスト専用プロファイル。実際のUTOLには接続しない。
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
// 画面の保存と模擬カメラの追加検査は任意。
const dir = path.resolve(process.argv[2] || 'dist/UTOL-RPG');
const mock = 'https://utol.ecc.u-tokyo.ac.jp/lms/task';
const pageHTML = (status='未提出') => '<!doctype html><meta charset=utf-8><table><tr><th>コース名</th><th>コンテンツ</th><th>タイトル</th><th>期限</th><th>ステータス</th></tr>'+
  '<tr><td>数値解析</td><td>課題</td><td><a href="/lms/course/report/submission?idnumber=sample&amp;reportId=2&amp;secret=abc">補間法と誤差の解析</a></td><td>2030/4/12 15:00 ～ 2030/04/23 24:00</td><td>'+status+'</td></tr>'+
  '<tr><td>量子力学</td><td>テスト</td><td>確認 &lt;小テスト&gt;</td><td>2030/05/19 17:00</td><td>未受験</td></tr></table>';
(async()=>{
  const ctx = await chromium.launchPersistentContext('',{headless:true,executablePath:process.env.CHROME_BIN,
    viewport:{width:1280,height:820},args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--host-resolver-rules=MAP utol.ecc.u-tokyo.ac.jp ~NOTFOUND','--no-proxy-server','--mute-audio','--enable-unsafe-swiftshader']});
  try {
    const sw=ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker',{timeout:10000});
    const board=new URL('demo/index.html',sw.url()).href;
    const p=ctx.pages()[0];
    p.setDefaultTimeout(6500);
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))});
    p.on('console',m=>{if (/立体演出を停止|Content Security Policy/.test(m.text()) || m.type()==='error') console.log(m.text().slice(0,240))});
    const feed=html=>sw.evaluate(s=>{self.fixture=s},html);
    await sw.evaluate(()=>{
      self.fetch=async(url,params)=>{
        if(!url.endsWith('/lms/task') || params.credentials!=='include' || params.method) throw Error();
        return new Response(self.fixture,{headers:{'Content-Type':'text/html'}});
      };
    });
    await feed(pageHTML());
    await p.goto(board);
    await p.waitForSelector('#refresh');
    await p.waitForSelector('.entry');
    const snap=async label=>{if(process.env.PICTURES)await p.screenshot({path:path.join(process.env.PICTURES,label+'.jpg'),quality:82})};
    assert.equal((await p.evaluate(()=>chrome.alarms.get('utol-read'))).periodInMinutes,20);
    const refresh=async()=>{await p.click('#refresh');await p.waitForSelector('#refresh:enabled')};
    await refresh();
    console.log('取得',await p.locator('#notice').textContent(),await p.locator('.entry').count());
    await p.waitForSelector('.view.duel3d canvas');
    assert.equal(await p.locator('.entry').count(),2);
    assert.match(await p.innerText('#arena'),/2030\/04\/23 24:00/);
    assert(!(await p.getAttribute('.quest','href')).includes('secret'));
    await p.waitForTimeout(950);
    await snap('battle');
    for (let i=0;i<4;i++) await p.locator('.moves button').nth(i).click();
    await p.waitForFunction(()=>document.querySelector('.hd .m')?.textContent==='HP 200 / 1,000');
    assert.equal(await p.locator('.win').count(),0);
    await p.reload();
    await p.waitForSelector('.moves button[aria-pressed=true]');
    assert.equal(await p.locator('.moves button[aria-pressed=true]').count(),4);
    await p.locator('.entry').nth(1).click();
    await p.waitForSelector('[data-enemy=knight]');
    assert.match(await p.innerText('#arena'),/確認 <小テスト>/);
    const detail=await ctx.newPage();
    const link='https://utol.ecc.u-tokyo.ac.jp/lms/course/report/submission?idnumber=sample&reportId=2';
    await detail.route(link,r=>r.fulfill({contentType:'text/html',body:'<body>課題</body>'}));
    await detail.goto(link);
    await detail.mouse.click(1192,781);
    await p.waitForSelector('[data-enemy=spectra]');
    await detail.close();
    assert.equal(ctx.pages().length,1);
    console.log('UTOL課題ページから対戦に復帰 OK');
    await feed(pageHTML('フィードバックコメントあり'));
    await refresh();
    assert.equal(await p.locator('.win').count(),0);
    await feed(pageHTML('期限内提出'));
    await refresh();
    await p.waitForSelector('.win.trophy');
    await snap('win');
    await feed('<title>ログイン</title><input type=password>');
    await refresh();
    await p.waitForSelector('#notice:visible');
    assert.match(await p.innerText('#notice'),/ログイン/);
    assert.equal(await p.locator('.entry').count(),2);
    await feed('<table><tr><th>不明</th></tr></table>');
    await refresh();
    assert.match(await p.innerText('#notice'),/確認できません/);
    const ut=await ctx.newPage();
    await ut.route(mock,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:pageHTML()}));
    await ut.goto(mock);
    await p.waitForSelector('.moves button');
    await ut.evaluate(()=>{document.querySelector('tr:nth-child(2) td:last-child').textContent='提出済み'});
    await p.waitForSelector('.win.trophy');
    await p.uncheck('#auto');
    await p.waitForFunction(async()=>!(await chrome.alarms.get('utol-read')));
    await ut.reload();
    await p.waitForTimeout(600);
    assert.equal(await p.locator('.win').count(),1);
    await ut.close();
    await p.bringToFront();
    console.log('同期、攻撃、討伐、保存、ログイン切れ、表の変更、一覧監視、同期停止 OK');
    if (process.env.CAMERA_TEST) await require(path.resolve(process.env.CAMERA_TEST))(p,snap,s=>p.click(s));
    p.on('dialog',d=>d.accept());
    await p.click('summary');await p.click('#clear');await p.waitForSelector('.welcome');
    assert.equal(await p.locator('.entry').count(),0);
    assert.deepEqual(errors,[]);
  } finally {await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
