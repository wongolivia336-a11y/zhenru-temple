// Black-box integration check. Run after starting the server described in README.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const touch=process.env.TOUCH==='1';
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
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    page.on('requestfailed',r=>errors.push(r.url().slice(0,100)));
    page.on('request',r=>{if(url.startsWith('file:')&&/^https?:/.test(r.url()))errors.push('Online dependency')});
    await page.goto(url);
    const elem=s=>page.locator(s);
    const hit=async s=>touch?elem(s).tap():elem(s).click();
    const until=async(s,t)=>page.waitForFunction(([s,t])=>document.querySelector(s).textContent.includes(t),[s,t]);
    const snap=async name=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+name+'.jpg',quality:92})};
    const act=async(k,code)=>touch?hit('#actions [data-act='+k+']'):page.keyboard.press(code);
    const cdp=touch?await page.context().newCDPSession(page):null;
    async function walk(sign){
      if(!touch)return page.keyboard.down(sign<0?'KeyW':'KeyS');
      const b=await elem('#stick').boundingBox();
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:b.x+.5*b.width,y:b.y+(.5+sign*.39)*b.height}]});
    }
    async function stop(){
      if(touch)return cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.keyboard.up('KeyW');await page.keyboard.up('KeyS');
    }
    await elem('#start:enabled').waitFor();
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
    await snap('title');await hit('#start');
    await hit('#help');await hit('#reveal');assert.ok(await elem('#hint').isVisible());
    await hit('#back');
    await act('lens','KeyF');await page.waitForTimeout(690);await snap('court');
    await act('lens','KeyF');
    await walk(-1);await until('#chapter','合影');await stop();
    await until('#chapter','第一间');await page.waitForTimeout(900);await snap('corridor');
    await act('lens','KeyF');await until('#objective','按下快门');await page.waitForTimeout(800);
    await snap('lens');await act('photo','Enter');
    await until('#objective','沿窗直走');await hit('#latest');await elem('#print').waitFor();
    assert.ok((await elem('#save').getAttribute('href')).startsWith('data:image/jpeg;base64,'));
    await hit('#putAway');await walk(-1);
    await until('#chapter','第二间');await stop();
    await act('turn','KeyR');await until('#objective','慢慢后退');
    await page.waitForTimeout(890);await snap('turn');
    if(process.env.BREAK_FOCUS){
      await walk(1);await elem('#depth.over').waitFor();await stop();
      await act('lens','KeyF');await until('#objective','举起相机');
      await act('turn','KeyR');await page.waitForTimeout(940);
      await walk(-1);await until('#chapter','第三间');await stop();
      await act('lens','KeyF');await until('#objective','回身');
      await act('turn','KeyR');await until('#objective','慢慢后退');
    }
    await walk(1);await until('#chapter','第三跨');await stop();
    await elem('#credits').waitFor();await snap('end');
    assert.ok((await elem('#memory').getAttribute('href')).length>1500);
    await hit('#again');await until('#chapter','雨院');
    assert.equal(await elem('#latest').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log(touch?'Touch':'Desktop',url,'successful');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
