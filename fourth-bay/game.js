import * as T from 'three';
import {structure,BAY} from './structure.js';
import {u} from './light.js';
import {environment,weather} from './court.js';
import {cast} from './actors.js';
import {sound} from './sound.js';

const id=k=>document.getElementById(k), body=document.body, canvas=id('scene'),panel=id('panel');
const keys=new Set(),stick={x:0,y:0},audio=sound(),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const {clamp,lerp,smoothstep}=T.MathUtils;
const player={x:0,z:32,yaw:0,pitch:.119}, run={phase:'opening',walkIn:0,loops:0};
const target=new T.Vector3(),xy=new T.Vector3();
let camera,scene,renderer,hall,people,air,weatherFX;
let time=0,dt=0,prev=0,drip=0,shake=0,foot=1,step=0;
let raw=0,shutter=false,focus=false,returnMove=null,lens=false;
let spokenUntil=0,latest='',negative='',caption='',markReady=false;
let driver,scheduled,software=false,draws=0;
let resolution=1,tick=0,drag=null,stickID=null,frameDur=0;

const inHall=()=>run.phase==='corridor'||run.phase==='end';
const playing=()=>!['opening','end','intro'].includes(run.phase)&&!panel.open;
const put=(k,value)=>{if(id(k).textContent!==value)id(k).textContent=value};
function say(str,t=4,who='阿禾'){
  put('spoken',str);put('who',who);spokenUntil=time+t;
  id('story').classList.add('visible');
}
function wash(intensity=.89,duration=330){
  const el=id('shutter');
  el.getAnimations().forEach(a=>a.cancel());
  el.animate([{opacity:0},{opacity:intensity,offset:.21},{opacity:intensity,offset:.43},{opacity:0}],
    {duration:reduce?135:duration,easing:'ease-out'});
}
function problem(err){
  console.error(err);id('fault').hidden=false;
  put('fault','无法打开三维场景。请用支持 WebGL 2 的 Edge 或 Chrome，启用硬件加速后重试。仓库版需用本地静态服务器，离线版可直接打开。');
}
function resize(){
  const w=innerWidth,h=innerHeight;
  const scale=Math.min(devicePixelRatio||1,1.65,Math.sqrt((software?450000:1880000)/(w*h)))*resolution;
  renderer.setPixelRatio(scale);renderer.setSize(w,h,false);air.resize(canvas.width,canvas.height);
  camera.aspect=w/h;camera.updateProjectionMatrix();
}
async function init(){
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.autoClear=true;
  driver=renderer.getContext();
  const info=driver.getExtension('WEBGL_debug_renderer_info');
  software=!!info&&/swiftshader|llvmpipe|software|lavapipe/i.test(driver.getParameter(info.UNMASKED_RENDERER_WEBGL));
  if(software)resolution=.86;
  canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();problem('Context lost')});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  const reading=new T.TextureLoader().loadAsync('assets/court.webp');
  scene=new T.Scene();camera=new T.PerspectiveCamera(35,innerWidth/innerHeight,.036,150);
  camera.rotation.order='YXZ';
  hall=structure(scene,software);people=cast(scene);
  air=environment(scene,camera,renderer,await reading,software);weatherFX=weather(scene);
  resize();addEventListener('resize',resize);
  if(!document.documentElement.requestFullscreen)id('full').hidden=true;
  render(true);
  id('start').disabled=false;put('startTxt','走进雨院');
  body.classList.remove('loading');renderer.setAnimationLoop(frame);
}
function setLens(on){
  lens=on;body.classList.toggle('finder',lens);
  put('camLabel',lens?'放下相机':'举起相机');
  put('pick',lens?'放下':'举机');
  id('lensbtn').setAttribute('aria-pressed',String(on));
  if(!lens){focus=false;run.distance=0;id('lock').hidden=true;}
}
function start(){
  if(!hall||body.classList.contains('loading'))return;
  if(panel.open)panel.close();
  stop();
  Object.assign(run,{phase:'court',walkIn:0,loops:0,shots:0,closed:false,marked:false,
    sinceLoop:50,distance:0,settle:0,said:false,turnHint:false,introTick:0,lastShotAt:-3,
    stageTime:time,near:0,half:false});
  Object.assign(player,{x:0,z:32,yaw:0,pitch:.119});
  frameDur=0;step=0;shake=0;returnMove=null;shutter=false;
  hall.setFold(false,false);setLens(false);u.view.value=0;
  latest=negative='';id('latest').hidden=true;markReady=false;body.classList.remove('title');
  audio.enable();audio.inside(0);audio.pause(false);
  canvas.focus({preventScroll:true});say('进来吧。咱们还没拍过一张合照。',5.2);
}
function intro(){
  Object.assign(run,{phase:'intro',stageTime:time,oldX:player.x,oldZ:player.z,
    oldYaw:player.yaw,oldPitch:player.pitch,walkIn:0});
  stop();returnMove=null;focus=false;
  say('我在右边。你过来一点。',3.2);
}
function enter(){
  run.phase='corridor';run.walkIn=1;run.stageTime=time;
  Object.assign(player,{x:4.35,z:5.32,yaw:.084,pitch:.04});
  hall.setFold(true,true);stop();audio.flash();wash(.94,385);
  say('这座殿，前后加起来也只有十三米。',4.8);
}
function turn(){
  if(!playing())return;
  const aim=inHall()&&run.loops>0&&run.marked&&player.z<.91&&Math.cos(player.yaw)>-.65;
  let yaw=aim?Math.atan2(player.x-3.199,player.z-1.039):player.yaw+Math.PI;
  if(inHall()&&run.marked&&!aim&&Math.cos(player.yaw)<0)yaw=.048;
  const d=Math.atan2(Math.sin(yaw-player.yaw),Math.cos(yaw-player.yaw));
  returnMove={yaw:player.yaw,shift:d,tilt:player.pitch,t:0,aim};
  focus=false;
}
function act(kind){
  if(!playing())return;
  if(kind==='lens'){setLens(!lens);audio.frame(lens);}
  if(kind==='photo'){
    if(!lens){setLens(true);audio.frame(true);return;}
    if(time-run.lastShotAt>.5)shutter=true;
  }
  if(kind==='turn')turn();
}
function shot(){
  shutter=false;run.shots++;run.lastShotAt=time;audio.flash();wash(.99,255);
  latest=canvas.toDataURL('image/jpeg',.91);
  id('thumb').src=latest;id('latest').hidden=false;
  if(inHall()&&markReady){
    if(!run.marked)negative=latest;
    run.marked=true;run.markedAt=time;
    caption='几根柱子上的缺口，连木纹都一模一样。';
    say(!run.loops?'再往前走。前面那根柱子也有一道月牙。':
      player.z<.73?'看住刚才那道月牙，慢慢退后。':'我认得这道月牙。走过它，再回头看。',4.7);
  }else if(inHall()){
    caption='墙在远处，脚下却反复踩到同一块砖。';
    say(run.marked?'别让记住的那根柱子离开画面。':'靠窗一排柱子上，有一道月牙形的木疤。',3.2);
  }else{
    caption='院子里看过去，只有一扇门开着。';
    say('镜头里还少一个人。',3);
  }
}
function aimInFrame(){
  markReady=false;
  if(!inHall()||!lens||run.phase==='end'){id('lock').hidden=true;return}
  const screen=id('safe'),box=screen.getBoundingClientRect(),el=id('lock');
  let best=1e3;
  for(let i=0;i<3;i++){
    const z=1.2-i*BAY,delta=player.z-z;
    target.set(3.2,2.25,z+Math.sign(delta)*.163);
    xy.copy(target).project(camera);
    if(xy.z>1||xy.z<0||Math.abs(xy.x)>.78||Math.abs(xy.y)>.68)continue;
    const d=target.distanceTo(camera.position);
    if(d>7.4||d<.39)continue;
    const rating=Math.hypot(xy.x,xy.y)+.038*d;
    if(rating>=best)continue;
    best=rating;markReady=true;
    el.style.left=((xy.x*.5+.5)*innerWidth-box.left)+'px';
    el.style.top=((.5-.5*xy.y)*innerHeight-box.top)+'px';
    el.style.opacity=run.marked?.65:.93;
  }
  el.hidden=!markReady;
}
function loop(){
  // Adjacent geometry has the same 5.1 m period, so the fold is continuous.
  player.z+=BAY;run.loops++;run.sinceLoop=0;run.distance=0;focus=false;
  audio.loop();
  if(run.loops===1)say('等一下。你身后那个……也是你吗？',4.6);
  else if(run.loops===2)say(run.marked?'我还在原地。你却经过我三次了。':'柱子有一模一样的伤痕。拍一张试试。',4.3);
  else if(run.loops%2)say(run.marked?'走过它，回身。让月牙留在画里。':'相机里，哪根柱子上有一道月牙？',4);
}
function arrive(){
  run.phase='end';run.closed=true;run.settle=time;player.z=-5.74;
  hall.setFold(true,false);
  stop();focus=false;returnMove=null;
  audio.knock(.11);say('嘘。墙那边有人。',2.6,'');
  run.angle=player.yaw;run.fromPitch=player.pitch;
  run.toWall=Math.atan2(Math.sin(-player.yaw),Math.cos(-player.yaw));
}
function finish(){
  put('stats','循环 '+run.loops+' 次　·　留下 '+run.shots+' 张照片');
  id('memory').href=negative;show('credits');
}
function projectedMark(){
  xy.set(3.20,2.25,1.04).project(camera);
  return xy.z<1&&xy.z>0&&Math.abs(xy.x)<.78&&Math.abs(xy.y)<.68;
}
function look(dx,dy){
  if(!playing()||(!dx&&!dy))return;
  focus=false;returnMove=null;
  const k=(lens?.76:1)*Math.min(.0072,3.55/innerHeight);
  player.yaw-=k*dx;player.pitch=clamp(player.pitch-k*dy,-1.31,1.34);
}
function walk(){
  let move=(+keys.has('KeyW')-keys.has('KeyS'))-stick.y;
  let strafe=(+keys.has('KeyD')-keys.has('KeyA'))+stick.x;
  const x1=player.x,z1=player.z;
  const speed=(inHall()?(lens?1.85:2.56):(lens?2.1:3.35))*(keys.has('ShiftLeft')?1.35:1);
  const s=speed*dt/Math.max(1,Math.hypot(move,strafe));
  let dir=focus?Math.PI:player.yaw;
  let x=x1+s*(-Math.sin(dir)*move+Math.cos(dir)*strafe);
  let z=z1+s*(-Math.cos(dir)*move-Math.sin(dir)*strafe);
  if(!inHall()){
    x=clamp(x,-10.9,10.9);z=clamp(z,5.38,34.4);
    if(Math.abs(x)>2.06&&z<9.4){
      if(z1<9.41)x=clamp(x,-2.059,2.059);else z=9.41;
    }
    if(z<6.91&&Math.abs(x)>.665){
      if(z1<6.92)x=clamp(x,-.664,.664);else z=6.92;
    }
    if(z<9.7&&Math.abs(x)>2.06&&!run.said){say('从正中的石阶上来。',3.3);run.said=true;}
    if(z<14&&!run.near){run.near=time;say('门开着，别淋雨了。',3.1)}
    player.x=x;player.z=z;
    if(z<5.86){intro();return}
  }else{
    x=clamp(x,3.57,6.03);z=Math.min(z,5.68);
    run.sinceLoop+=dt;
    if(!returnMove&&focus){
      player.yaw=Math.atan2(x-3.199,z-1.039);
      player.pitch=Math.atan2(-.044,Math.hypot(x-3.2,z-1.04));
    }
    const hold=run.loops>0&&run.marked&&lens&&z<.9&&Math.cos(player.yaw)<-.04&&projectedMark();
    if(hold){
      run.distance=Math.max(0,run.distance+z1-z);
      if(z< -3.85&&run.distance>1.07)run.closed=true;
    }else{
      run.distance=0;run.closed=false;
    }
    player.x=x;player.z=z;
    if(!run.closed&&z< -5.04)loop();
    if(run.closed&&z<=-5.74){arrive();return;}
    hall.setFold(true,!run.closed);
    if(!run.half&&z<.45&&run.marked&&!run.loops){run.half=true;say('往前走，看看这条廊到底有多长。',3.1)}
    if(!run.turnHint&&run.loops>0&&run.sinceLoop>5&&run.marked&&time-run.markedAt>7&&z<.6&&!hold){
      run.turnHint=true;say('别往我这边走。看着它，慢慢退。',4.5);
    }
  }
  const len=Math.hypot(player.x-x1,player.z-z1);
  if(len<.46&&len>.0002){
    raw+=len;step+=len;
    if(step>.74){step-=.74;audio.step(z<8.62,foot);foot*=-1;}
  }
  shake=lerp(shake,len>.0003&&!reduce?1:0,Math.min(1,dt*9));
}

