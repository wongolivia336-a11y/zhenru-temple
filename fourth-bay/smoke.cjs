// Black-box integration check. Run after starting the server described in README.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const touch=process.env.TOUCH==='1';
const taps=process.env.TAP_ONLY==='1';
const arrows=process.env.ARROWS==='1';
const source=process.argv[2]||'http://localhost:8000/fourth-bay/';
const url=/^https?:|^file:/.test(source)?source:pathToFileURL(source).href;
const options=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{};
if(process.env.SOFTWARE_GL)options.args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'];
(async()=>{
  const browser=await chromium.launch(options);
  try{
    const mobileViewport=process.env.PORTRAIT?{width:390,height:844}:{width:866,height:410};
    const page=await browser.newPage({viewport:touch?mobileViewport:{width:1280,height:720},hasTouch:touch,isMobile:touch});
    page.setDefaultTimeout(65000);
    if(process.env.REDUCE)await page.emulateMedia({reducedMotion:'reduce'});
    const errors=[];
    if(process.env.DEBUG_FOLD){
      page.on('pageerror',e=>console.error(e));
      page.on('console',m=>console.log(m.type(),m.text().slice(0,540)));
      await page.addInitScript(()=>{let prev;
        setInterval(()=>{
          const $=id=>document.getElementById(id);
          if(!$('objective'))return;
          let state=[$('chapter').textContent,$('objective').textContent,$('locator').textContent,document.body.className,$('spoken').textContent,$('panel').open].join('/');
          if(state!==prev){console.log(state);prev=state}
        },260)
      });
    }
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    page.on('requestfailed',r=>errors.push(r.url().slice(0,100)));
    page.on('request',r=>{if(url.startsWith('file:')&&/^https?:/.test(r.url()))errors.push('Online dependency')});
    await page.goto(url);
    const elem=s=>page.locator(s);
    const hit=async s=>touch?elem(s).tap():elem(s).click();
    const until=async(s,t)=>page.waitForFunction(([s,t])=>document.querySelector(s).textContent.includes(t),[s,t]);
    const snap=async name=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+name+'.jpg',quality:92})};
    const act=async(k,code)=>touch||taps?hit('#actions [data-act='+k+']'):page.keyboard.press(code);
    const cdp=touch?await page.context().newCDPSession(page):null;
    async function walk(sign){
      if(taps)return act('stride');
      if(!touch)return page.keyboard.down(arrows?(sign<0?'ArrowUp':'ArrowDown'):(sign<0?'KeyW':'KeyS'));
      const b=await elem('#stick').boundingBox();
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:b.x+.5*b.width,y:b.y+(.5+sign*.39)*b.height}]});
    }
    async function stop(){
      if(taps)return;
      if(touch)return cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      if(arrows){await page.keyboard.up('ArrowUp');await page.keyboard.up('ArrowDown');return}
      await page.keyboard.up('KeyW');await page.keyboard.up('KeyS');
    }
    await elem('#start:enabled').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await page.evaluate(()=>document.fonts.check('20px Qiu')&&document.fonts.check('16px Print')));
    assert.equal(await elem('h1 img').evaluate(el=>el.naturalWidth),640);
    assert.equal(await elem('#actions').isVisible(),false);
    if(/^https?:/.test(url)){
      const model=await page.evaluate(async()=>{
        const mod=src=>import(new URL(src,location.href).href);
        const {POST_X:x,POST_Z:z}=await mod('./hall-parts.js');
        const {makeRoofStudy}=await mod('../reconstruction/roof-parameters.mjs');
        const {getFacadeInfillPositions}=await mod('../reconstruction/bracket-layout.mjs');
        const positions=getFacadeInfillPositions(x);
        const mm=meters=>Math.round(1000*meters);
        return {
          width:mm(x[3]-x[0]),depth:mm(z[3]-z[0]),central:mm(x[2]-x[1]),
          bays:[3,2,1].map(i=>mm(z[i]-z[i-1])),
          infills:[0,1,2].map(n=>positions.filter(p=>p.bay===n).length),
          pitch:makeRoofStudy().pitchDeg
        };
      });
      assert.deepEqual(model,{width:13400,depth:13000,central:6100,bays:[5300,5100,2600],infills:[2,4,2],pitch:26});
    }
    await page.waitForTimeout(1200);
    await snap('title');
    await hit('#help');await hit('#reveal');assert.ok(await elem('#hint').isVisible());
    const setting=await elem('#tempo').getAttribute('aria-pressed');
    if(process.env.REDUCE)assert.equal(setting,'false');
    await hit('#tempo');assert.notEqual(await elem('#tempo').getAttribute('aria-pressed'),setting);
    await hit('#tempo');assert.equal(await elem('#tempo').getAttribute('aria-pressed'),setting);
    await hit('#back');
    if(taps){
      await hit('#start');
      await until('#strideTxt','停步');await snap('court');
    }else{
      await hit('#wander');
      await act('lens','KeyF');await page.waitForTimeout(690);await snap('court');
      await act('lens','KeyF');
      await walk(-1);
    }
    await page.waitForFunction(()=>['合影','第一间'].includes(document.getElementById('chapter').textContent));await stop();
    await until('#chapter','第一间');await page.waitForTimeout(900);await snap('corridor');
    await act('lens','KeyF');await until('#objective','按下快门');await page.waitForTimeout(800);
    await snap('lens');await act('photo','Enter');
    await until('#objective','沿窗直走');await hit('#latest');await elem('#print').waitFor();
    assert.ok((await elem('#save').getAttribute('href')).startsWith('data:image/jpeg;base64,'));
    await hit('#putAway');await walk(-1);
    await until('#objective','左右平移');await stop();
    await snap('overlap');await act('photo','Enter');
    assert.equal(await elem('#count').textContent(),'01');
    const right=(await elem('#correction').textContent()).includes('右');
    if(taps){
      for(let i=0;i<12;i++){
        if(await elem('#registration.fixed').count()||(await elem('#objective').textContent()).includes('已经重合'))break;
        await act(right?'right':'left');await page.waitForTimeout(230);
      }
    }else if(touch){
      const b=await elem('#stick').boundingBox();
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:b.x+(right?.87:.13)*b.width,y:b.y+.5*b.height}]});
    }else await page.keyboard.down(right?'KeyD':'KeyA');
    await until('#objective','已经重合');
    if(touch||taps)await stop();else await page.keyboard.up(right?'KeyD':'KeyA');
    await act('photo','Enter');
    const desk=async()=>{
      await until('#chapter','暗房');await elem('body.darkroom #bench:not(.locked)').waitFor();
    };
    const waitDesk=async()=>{await page.waitForTimeout(160);await elem('#bench:not(.locked)').waitFor();};
    // Direct interaction with the projected props on a 390 × 844 viewport.
    const direct=touch&&process.env.PORTRAIT&&process.env.DIRECT;
    async function prop(id,key){
      await waitDesk();
      if(direct){
        const at={station2:[196,410],swirl:[190,418],lift:[151,465],peep:[151,465],
          stack:[195,420],ccw:[187,402],seat:[195,396],tone0:[96,509],
          tone1:[162,509],tone2:[229,509],tone3:[297,509]}[id];
        if(at){
          if(id==='lift'||id==='seat')await page.waitForTimeout(450);
          await page.touchscreen.tap(...at);return;
        }
      }
      if(taps||touch)await hit('#'+id);else await page.keyboard.press(key);
    }
    async function melody(){
      await waitDesk();
      const answer=(await elem('#proof').getAttribute('alt')).split('，')[1].split('、');
      assert.equal(new Set(answer).size,4);
      return answer.map(name=>['眼','手','月','镜'].indexOf(name));
    }
    async function enterSong(seq){
      for(const n of seq)await prop('tone'+n,'Digit'+(n+1));
    }
    await desk();await page.waitForTimeout(720);await snap('room');
    await hit('#help');await hit('#reveal');assert.match(await elem('#hint').textContent(),/三处/);await hit('#back');
    await prop('station2','Digit2');await until('#objective','缺了');await prop('toTray','KeyE');
    await until('#chapter','显影盘');
    for(let i=0;i<3;i++)await prop('swirl','KeyE');
    await page.waitForTimeout(790);await snap('coin');await prop('lift','KeyE');
    await until('#inventory','方孔钱');await page.waitForTimeout(760);await snap('hole');
    await prop('peep','KeyE');await until('#objective','隔着方孔');await page.waitForTimeout(1350);await snap('peep');
    await prop('toPlates','KeyD');await until('#chapter','看片架');await waitDesk();await snap('glass');
    await prop('stack','KeyE');
    for(let i=0;i<4&&!(await elem('#toLens').isVisible());i++)await prop('ccw','KeyA');
    await until('#objective','读到针尖');await page.waitForTimeout(725);await snap('aligned');
    await prop('toLens','KeyE');await prop('seat','KeyE');await until('#inventory','钱已入镜');
    await page.waitForTimeout(1200);await snap('iris');
    const song=await melody();
    await enterSong([0]);await prop('undoTone','Backspace');
    await enterSong([0,0,0,0]);await until('#objective','卡住');
    await enterSong(song);
    const idle=()=>elem('body.fold:not(.turning):not(.transit) #actions').waitFor();
    async function command(kind,key){
      await idle();await act(kind,key);await idle();
    }
    await until('#chapter','第三间');await idle();await snap('rotate');
    assert.equal(await elem('#count').textContent(),'02');
    assert.equal(await elem('#panel').isVisible(),false);
    await hit('#latest');await until('#tally','底片 02');await hit('#putAway');
    await command('stride','KeyW');await until('#bookMark','倒廊');
    await command('right','KeyD');await until('#objective','红线已接');await page.waitForTimeout(550);await snap('first');
    await command('stride','KeyW');await until('#bookMark','连环');
    await snap('pair');await command('left','KeyA');
    await command('stride','KeyW');
    assert.equal(await elem('#bookMark').textContent(),'连环');
    await command('lens','KeyF');await until('#locator','远跨');
    await page.waitForTimeout(650);await snap('inverted');
    await command('right','KeyD');await snap('side');await command('right','KeyD');
    await until('#objective','两跨已接');await snap('connected');
    await command('stride','KeyW');await until('#locator','10.4');await snap('measure');
    await hit('#help');await hit('#reveal');
    assert.ok((await elem('#hint').textContent()).includes('2.6'));await hit('#back');
    await command('knock','KeyE');await until('#spoken','还没');
    assert.equal(await elem('#count').textContent(),'02');
    if(process.env.LONG){
      for(let i=0;i<3;i++)await command('stride','KeyW');
      await until('#locator','14.3');await command('knock','KeyE');await until('#spoken','背后');
      await command('stride','KeyW');await until('#locator','10.4');
      await until('#spoken','柱子');
    }
    await command('lens','KeyF');await until('#objective','拼圆');
    await command('stride','KeyW');await until('#locator','11.7');
    await page.waitForTimeout(720);await snap('arcs');
    await command('stride','KeyW');await until('#locator','13.0');
    await command('stride','KeyW');await until('#locator','14.3');
    await command('reverse','KeyS');await until('#locator','13.0');await until('#objective','月已圆');await page.waitForTimeout(720);await snap('atWall');
    assert.equal(await elem('#count').textContent(),'02');
    await act('knock','KeyE');
    await page.waitForTimeout(1490);await snap('wall');
    await until('#tally','底片 03');
    await page.waitForTimeout(1550);await snap('third');
    assert.ok((await elem('#tally').textContent()).includes('快门 02'));
    const images=await page.locator('#strip img').evaluateAll(ns=>ns.map(i=>i.src));
    assert.equal(new Set(images).size,3);
    await hit('#negative0');assert.equal(await elem('#print').getAttribute('src'),images[0]);
    await hit('#negative2');await hit('#putAway');
    await until('#chapter','第四间');
    await until('#strideTxt','前行');
    await act('turn','KeyR');await until('#objective','慢慢后退');
    await page.waitForTimeout(380);await snap('snapZoom');await page.waitForTimeout(1200);await snap('turn');
    await elem('#other').waitFor();assert.ok(await elem('#lock').isVisible());
    if(process.env.BREAK_FOCUS&&!taps){
      await walk(1);await elem('#depth.over').waitFor();await stop();
      await act('lens','KeyF');await until('#objective','叩响');
      await act('turn','KeyR');await page.waitForTimeout(940);
      await walk(-1);await page.waitForTimeout(1350);await stop();
      await act('lens','KeyF');await until('#objective','回身');
      await act('turn','KeyR');await until('#objective','慢慢后退');
    }
    await walk(1);await until('#chapter','第三跨');await stop();
    await elem('#credits').waitFor();await snap('end');
    const strip=await elem('#memory').getAttribute('href');
    assert.ok(strip.length>1500);
    assert.equal(await elem('#endTitle').textContent(),'墙外有人');
    assert.equal(await page.evaluate(async()=>{const img=new Image();img.src=document.getElementById('memory').href;await img.decode();return img.naturalWidth}),1320);
    await hit('#retry');await elem('#other').waitFor();await act('photo','Enter');
    await until('#chapter','留影');await elem('#credits').waitFor();
    await snap('caught');
    assert.equal(await elem('#endTitle').textContent(),'换你站在门口');
    assert.ok((await elem('#echoShot').getAttribute('href')).startsWith('data:image/jpeg;base64,'));
    await hit('#retry');await elem('#other').waitFor();await act('lens','KeyF');
    await until('#objective','叩响');await page.waitForTimeout(750);await snap('response');
    await act('knock','KeyE');await until('#chapter','同行');await page.waitForTimeout(2400);await snap('rain');
    await elem('#credits').waitFor();await snap('together');
    assert.equal(await elem('#endTitle').textContent(),'两行脚印');
    assert.ok((await elem('#stats').textContent()).includes('3 / 4'));
    assert.ok(await elem('#echoShot').isHidden());
    await hit('#backroom');await until('#chapter','木匣相机');
    await enterSong([...song].reverse());
    await idle();
    await command('right','KeyD');await command('stride','KeyW');
    await command('left','KeyA');await command('lens','KeyF');
    await command('right','KeyD');await command('right','KeyD');
    await command('stride','KeyW');await command('stride','KeyW');await command('stride','KeyW');
    await idle();await act('knock','KeyE');await elem('#photo').waitFor();await until('#tally','底片 03');
    await hit('#putAway');await act('turn','KeyR');await until('#objective','慢慢后退');
    await page.waitForTimeout(1380);
    await act('lens','KeyF');await until('#objective','叩响');await act('knock','KeyE');
    await until('#chapter','倒放');await until('#objective','谁在洗');await page.waitForTimeout(2180);await snap('bottom');await elem('#credits').waitFor();await snap('rewound');
    assert.ok((await elem('#stats').textContent()).includes('4 / 4'));
    await hit('#reenter');await idle();await until('#bookMark','倒廊');
    assert.equal(await elem('#count').textContent(),'02');
    await hit('#help');await hit('#restart');await until('#chapter','雨院');
    assert.equal(await elem('#latest').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log(touch?'Touch':'Desktop',taps?'buttons':arrows?'arrows':'standard',url,'successful');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
