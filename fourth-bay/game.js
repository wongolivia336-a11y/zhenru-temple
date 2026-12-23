import * as T from 'three';
import {structure,BAY} from './structure.js';
import {u} from './light.js';
import {environment,weather} from './court.js';
import {cast} from './actors.js';
import {paperCast} from './paper-cast.js';
import {brushwork} from './ink.js';
import {reversePortrait,printStrip} from './develop.js';
import {sound} from './sound.js';
import {rushes} from './rushes.js';
import {room} from './room.js';
import {passage} from './passage.js';

brushwork();
const id=k=>document.getElementById(k), body=document.body, canvas=id('scene'),panel=id('panel');
const keys=new Set(),stick={x:0,y:0},audio=sound(),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const film=rushes(audio,reduce);
let dark;
const insideRoom=()=>run.phase==='room';
const {clamp,lerp,smoothstep}=T.MathUtils;
const player={x:0,z:32,yaw:0,pitch:.119}, run={phase:'opening',walkIn:0,loops:0};
const target=new T.Vector3(),xy=new T.Vector3();
let route='',panFromTitle=true;
const directions={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'};
let camera,scene,renderer,hall,people,air,weatherFX,fold;
let time=0,dt=0,prev=0,drip=0,shake=0,foot=1,step=0;
let raw=0,shutter=false,focus=false,returnMove=null,lens=false;
let spokenUntil=0,latest='',negative='',caption='',markReady=false;
const reel=[];
const endings=new Set();
let selected=0,markX=.5,markY=.5;
let driver,scheduled,software=false,draws=0;
let resolution=1,tick=0,drag=null,stickID=null,frameDur=0;

const folding=()=>run.phase==='fold';
const inHall=()=>run.phase==='corridor'||(run.phase==='end'&&run.ending!=='together');
const encounter=()=>run.phase==='corridor'&&run.revealed&&run.loops>run.atLoop&&!run.closed;
const answerable=()=>encounter()&&!lens&&!returnMove&&Math.cos(player.yaw)<-.60;
const playing=()=>!run.waiting&&!['opening','end','intro'].includes(run.phase)&&!panel.open;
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
function cut(){
  if(!film.full()){wash(.73,180);return}
  const blade=id('blade');
  blade.getAnimations().forEach(a=>a.cancel());
  blade.animate([
    {clipPath:'polygon(0 47%,100% 31%,100% 31%,0 47%)',opacity:0},
    {clipPath:'polygon(0 43%,100% 29%,100% 34%,0 49%)',opacity:1,offset:.14},
    {clipPath:'polygon(0 -1%,100% -1%,100% 101%,0 101%)',opacity:1,offset:.38},
    {clipPath:'polygon(0 -1%,100% -1%,100% 101%,0 101%)',opacity:0}
  ],{duration:405,easing:'ease-in-out'});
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
  const loader=new T.TextureLoader();
  const [plate,portraits,inserts]=await Promise.all([
    loader.loadAsync('assets/court.webp'),
    loader.loadAsync('assets/raincoat.png').catch(()=>null),
    loader.loadAsync('assets/inserts.webp')
  ]);
  scene=new T.Scene();camera=new T.PerspectiveCamera(35,innerWidth/innerHeight,.036,150);
  camera.rotation.order='YXZ';
  hall=structure(scene,software);people=portraits?paperCast(scene,portraits):cast(scene);
  dark=room(inserts,film,audio,say,(reverse)=>{run.inverted=reverse;intoFold()});
  fold=passage(portraits,reduce,{film,audio,lens:()=>lens,setLens,say,cut,develop:unexpected});
  air=environment(scene,camera,renderer,plate,software);weatherFX=weather(scene);
  resize();addEventListener('resize',resize);
  if(!document.documentElement.requestFullscreen)id('full').hidden=true;
  render(true);
  id('start').disabled=id('wander').disabled=false;put('startTxt','走进大殿');
  body.classList.remove('loading');renderer.setAnimationLoop(frame);
}
function setLens(on){
  lens=on;body.classList.toggle('finder',lens);

  put('pick',lens?'放下':'举机');
  id('lensbtn').setAttribute('aria-pressed',String(on));
  if(!lens){focus=false;run.distance=0;shutter=false;id('lock').hidden=true;}
}
function start(automatic=false){
  if(!hall||body.classList.contains('loading'))return;
  if(panel.open)panel.close();
  run.resumeRoute=''; stop();film.stop();dark.close();run.inverted=false;run.printed=false;canvas.style.cursor='';
  body.classList.remove('punch','transit');
  document.body.classList.remove('fold','turning','measuring');
  id('locator').hidden=true;
  id('blade').getAnimations().forEach(a=>a.cancel());
  panFromTitle=run.phase==='opening';
  Object.assign(run,{glance:false,vacant:false,phase:'court',walkIn:0,loops:0,shots:0,closed:false,marked:false,
    sinceLoop:50,distance:0,settle:0,said:false,turnHint:false,introTick:0,lastShotAt:-3,
    stageTime:time,duelAt:-9,stepped:0,near:0,aligning:false,paired:false,matched:false,waiting:false,duel:false,atLoop:0,ending:null,guide:null,revealed:false});
  Object.assign(player,{x:0,z:32,yaw:0,pitch:.119});
  u.home.value=0;frameDur=0;step=0;shake=0;returnMove=null;shutter=false;
  hall.setFold(false,false);setLens(false);u.view.value=0;
  latest=negative='';reel.length=0;selected=0;body.classList.remove('matching','exposed','duel');
  id('overlay').removeAttribute('src');id('shutter').getAnimations().forEach(a=>a.cancel());
  id('panel').classList.remove('lab');id('count').hidden=true;
  id('latest').hidden=true;markReady=false;body.classList.remove('title');
  audio.enable();audio.inside(0);audio.pause(false);
  if(automatic)route='gate';
  canvas.focus({preventScroll:true});say('进来吧。咱们还没拍过一张合照。',4.7);
  tasks();
}
function intro(){
  Object.assign(run,{phase:'intro',stageTime:time,oldX:player.x,oldZ:player.z,
    oldYaw:player.yaw,oldPitch:player.pitch,walkIn:0});
  stop();returnMove=null;focus=false;
  setLens(false);film.stop();
  say('我在右边。你过来一点。',3.2);tasks();
}
function enter(){
  run.phase='corridor';run.walkIn=1;
  route='';id('latest').hidden=true;latest='';run.stageTime=time;
  Object.assign(player,{x:4.35,z:5.32,yaw:.084,pitch:.04});
  hall.setFold(true,true);stop();audio.click();wash(.81,300);
  say('殿深十三米。拍下这道月牙。',4.8);tasks();
}
function turn(){
  if(!playing())return;
  if(run.aligning){say('左右平移，让两道月牙重合。',2.3);return}
  const aim=encounter()&&player.z<.47&&Math.cos(player.yaw)>-.65;
  let yaw=aim?backYaw(player.x,player.z):player.yaw+Math.PI;
  if(inHall()&&run.marked&&!aim&&Math.cos(player.yaw)<0)yaw=.048;
  const d=Math.atan2(Math.sin(yaw-player.yaw),Math.cos(yaw-player.yaw));
  returnMove={yaw:player.yaw,shift:d,tilt:player.pitch,t:0,aim};
  focus=false;
}
// Walking buttons follow only the current stretch. Each puzzle interrupts
// travel. The player chooses the exposure, registers it and makes the final choice.
function facingBack(){
  return run.paired&&run.loops>run.atLoop&&lens&&(focus||Math.cos(player.yaw)<-.04&&projectedMark());
}
function stride(){
  if(route){route='';return}
  if(run.aligning||returnMove)return;
  stop();
  if(!inHall()){route='gate';return}
  if(facingBack()){route='back';return}
  route='forward';focus=false;
}
function act(kind){
  if(!playing()||insideRoom())return;
  if(folding()){fold.act(kind);tasks();return}
  if(kind==='knock'&&answerable()){together();return}
  if(kind==='stride'){stride();return}
  if(kind==='left'||kind==='right'){
    if(run.aligning)slide((kind==='left'?-1:1)*.115);return
  }
  if(kind==='lens'){
    setLens(!lens);audio.frame(lens);if(route==='back')route='';
    if(run.duelAt>=0)run.duelAt=0;
    if(answerable()){audio.knock();film.cue('reply');say('咚。咚。',3.2,'墙里')}
  }
  if(kind==='photo'){
    if(!lens){setLens(true);audio.frame(true);return;}
    if(time-run.lastShotAt>.43&&!returnMove&&!shutter){
      if(inHall()&&run.paired&&!run.duel){say('别再按了。我听到你身后也有快门声。',2.5);return}
      if(inHall()&&run.marked&&!run.paired&&!run.matched){
        say(run.aligning?'先把两道月牙合成一道。':'往前走一跨，看看它还在不在。',2.7);return
      }
      if(inHall()&&!run.marked&&(!markReady||Math.cos(player.yaw)<.4)){
        say('沿窗朝前看。等金色小框框住月牙再拍。',2.6);return;
      }
      shutter=true;
    }
  }
  if(kind==='turn'){route='';turn()}
}

const progress=()=>6.5-player.z+run.loops*BAY;
function backYaw(x,z){
  const a=Math.atan2(x-3.2,1.04-z);
  const b=Math.atan2(x-4.50,5.16-z);
  // Leave the crescent in the focus gate even on a narrow phone.
  const limit=Math.atan(.70*camera.aspect*Math.tan(48*Math.PI/180));
  return Math.PI-a+clamp((a-b)*.51,-limit,limit);
}
function addFrame(src,tag,caption,center){
  const image=new Image();image.src=src;
  reel.push({src,tag,caption,center,image});
  selected=reel.length-1;latest=src;
  id('thumb').src=src;id('latest').hidden=false;
  id('count').hidden=false;
  put('count','0'+reel.length);
}
function shot(){
  route='';shutter=false;run.lastShotAt=time;audio.flash();wash(.99,245);
  const src=canvas.toDataURL('image/jpeg',.94);
  if(!inHall()){
    latest=src;id('thumb').src=latest;id('latest').hidden=false;
    caption='雨院试拍。门里的人在等你。';say('等你进来，再换一卷胶片。',3.2);return;
  }
  run.shots++;
  if(run.paired&&run.duel){
    film.cue('silver');run.echoPrint=src;run.ending='caught';run.settle=time;run.phase='end';
    run.trapX=player.x;run.trapZ=player.z;cut();audio.latch();
    Object.assign(player,{x:4.5,z:5.42,pitch:0,yaw:Math.atan2(4.5-run.trapX,5.42-run.trapZ)});
    stop();focus=false;returnMove=null;audio.loop();
    say('你终于肯替我站在这里了。',3.2,'门口的人');return;
  }
  if(!run.marked){
    run.marked=true;negative=src;
    run.guide={x:player.x,yaw:player.yaw,pitch:player.pitch,depth:progress(),mx:markX,my:markY,aspect:camera.aspect};
    id('overlay').src=negative;
    addFrame(src,progress().toFixed(1)+' m','第一张。她站在左手边的柱子后面。',markX);
    say('往前走一跨。木疤也会跟过来。',3.9);
  }else if(run.aligning&&run.matched){
    run.aligning=false;run.paired=true;run.atLoop=run.loops;
    run.counterStand={...player};
    run.waiting=true;run.developAt=time+1.18;film.cue('blind');stop();body.classList.remove('matching');
    addFrame(src,progress().toFixed(1)+' m','第二张。前进了 5.1 米，木疤还在原来的地方。',markX);
    say('别按了。说好了只拍两张。',2.2);
  }
}
function intoRoom(resume=false){
  stop();focus=false;shutter=false;returnMove=null;
  if(resume){
    closePanel();reel.splice(2);selected=1;latest=reel[1].src;id('thumb').src=latest;put('count','02');
    Object.assign(player,run.counterStand);
    Object.assign(run,{loops:run.atLoop,shots:2,closed:false,ending:null,distance:0,turnHint:false});
  }
  setLens(false);u.view.value=u.home.value=0;
  run.phase='room';run.waiting=false;run.revealed=false;run.duel=false;
  id('lock').hidden=true;id('locator').hidden=true;
  body.classList.remove('matching','duel','exposed','punch','fold','turning','measuring','transit');
  hall.setFold(true,true);film.stop();dark.init(reel,resume);canvas.focus({preventScroll:true});
}
function intoFold(){
  stop();focus=false;shutter=false;returnMove=null;
  run.phase='fold';run.waiting=false;run.revealed=false;run.duel=false;
  id('lock').hidden=true;body.classList.remove('matching','duel','exposed','punch');
  body.classList.add('fold');fold.open();tasks();
}
function unexpected(){
  // Expose the countershot in the reference hall, at the second exposure.
  // The folded rooms are a separate stage and never enter the plate.
  stop();run.phase='corridor';run.revealed=true;
  body.classList.remove('fold','turning','measuring');
  body.classList.add('exposed');id('locator').hidden=true;
  const src=reversePortrait(renderer,scene,people,player,run,time);
  addFrame(src,'13.0 m　墙内','我明明在叩墙。照片里，我两只手都握着相机。',.5);
  run.loops=run.atLoop+1;run.sinceLoop=0;run.duelAt=-9;
  Object.assign(player,{x:3.94,z:-1.42,yaw:.054,pitch:.01});
  setLens(true);u.view.value=1;focus=false;shake=0;
  film.stop();show('photo');
  say('记住刚才那两声。回头。',4.6);
}
function replayFold(){
  closePanel();u.home.value=0;
  reel.splice(2);selected=1;latest=reel[1].src;id('thumb').src=latest;put('count','02');
  Object.assign(player,run.counterStand);
  Object.assign(run,{phase:'corridor',loops:run.atLoop,shots:2,closed:false,ending:null,distance:0,turnHint:false});
  hall.setFold(true,true);intoFold();
}
function together(){
  film.cue(run.inverted?'back':'hand');
  if(run.inverted)dark.lastPrint(reel[2]);
  run.phase='end';run.ending='together';run.printed=false;run.settle=time;run.vacant=false;run.stepped=0;
  stop();returnMove=null;focus=false;shake=0;setLens(false);cut();audio.knock();audio.latch();
  hall.setFold(false,false);Object.assign(player,{x:0,z:19.8,pitch:.136,yaw:0});
  say('是我。',2.1,'阿禾');
}
function register(){
  const g=run.guide;
  run.aligning=true;run.matched=false;run.slid=0;
  player.z=6.5+run.loops*BAY-g.depth-BAY;
  player.yaw=g.yaw;player.pitch=g.pitch;
  returnMove=null;focus=false;
  // Shift toward the column first on narrow screens. This keeps both the
  // old and the live crescent inside the finder without solving the puzzle.
  const offset=camera.aspect<.70?.39:.45;
  const sign=g.x>=3.57+offset?-1:1;
  const delta=player.x-g.x;
  if(Math.abs(delta)<.3||Math.abs(delta)>.48||camera.aspect<.70&&delta>0&&sign<0)
    player.x=clamp(g.x+sign*offset,3.57,6.03);
  run.origin=player.x;run.matchSince=time;shake=0;
  stop();audio.click();
  say('把两道月牙合成一道。',3.4);
}
function slide(amount){
  if(!lens||run.matched)return;
  const g=run.guide;
  const prev=player.x;
  player.x=clamp(player.x+amount,3.57,6.03);
  if(Math.abs(player.x-g.x)<.062||(prev-g.x)*(player.x-g.x)<=0){
    player.x=g.x;run.matched=true;audio.match();
    say('重合了。再拍一次。',2.5);tasks();
  }
}
function syncFilm(){
  body.classList.toggle('matching',!!run.aligning&&lens);
  if(run.aligning){
    const g=run.guide,delta=player.x-g.x;
    id('overlay').style.opacity=run.matched?.13:.46;
    const aspect=camera.aspect;
    id('overlay').style.width=100*g.aspect/aspect+'%';
    put('correction',!lens?'举机':run.matched?'已重合':delta<0?'往右移  →':'←  往左移');
    id('registration').style.setProperty('--dx',clamp(delta*65,-47,47)+'px');
    id('registration').classList.toggle('fixed',run.matched);
  }
  const obj=people.visitor;
  xy.copy(obj.position);xy.y+=1.52;xy.project(camera);
  run.duel=run.phase==='corridor'&&run.paired&&obj.visible&&lens&&!run.closed&&!returnMove&&
     xy.z>0&&xy.z<1&&Math.abs(xy.x)<.89&&Math.abs(xy.y)<.78;
  body.classList.toggle('duel',!!run.duel);
  if(run.duel){
    id('other').style.left=(xy.x*.5+.5)*100+'%';
    id('other').style.top=(.5-xy.y*.5)*100+'%';
  }
}
function selectPhoto(n){
  const frame=reel[n];selected=n;
  const src=frame?.src||latest;
  id('print').src=src;id('save').href=src;
  put('caption',frame?.caption||caption);
  put('frameName',frame?'底片  0'+(n+1)+'　 /　'+frame.tag:'雨院试拍');
  put('tally',frame?'快门 0'+run.shots+'　·　底片 0'+reel.length:'');
  id('strip').hidden=!frame;
  for(let i=0;i<3;i++){
    const b=id('negative'+i);b.hidden=!reel[i];
    b.setAttribute('aria-pressed',String(i===n));
    if(reel[i])b.querySelector('img').src=reel[i].src;
  }
  id('save').download='第四间_'+(frame?'底片0'+(n+1):'雨院试拍')+'.jpg';
  id('print').getAnimations().forEach(a=>a.cancel());
  if(n===2&&!reduce)id('print').animate([{filter:'grayscale(1) brightness(.08) blur(5px)'},{filter:'grayscale(.3) brightness(.8) blur(.6px)',offset:.63},{filter:'none'}],{duration:1250,fill:'both'});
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
    best=rating;markReady=true;markX=xy.x*.5+.5;markY=.5-xy.y*.5;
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
  if(!run.marked)say('你又回到了这里。举机看看那根柱子。',3.8);
  else if(run.paired){
    audio.unknown();say('别往前。回头看那个人。',4.9);
  }
}

function arrive(){
  run.phase='end';run.ending='free';run.closed=true;run.settle=time;player.z=-5.74;
  hall.setFold(true,false);
  stop();focus=false;returnMove=null;
  audio.knock(.11);say('嘘。墙那边有人。',2.6,'');
  run.angle=player.yaw;run.fromPitch=player.pitch;
  run.toWall=Math.atan2(Math.sin(-player.yaw),Math.cos(-player.yaw));
}
function finish(){
  const caught=run.ending==='caught',both=run.ending==='together';
  const beyond=both&&run.inverted;
  put('outcome',beyond?'结局  04　·　倒放':both?'结局  03　·　同行':caught?'结局  02　·　留影':'结局  01　·　脱身');
  put('endTitle',beyond?'钱还在她手上':both?'两行脚印':caught?'换你站在门口':'墙外有人');
  put('lineOne',beyond?'“刚才，是你在相片外面敲门吗？”':both?'“这次听见了。走吧。”':caught?'“阿禾，照片洗出来了吗？”':'“你说你靠着墙？”');
  put('lineTwo',beyond?'她把钱系回手腕。我在水底敲了两下，听见楼上有人打开水龙头。':both?'雨把石阶上的两行脚印一点点洗掉了。':caught?'她没有回答。下一张照片里，你站在了门口。':'“可我这边，明明还有一条走廊。”');
  const [misses,loops]=fold.counts();
  endings.add(beyond?'reverse':run.ending);
  put('fourthHint',endings.has('reverse')?'试试从方孔钱穿向针尖，再回应她。':run.inverted?'你已把线倒穿。面对相机放下镜头，回叩。':'暗房里的针还可以倒着穿。记得回叩。');
  put('stats','叩墙 '+(misses+1)+' 次　·　绕行 '+loops+' 次　·　已见结局 '+endings.size+' / 4');
  put('retry','再选一次');
  id('memory').href=negative;
  if(reel.length===3&&reel.every(p=>p.image.naturalWidth))id('memory').href=printStrip(reel);
  id('echoShot').hidden=!caught;
  if(caught)id('echoShot').href=run.echoPrint;
  show('credits');
}
function retry(){
  closePanel();stop();returnMove=null;shake=0;run.shots=2;u.home.value=0;
  Object.assign(run,{phase:'corridor',closed:false,ending:null,distance:0,sinceLoop:1,turnHint:false,duel:false});
  Object.assign(player,{x:3.68,z:-1.35,pitch:0});
  player.yaw=backYaw(player.x,player.z);
  hall.setFold(true,true);setLens(true);focus=true;
  say('相机拿开，还能看见他吗？',4.2);
}

function projectedMark(){
  xy.set(3.20,2.25,1.04).project(camera);
  return xy.z<1&&xy.z>0&&Math.abs(xy.x)<.78&&Math.abs(xy.y)<.68;
}
function look(dx,dy){
  if(!playing()||(!dx&&!dy))return;
  route='';
  if(folding()){fold.drag(dx);return}
  if(run.aligning){slide(dx*2/innerWidth);return}
  focus=false;returnMove=null;
  const k=(lens?.76:1)*Math.min(.0072,3.55/innerHeight);
  player.yaw-=k*dx;player.pitch=clamp(player.pitch-k*dy,-1.31,1.34);
}
function walk(){
  let move=(+keys.has('KeyW')-keys.has('KeyS'))-stick.y;
  let strafe=(+keys.has('KeyD')-keys.has('KeyA'))+stick.x;
  if(run.waiting)return;
  if(run.aligning){
    slide(strafe*dt*.73);
    if(move<-.4){run.aligning=false;run.matched=false;player.z+=.19;body.classList.remove('matching')}
    return;
  }
  const x1=player.x,z1=player.z;
  const steer=(target,rate)=>{
    const d=Math.atan2(Math.sin(target-player.yaw),Math.cos(target-player.yaw));
    player.yaw+=d*Math.min(1,dt*rate);
  };
  if(route==='gate'){
    move=1;
    steer(0,6);
    player.pitch=lerp(player.pitch,.119-.14*smoothstep(19-z1,0,12),Math.min(1,dt*6));
  }else if(route==='forward'){
    move=1;steer(run.paired?.046:.084,7);player.pitch=lerp(player.pitch,.04,Math.min(1,dt*7));
    if(run.paired&&run.loops>run.atLoop&&z1< -1.97){route='';move=0}
  }else if(route==='back'){
    if(!lens){route='';return}
    move=-1;focus=true;
  }
  const speed=(inHall()?(lens?1.85:2.56):(route==='gate'?(z1>12?4.42:3.22):lens?2.1:3.35))*(keys.has('ShiftLeft')?1.35:1);
  const s=speed*dt/Math.max(1,Math.hypot(move,strafe));
  let dir=focus?Math.PI:route==='gate'?0:player.yaw;
  let x=x1+s*(-Math.sin(dir)*move+Math.cos(dir)*strafe);
  let z=z1+s*(-Math.cos(dir)*move-Math.sin(dir)*strafe);
  if(!inHall()){
    if(route==='gate'){
      // Reach the axis in the courtyard, then climb between the stone cheeks.
      const side=Math.min(Math.abs(x1),s*1.2);
      x=x1-Math.sign(x1)*side;
      z=z1-s*(Math.abs(x1)>1.6?.36:1);
      if(Math.abs(x)>.33)z=Math.max(z,Math.min(z1,10.2));
    }else if(move>.4&&Math.abs(strafe)<.16&&Math.abs(x)<2.08&&z<10.1&&Math.cos(player.yaw)>.92){
      x-=Math.sign(x)*Math.min(Math.abs(x),s*.88);
    }
    x=clamp(x,-10.9,10.9);z=clamp(z,5.38,34.4);
    if(Math.abs(x)>2.06&&z<9.4){
      if(z1<9.41)x=clamp(x,-2.059,2.059);else z=9.41;
    }
    if(z<6.91&&Math.abs(x)>.665){
      if(z1<6.92)x=clamp(x,-.664,.664);else z=6.92;
    }
    if(z<9.7&&Math.abs(x)>2.06&&!run.said){say('从正中的石阶上来。',3.3);run.said=true;}
    if(z<20.3&&!run.glance){
      run.glance=true;audio.drip();
      if(route==='gate'&&!lens&&Math.abs(x)<2.4)film.cue('gate');
    }
    if(z<12.7&&!run.vacant){run.vacant=true;wash(.82,175);audio.click();}
    if(z<16.9&&!run.near){
      run.near=time;if(film.full()&&!lens)film.cue('promise');else audio.knock(.25);say('要是走散了，敲两下。我就知道是你。',3.36);
    }
    player.x=x;player.z=z;
    if(z<5.86){intro();return}
  }else{
    x=clamp(x,3.57,6.03);z=Math.min(z,5.68);
    run.sinceLoop+=dt;
    if((move||strafe)&&run.duelAt>=0)run.duelAt=0;
    if(!returnMove&&focus){
      player.yaw=backYaw(x,z);
      player.pitch=Math.atan2(-.044,Math.hypot(x-3.2,z-1.04));
    }
    const hold=run.paired&&run.loops>run.atLoop&&lens&&z<.9&&Math.cos(player.yaw)<-.04&&projectedMark();
    if(hold){
      run.distance=Math.max(0,run.distance+z1-z);
      if(z< -3.85&&run.distance>1.07)run.closed=true;
    }else{
      run.distance=0;run.closed=false;
    }
    player.x=x;player.z=z;
    if(!run.closed&&z< -5.04)loop();
    if(route==='forward'&&!run.marked&&((markReady&&lens&&Math.cos(player.yaw)>.55)||(!lens&&run.loops>0&&player.z<-.4)))route='';
    if(run.closed&&z<=-5.74){arrive();return;}
    hall.setFold(true,!run.closed);
    if(run.marked&&!run.paired&&progress()-run.guide.depth>=BAY-.001){register();return}
    if(!run.turnHint&&run.paired&&lens&&run.loops>run.atLoop&&run.sinceLoop>5&&!hold){
      run.turnHint=true;say('把月牙留在画面里。倒着走。',4.2);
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
  film.tick(dt);
  if(insideRoom()){
    dark.tick(dt);if(time>spokenUntil)id('story').classList.remove('visible');
    return;
  }
  if(run.waiting){
    if(time>=run.developAt)intoRoom();
    return;
  }
  if(folding()){
    fold.stick(stick.x,stick.y);
    fold.tick(dt);
    if(time>spokenUntil)id('story').classList.remove('visible');
    return;
  }
  if(run.phase==='court'||run.phase==='corridor'){

    if(returnMove){
      let a=returnMove;a.t+=dt;
      let f=smoothstep(a.t,0,reduce?.025:.54);
      player.yaw=a.yaw+f*a.shift;player.pitch=lerp(a.tilt,0,f);
      if(f>=1){
        focus=a.aim;returnMove=null;
        if(a.aim&&lens&&run.duelAt<0){
          run.duelAt=time;audio.sting();film.cue('duel');
          say('别动。他也在看你。',2.8);
        }
      }
    }else walk();
  }else if(run.phase==='intro'){
    const f=run.walkIn=clamp((time-run.stageTime)/(reduce?.5:3.02),0,1);
    player.x=lerp(run.oldX,4.35,smoothstep(f,.11,.96));player.z=lerp(run.oldZ,5.32,smoothstep(f,0,.5));
    player.yaw=lerp(run.oldYaw,-.88,smoothstep(f,0,.22));
    player.yaw=lerp(player.yaw,.084,smoothstep(f,.31,1));
    player.pitch=lerp(run.oldPitch,.04,smoothstep(f,0,.4));
    if(f>.31&&!run.introTick){audio.click();film.cue('threshold');run.introTick=1;}
    if(f>.67&&run.introTick===1){audio.click();run.introTick=2;}
    if(f>=1){enter();run.introTick=0}
  }else if(run.phase==='end'){
    let elapsed=time-run.settle;let f=smoothstep(elapsed,.42,reduce?.53:1.9);
    if(run.ending==='together'){
      const pan=reduce?1:smoothstep(elapsed,0,3.7);
      player.z=lerp(19.8,16.93,pan);player.pitch=lerp(.136,-.053,pan);
      u.home.value=pan;
      if(run.inverted&&elapsed>2.06&&!run.printed){
        run.printed=true;audio.foley('water');audio.unknown();
        say('我看见你了。在水底下。',3.4);
      }
      if(!run.printed&&elapsed>.68+run.stepped*.61&&run.stepped<6){
        audio.pair(run.stepped%2?1:-1);run.stepped++;
      }
    }else if(run.ending!=='caught'){
      player.yaw=run.angle+run.toWall*f;player.pitch=lerp(run.fromPitch,-.21,f);
    }
    if(elapsed>(run.ending==='together'?run.inverted?5.18:4.45:2.8))finish();
  }
  if(time>spokenUntil)id('story').classList.remove('visible');
  if(time>drip){drip=time+.29+Math.random()*1.28;audio.drip();}
  if(run.phase!=='opening')audio.inside(smoothstep(11-player.z,0,4.6));
}
function foldTasks(){
  const m=fold.view();
  const part=m.stage.split(' · ');
  put('bookMark',part[1]);put('chapter',part[0]);put('objective',m.task);
  put('goLeft','左旋');put('goRight','右旋');put('strideTxt',m.measuring?'迈步':'前行');
  put('strideKey','W');put('knockTxt','叩墙');
  id('locator').hidden=false;put('locator',m.mode);
  id('locator').classList.toggle('over',m.beyond);
  id('depth').hidden=true;
  body.classList.toggle('measuring',m.measuring);
  body.classList.toggle('transit',!!m.walking);
  body.classList.toggle('turning',m.busy);
  body.classList.remove('walking');
  const moves=m.measuring?['stride','reverse','lens','knock']:['stride','left','right','lens'];
  for(const b of id('actions').children){
    b.hidden=!moves.includes(b.dataset.act);
    b.classList.toggle('lead',m.lead===b.dataset.act);
  }
}
function tasks(){
  if(insideRoom())return;
  if(folding()){foldTasks();return}
  put('goLeft','左移');put('goRight','右移');put('knockTxt','回叩');

  let stage='雨院', task=route==='gate'?'正走向殿门，可随时停步':'点正门，或按住 W / ↑ 前行';
  if(run.phase==='court'&&!route&&matchMedia('(pointer:coarse),(max-width:730px)').matches)
    task='点「前行」，或向上推摇杆';
  if(lens&&run.phase==='court')task='这里可以试拍，进殿后换一卷底片';
  if(run.phase==='intro'){stage='合影';task='跟上阿禾';}
  id('depth').hidden=run.phase!=='corridor';
  if(run.phase==='corridor'){
    const depth=6.5-player.z+(run.closed?0:run.loops*BAY);
    put('depth','进深  '+depth.toFixed(1)+' / 13.0 m');
    id('depth').classList.toggle('over',depth>=13.05);
    stage='第一间 · 月痕';
    if(!run.marked){
      task=!lens?'举起相机，找柱上的月牙':markReady&&Math.cos(player.yaw)>.4?'月牙入镜，按下快门':'沿窗向前，让月牙进入取景框';
    }else if(!run.paired){
      stage='第二间 · 叠影';
      const d=clamp(run.guide.depth+BAY-progress(),0,BAY);
      task=run.aligning?(!lens?'举起相机，对照第一张底片':run.matched?'已经重合，按下快门':'左右平移，叠合两道月牙'):(Math.cos(player.yaw)<0?'回身，继续沿窗直走':'沿窗直走，再走 '+d.toFixed(1)+' m');
    }else if(run.waiting){
      stage='第二间 · 叠影';task='底片上的人不见了';
    }else{
      stage='第四间 · 对峙';
      if(answerable())task='两声叩响，从阿禾身后传来';
      else if(!lens)task='举起相机，别丢掉月牙';
      else if(!run.closed&&(focus||Math.cos(player.yaw)<-.04&&projectedMark()))task='保持月牙入镜，慢慢后退';
      else task='回身，看住刚才的月牙柱';
      if(run.closed)task='再退一点……';
    }


  }
  if(run.phase==='end'){
    stage=run.ending==='together'?(run.inverted?'倒放':'同行'):run.ending==='caught'?'留影':'第三跨';
    task=run.ending==='together'?(run.inverted&&run.printed?'谁在洗这张照片？':'雨还在下。'):run.ending==='caught'?'现在，你站在门口。':'到墙了。';
  }

  const part=stage.split(' · ');
  put('bookMark',part[1]||(run.phase==='end'?'终':'序'));
  put('chapter',part[0]);put('objective',task);
  const slideMode=run.aligning&&lens&&!run.matched;
  const retreat=inHall()&&facingBack();
  const choice=answerable()?'':route?'stride':!inHall()?(lens?'photo':'stride'):!lens?'lens':
    !run.marked?(markReady?'photo':'stride'):run.aligning?
    (run.matched?'photo':(player.x<run.guide.x?'right':'left')):
    run.paired&&run.loops>run.atLoop&&!retreat?'turn':'stride';
  for(const b of id('actions').children){
    const k=b.dataset.act;
    if(k==='left'||k==='right')b.hidden=!slideMode;
    if(k==='lens')b.hidden=false;
    if(k==='photo')b.hidden=!lens;
    if(k==='reverse')b.hidden=true;
    if(k==='knock')b.hidden=!answerable();
    if(k==='turn'||k==='stride')b.hidden=run.aligning;
    b.classList.toggle('lead',k===choice&&!run.waiting);
  }
  const transit=run.phase==='intro'||run.phase==='end'||!!run.waiting;
  body.classList.toggle('transit',transit);
  body.classList.toggle('walking',!!route);
  put('strideTxt',route?'停步':retreat?'后退':'前行');
  put('strideKey',route?'空格':retreat?'S':'W');
}
function render(draw){
  const indoors=inHall(),opening=run.phase==='opening',p=player;
  const v=u.view.value=lerp(u.view.value,+lens,Math.min(1,(reduce?120:11)*dt));
  u.time.value=time;u.echo.value=indoors?1:0;
  if(run.phase==='end'&&run.ending==='together'&&run.inverted&&run.printed){
    tasks();
    if(!draw||panel.open)return;
    if(scheduled)driver.deleteSync(scheduled);
    dark.replay(renderer,camera.aspect,dt,time,time-run.settle-2.06);
    scheduled=driver.fenceSync(driver.SYNC_GPU_COMMANDS_COMPLETE,0);driver.flush();return;
  }
  if(folding()||insideRoom()){
    tasks();
    if(panel.open)return;
    if(!draw){
      if(insideRoom())dark.draw(null,camera.aspect,dt,time);
      return;
    }
    if(scheduled){driver.deleteSync(scheduled);scheduled=null}
    if(insideRoom())dark.draw(renderer,camera.aspect,dt,time);else fold.draw(renderer,camera.aspect,time,v);
    scheduled=driver.fenceSync(driver.SYNC_GPU_COMMANDS_COMPLETE,0);driver.flush();
    return;
  }
  let floor=.17*([9.23,8.816,8.401,7.986].reduce((d,z)=>d+smoothstep(z+.165-p.z,0,.33),0));
  if(p.z<7.3)floor+=.112*(1.-smoothstep(.06,.35,Math.abs(p.z-6.46)));
  const far=opening?1:smoothstep(p.z,9,32);
  const tall=Math.max(0,Math.min(1,1.6-camera.aspect));
  const openingShift=opening?1:panFromTitle&&run.phase==='court'?1-smoothstep(time-run.stageTime,0,reduce?.02:1.05):0;
  const axis=camera.aspect>=1.04?lerp(1.37,1.94,openingShift):1.37;
  const startFov=2*Math.atan(Math.tan(32*Math.PI/360)*Math.max(1,axis/camera.aspect))*180/Math.PI;
  const fov=lerp(indoors?65+14*tall:68+11*tall,Math.min(85,startFov),far);
  const bob=shake*(indoors||run.phase==='court'?1:.1)*(1-.72*v);
  camera.fov=fov-v*lerp(11,3,far);
  if(run.ending==='caught'&&film.full())camera.fov-=21*smoothstep(time-run.settle,.15,.42);
  if(focus||returnMove?.aim){
    // Fit both the live photographer and the near post when turning around.
    const halfAngle=Math.abs(backYaw(p.x,p.z)-Math.PI+Math.atan2(p.x-3.2,1.04-p.z));
    const fit=Math.min(96,360/Math.PI*Math.atan(Math.tan(halfAngle)/(.70*camera.aspect)));
    const k=focus?1:smoothstep(returnMove.t,0,reduce?.025:.54);
    camera.fov=lerp(camera.fov,Math.max(camera.fov,fit),k);
  }
  // A whip zoom lands on the opposite lens, not the centre of the screen.
  // It never moves the physical player or the input hit test.
  const elapsed=time-(run.duelAt??-9);
  const zoom=(film.full()&&run.duelAt>0&&encounter()&&lens&&focus&&!route&&elapsed<1.12)?
    smoothstep(elapsed,0,.145)*(1-smoothstep(elapsed,.91,1.12)):0;
  if(zoom>0)camera.fov=lerp(camera.fov,13.8+17*tall,zoom);
  // Compose the hall beside the vertical inscription, then recenter on foot.
  const offset=camera.aspect>=1.04?openingShift*.132:0;
  if(offset>0)camera.setViewOffset(innerWidth,innerHeight,-innerWidth*offset,0,innerWidth,innerHeight);
  else if(camera.view?.enabled)camera.clearViewOffset();
  camera.updateProjectionMatrix();
  const height=1.61+floor+.019*bob*Math.sin(raw*8.46);
  camera.position.set(p.x+.011*bob*Math.cos(raw*4.23),height,p.z);
  if(opening&&!reduce)camera.position.x+=.085*Math.sin(.236*time);
  const drift=(opening&&!reduce?.00088*Math.sin(.42*time):0);
  camera.rotation.set(p.pitch+drift+.0017*bob*Math.cos(raw*8.46),p.yaw,.0034*bob*Math.sin(raw*4.23));
  body.classList.toggle('punch',zoom>.014);
  if(zoom>0){
    const towards=Math.PI-Math.atan2(p.x-4.5,5.22-p.z);
    const turn=Math.atan2(Math.sin(towards-p.yaw),Math.cos(towards-p.yaw));
    camera.rotation.y=p.yaw+turn*zoom;
    camera.rotation.x=lerp(camera.rotation.x,-.037,zoom);
  }
  if(run.phase==='court'&&!lens&&route==='gate')film.compose(camera);
  if(run.phase==='intro'){
    if(run.introTick)hall.marks.visible=true;
    film.compose(camera);
  }
  camera.updateMatrixWorld();
  hall.roof.visible=p.z>6.52;
  people.position(time,run,player);
  weatherFX.dust.visible=indoors;weatherFX.shower.visible=p.z>5.8&&v<.99||Math.cos(p.yaw)<-.1&&v<.99;
  aimInFrame();syncFilm();
  // Keep motion on the display clock even if the GPU is still working.
  // Never submit an unbounded queue of expensive reflection passes.
  if(panel.open)return;
  if(!draw&&!shutter){tasks();return}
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
  dark?.cancel();route='';keys.clear();stick.x=stick.y=0;stickID=null;drag=null;
  id('stick').firstElementChild.style.transform='';
}
function show(which){
  run.resumeRoute=route;stop();audio.pause(true);
  for(const k of ['photo','guide','credits'])id(k).hidden=which!==k;
  id('close').hidden=which==='credits';
  panel.classList.toggle('lab',which==='photo');
  if(which==='photo')selectPhoto(selected);
  if(which==='guide'){
    id('foldHelp').hidden=!folding();id('benchHelp').hidden=!insideRoom();
    id('hint').hidden=true;id('reveal').hidden=false;
    put('helpStage',insideRoom()?'暗房':folding()?'倒廊':inHall()?'迷廊':'雨院');
    put('back',run.phase==='opening'?'返回':'继续');
    put('hint',insideRoom()?dark.guide():folding()?fold.view().guide:!inHall()?'朝正门走。脚下水声消失后，从中间的石阶和开着的门进入大殿。':
    !run.marked?'举机沿着窗向前找月牙。看到金框就可以按快门。错过了可以在下一圈重试。':
    !run.paired?'沿着窗往前走 5.1 米。等第一张照片叠在镜头上，按 A 或 D，或左右拖动，让两道月牙合拢后再拍。':
    run.waiting?'先听听木头转动的声音。':
    '回身，把月牙留在镜头里，倒退至墙边。可以拍下那个人，也可以在对峙时放下相机，回应熟悉的敲击声。');
  }
  panel.showModal();
}
for(let i=0;i<3;i++)id('negative'+i).onclick=()=>{selectPhoto(i);audio.click()};
id('backroom').onclick=()=>intoRoom(true);
id('retry').onclick=retry;id('reenter').onclick=replayFold;
function closePanel(){
  if(panel.open)panel.close();
  if(run.resumeRoute&&playing())route=run.resumeRoute;
  run.resumeRoute='';audio.pause(false);prev=0;canvas.focus({preventScroll:true})
}
panel.addEventListener('cancel',e=>{e.preventDefault();if(run.phase!=='end')closePanel()});
for(const k of ['close','back','putAway'])id(k).onclick=closePanel;
id('reveal').onclick=()=>{id('reveal').hidden=true;id('hint').hidden=false};
id('help').onclick=()=>show('guide');
id('volume').onclick=()=>{
  const a=audio.toggle();
  id('volume').setAttribute('aria-pressed',String(a));
  id('volume').setAttribute('aria-label',a?'关闭声音':'打开声音');
  canvas.focus({preventScroll:true});
};
document.addEventListener('fullscreenchange',()=>put('full',document.fullscreenElement?'还原':'全屏'));
id('full').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{say('当前窗口不支持全屏。',2,'')}};
id('latest').onclick=()=>show('photo');
id('start').onclick=()=>start(true);
for(const k of ['wander','again','restart'])id(k).onclick=()=>start(false);
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>{act(b.dataset.act);canvas.focus({preventScroll:true})};
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(panel.open){
    if(e.code==='KeyH'&&run.phase!=='end')closePanel();
    if(!id('photo').hidden){
      if(e.code==='Enter'&&e.target.tagName!=='A'){e.preventDefault();closePanel()}
      if(reel.length&&['ArrowLeft','ArrowRight'].includes(e.code)){
        e.preventDefault();selectPhoto((selected+(e.code==='ArrowLeft'?-1:1)+reel.length)%reel.length);
      }
    }
    return;
  }
  if(e.target.tagName==='BUTTON'&&['Enter','Space'].includes(e.code))return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(e.code))e.preventDefault();
  if(e.repeat)return;
  if(e.code==='KeyH'||e.code==='Escape'){if(run.phase!=='end')show('guide');return}
  if(run.phase==='opening'){
    if(body.classList.contains('loading'))return;
    if(['Enter','Space'].includes(e.code)){start(true);return}
    if(['KeyW','ArrowUp'].includes(e.code))start(false);
    else return;
  }
  if(!playing())return;
  if(e.code==='Space'&&route){route='';return}
  const code=directions[e.code]||e.code;
  if(insideRoom()){
    if(code==='KeyP'&&latest)show('photo');else dark.key(code);
    return;
  }
  if(folding()){
    if(code==='KeyP'&&latest){show('photo');return}
    const move={KeyW:'stride',KeyS:'reverse',KeyD:'right',KeyA:'left',KeyE:'knock',KeyF:'lens',Space:'lens',Enter:'knock'}[code];
    if(move)act(move);
    return;
  }
  if(code==='KeyE'&&answerable()){act('knock');return}
  if(['KeyW','KeyA','KeyS','KeyD'].includes(code))route='';
  keys.add(code);
  if(e.code==='KeyP'&&latest){show('photo');return}
  if(e.code==='KeyF'||e.code==='Space')act('lens');
  if(e.code==='KeyR')act('turn');
  if(e.code==='Enter')act('photo');
});
addEventListener('keyup',e=>keys.delete(directions[e.code]||e.code));
addEventListener('blur',stop);
document.addEventListener('visibilitychange',()=>{stop();prev=0;audio.pause(document.hidden||panel.open)});
canvas.oncontextmenu=e=>e.preventDefault();
function atDoor(x,y){
  target.set(.04,2.27,6.42).project(camera);
  if(target.z<0||target.z>1)return false;
  const half=Math.max(46,Math.min(.33*innerWidth,innerHeight*1.9/Math.max(2,player.z-6.42)));
  return Math.abs((target.x*.5+.5)*innerWidth-x)<half&&Math.abs((.5-.5*target.y)*innerHeight-y)<half*1.54;
}
canvas.onpointerdown=e=>{
  if(run.phase==='opening'&&!body.classList.contains('loading')&&e.button===0){
    if(atDoor(e.clientX,e.clientY))start(true);
    return
  }
  if(!playing())return;
  canvas.focus({preventScroll:true});
  if(insideRoom()){canvas.setPointerCapture(e.pointerId);dark.down(e);return}
  if(e.button===2){act('lens');return;}
  if(folding())fold.release();
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,len:0};
};
canvas.onpointermove=e=>{
  if(insideRoom()){dark.move(e);return}
  if(!drag||e.pointerId!==drag.id){
    const gate=run.phase==='opening'||run.phase==='court'&&!lens;
    canvas.style.cursor=gate&&camera&&atDoor(e.clientX,e.clientY)?'pointer':'';
    return;
  }
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  drag.x=e.clientX;drag.y=e.clientY;drag.len+=Math.abs(dx)+Math.abs(dy);
  if(drag.len>3)look(dx,dy);
};
canvas.onpointerup=e=>{
  if(insideRoom()){dark.release(e);return}
  if(!drag||e.pointerId!==drag.id)return;
  if(folding()){fold.release();drag=null;return}
  if(drag.len<6&&lens)act('photo');
  else if(drag.len<6&&run.phase==='court'){
    if(atDoor(e.clientX,e.clientY))route='gate';
    else if(route)route='';
  }
  drag=null;
};
canvas.onpointercancel=()=>{drag=null;dark?.cancel()};
const joystick=id('stick');
function moveStick(e){
  if(e.pointerId!==stickID)return;
  const r=joystick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const k=Math.min(1,.32*r.width/Math.max(.001,Math.hypot(x,y)));
  stick.x=x*k/(r.width*.32);stick.y=y*k/(r.width*.32);
  if(Math.abs(stick.x)<.17)stick.x=0;
  joystick.firstElementChild.style.transform='translate('+x*k+'px,'+y*k+'px)';
}
joystick.onpointerdown=e=>{route='';joystick.setPointerCapture(e.pointerId);stickID=e.pointerId;moveStick(e)};
joystick.onpointermove=moveStick;
joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=e=>{
  if(stickID===e.pointerId){stickID=null;stick.x=stick.y=0;joystick.firstElementChild.style.transform=''}
};
init().catch(problem);