function update(){
  if(run.phase==='court'||run.phase==='corridor'){
    const spin=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
    const pitch=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
    if(spin||pitch)look(spin*dt*innerHeight*.411,pitch*dt*innerHeight*.324);
    if(returnMove){
      let a=returnMove;a.t+=dt;
      let f=smoothstep(a.t,0,reduce?.025:.54);
      player.yaw=a.yaw+f*a.shift;player.pitch=lerp(a.tilt,0,f);
      if(f>=1){focus=a.aim;returnMove=null;}
    }else walk();
  }else if(run.phase==='intro'){
    const f=run.walkIn=clamp((time-run.stageTime)/(reduce?.5:3.02),0,1);
    player.x=lerp(run.oldX,4.35,smoothstep(f,.11,.96));player.z=lerp(run.oldZ,5.32,smoothstep(f,0,.5));
    player.yaw=lerp(run.oldYaw,-.88,smoothstep(f,0,.22));
    player.yaw=lerp(player.yaw,.084,smoothstep(f,.31,1));
    player.pitch=lerp(run.oldPitch,.04,smoothstep(f,0,.4));
    if(f>.31&&!run.introTick){audio.click();run.introTick=1;}
    if(f>.67&&run.introTick===1){audio.click();run.introTick=2;}
    if(f>=1){enter();run.introTick=0}
  }else if(run.phase==='end'){
    let elapsed=time-run.settle;let f=smoothstep(elapsed,.42,reduce?.53:1.9);
    player.yaw=run.angle+run.toWall*f;player.pitch=lerp(run.fromPitch,-.21,f);
    if(elapsed>2.8)finish();
  }
  if(time>spokenUntil)id('story').classList.remove('visible');
  if(time>drip){drip=time+.29+Math.random()*1.28;audio.drip();}
  if(run.phase!=='opening')audio.inside(smoothstep(11-player.z,0,4.6));
}
function tasks(){
  let stage='雨院', task='穿过雨幕，从正门入殿';
  if(run.phase==='intro'){stage='合影';task='跟上阿禾';}
  id('depth').hidden=run.phase!=='corridor';
  if(run.phase==='corridor'){
    const depth=6.5-player.z+(run.closed?0:run.loops*BAY);
    put('depth','进深  '+depth.toFixed(1)+' / 13.0 m');
    id('depth').classList.toggle('over',depth>13);
    const near=player.z<.83;
    stage='第'+['一','二','三','四'][Math.min(run.loops,3)]+'间 · 又见月牙';
    if(!run.marked){
      task=run.loops===0?'沿着窗边，追上阿禾':'举起相机，寻找月牙形的木疤';
      if(lens)task=markReady?'月牙入镜，按下快门':'让柱上的月牙进入取景框';
    }else if(run.loops===0)task=Math.cos(player.yaw)<0?'回身，沿着窗往前走':'沿窗直走，越过下一根柱子';
    else if(!lens)task='举起相机，别丢掉月牙';
    else if(!near)task='向前走过月牙柱，再回身';
    else if(focus||Math.cos(player.yaw)<-.04&&projectedMark())task='保持月牙入镜，慢慢后退';
    else task='回身，看住刚才的月牙柱';
    if(run.closed)task='再退一点……';
  }
  if(run.phase==='end'){stage='第三跨';task='到墙了。';}
  put('chapter',stage);put('objective',task);
}
function render(draw){
  const indoors=inHall(),opening=run.phase==='opening',p=player;
  const v=u.view.value=lerp(u.view.value,+lens,Math.min(1,(reduce?120:11)*dt));
  u.time.value=time;u.echo.value=indoors?1:0;
  let floor=.17*([9.23,8.816,8.401,7.986].reduce((d,z)=>d+smoothstep(z+.165-p.z,0,.33),0));
  if(p.z<7.3)floor+=.112*(1.-smoothstep(.06,.35,Math.abs(p.z-6.46)));
  const far=opening?1:smoothstep(p.z,9,32);
  const tall=Math.max(0,Math.min(1,1.6-camera.aspect));
  const startFov=2*Math.atan(Math.tan(32*Math.PI/360)*Math.max(1,1.37/camera.aspect))*180/Math.PI;
  const fov=lerp(indoors?65+14*tall:68+11*tall,Math.min(85,startFov),far);
  const bob=shake*(indoors||run.phase==='court'?1:.1)*(1-.72*v);
  camera.fov=fov-v*lerp(11,3,far);camera.updateProjectionMatrix();
  const height=1.61+floor+.019*bob*Math.sin(raw*8.46);
  camera.position.set(p.x+.011*bob*Math.cos(raw*4.23),height,p.z);
  if(opening&&!reduce)camera.position.x+=.085*Math.sin(.236*time);
  const drift=(opening&&!reduce?.00088*Math.sin(.42*time):0);
  camera.rotation.set(p.pitch+drift+.0017*bob*Math.cos(raw*8.46),p.yaw,.0034*bob*Math.sin(raw*4.23));
  camera.updateMatrixWorld();
  hall.roof.visible=p.z>6.52;
  people.position(time,run,player);
  weatherFX.dust.visible=indoors;weatherFX.shower.visible=p.z>5.8&&v<.99||Math.cos(p.yaw)<-.1&&v<.99;
  aimInFrame();
  // Keep motion on the display clock even if the GPU is still working.
  // Never submit an unbounded queue of expensive reflection passes.
  if(!draw&&!shutter)return;
  if(scheduled){driver.deleteSync(scheduled);scheduled=null;}
  if((!indoors||Math.cos(p.yaw)<-.22)&&(draws%(opening?6:(software?3:1))===0||shutter))air.reflect();
  renderer.render(scene,camera);draws++;
  scheduled=driver.fenceSync(driver.SYNC_GPU_COMMANDS_COMPLETE,0);driver.flush();
  if(shutter&&playing())shot();
  tasks();
}
function frame(now){
  if(!prev)prev=now-16.6;
  const spent=(now-prev)*.001;dt=clamp(spent,.001,.093);prev=now;
  if(panel.open||document.hidden)return;
  if(!software&&tick<130&&spent>.059&&resolution>.65&&tick>2){
    frameDur+=1;
    if(frameDur>=3){resolution=Math.max(.53,resolution*.79);resize();frameDur=0;}
  }
  time+=dt;tick++;
  update();
  const draw=!scheduled||driver.clientWaitSync(scheduled,0,0)!==driver.TIMEOUT_EXPIRED;
  render(draw);
}
function stop(){
  keys.clear();stick.x=stick.y=0;stickID=null;drag=null;
  id('stick').firstElementChild.style.transform='';
}
function show(which){
  stop();audio.pause(true);
  for(const k of ['photo','guide','credits'])id(k).hidden=which!==k;
  id('close').hidden=which==='credits';
  if(which==='photo'){
    id('print').src=latest;id('save').href=latest;put('caption',caption);
    put('frameName','底片　'+String(run.shots).padStart(2,'0'));
  }
  if(which==='guide'){
    id('hint').hidden=true;id('reveal').hidden=false;
    put('helpStage',inHall()?'迷廊':'雨院');
    put('back',run.phase==='opening'?'返回':'继续');
    put('hint',!inHall()?'朝正门走。脚下水声消失后，从中间的石阶和开着的门进入大殿。':
    !run.marked?'经过第一根柱子时，举机寻找琥珀色的小方框。月牙留在框里就能按快门。已经错过的话，再往前走一次。':
    !run.loops?'继续沿着窗直走，越过第二根柱子。注意取景框里的进深数字。':
    '走过有月牙的柱子，举机后按回身。画面里再次出现月牙时，保持举机，按住 S 或向下推摇杆，退到墙边。');
    id('restart').hidden=run.phase==='opening';
  }
  panel.showModal();
}
function closePanel(){if(panel.open)panel.close();audio.pause(false);prev=0;canvas.focus({preventScroll:true})}
panel.addEventListener('cancel',e=>{e.preventDefault();if(run.phase!=='end')closePanel()});
for(const k of ['close','back','putAway'])id(k).onclick=closePanel;
id('reveal').onclick=()=>{id('reveal').hidden=true;id('hint').hidden=false};
id('help').onclick=()=>show('guide');
id('volume').onclick=()=>{
  const a=audio.toggle();
  id('volume').setAttribute('aria-pressed',String(a));
  id('volume').setAttribute('aria-label',a?'关闭声音':'打开声音');
};
id('full').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{say('当前窗口不支持全屏。',2,'')}};
id('latest').onclick=()=>show('photo');
for(const k of ['start','again','restart'])id(k).onclick=start;
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>{act(b.dataset.act);canvas.focus({preventScroll:true})};
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(panel.open){if(e.code==='KeyH'&&run.phase!=='end')closePanel();return;}
  if(e.target.tagName==='BUTTON'&&['Enter','Space'].includes(e.code))return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(e.code))e.preventDefault();
  if(e.repeat)return;
  if(e.code==='KeyH'||e.code==='Escape'){if(run.phase!=='end')show('guide');return}
  if(run.phase==='opening'){
    if(['KeyW','Enter','Space'].includes(e.code)){start();if(e.code!=='KeyW')return;}
    else return;
  }
  if(!playing())return;
  keys.add(e.code);
  if(e.code==='KeyF'||e.code==='Space')act('lens');
  if(e.code==='KeyR')act('turn');
  if(e.code==='Enter')act('photo');
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',stop);
document.addEventListener('visibilitychange',()=>{stop();prev=0;audio.pause(document.hidden||panel.open)});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
  if(!playing())return;
  canvas.focus({preventScroll:true});
  if(e.button===2){act('lens');return;}
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,len:0};
};
canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  drag.x=e.clientX;drag.y=e.clientY;drag.len+=Math.abs(dx)+Math.abs(dy);
  if(drag.len>3)look(dx,dy);
};
canvas.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.len<6&&lens)act('photo');
  drag=null;
};
canvas.onpointercancel=()=>{drag=null};
const joystick=id('stick');
function moveStick(e){
  if(e.pointerId!==stickID)return;
  const r=joystick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const k=Math.min(1,.32*r.width/Math.max(.001,Math.hypot(x,y)));
  stick.x=x*k/(r.width*.32);stick.y=y*k/(r.width*.32);
  if(Math.abs(stick.x)<.17)stick.x=0;
  joystick.firstElementChild.style.transform='translate('+x*k+'px,'+y*k+'px)';
}
joystick.onpointerdown=e=>{joystick.setPointerCapture(e.pointerId);stickID=e.pointerId;moveStick(e)};
joystick.onpointermove=moveStick;
joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=e=>{
  if(stickID===e.pointerId){stickID=null;stick.x=stick.y=0;joystick.firstElementChild.style.transform=''}
};
init().catch(problem);

