import {MathUtils as M} from 'three';
import {POST_Z} from './hall-parts.js';
import {foldRules} from './folds.mjs';
import {theatre} from './theatre.js';

const f=foldRules(POST_Z),number=dm=>(dm/10).toFixed(1);
const {lerp,clamp,smoothstep}=M;
// Positions follow the three model spans. Discrete stops in the last bay keep
// the puzzle solvable with one thumb, without timing a counter at 13.0.
export function passage(texture,reduce,{film,audio,lens,setLens,say,cut,develop}){
  let stage,state,motion,drift,joystickReady,queued;
  function open(){
    stage??=theatre(texture,f.spans,reduce);
    state={...f.initial(),angles:[0,0,0],pairMix:0,walkMix:0,measure:0,
      impact:0,strength:0,reveal:0,roll:0};
    drift=0;joystickReady=false;queued=null;
    setLens(false);audio.bend(1);cut();
    say('我脚底下这面墙，刚才是地。',4.4);
    transition('entry',.91,{from:[0,0,0]});
  }
  function transition(kind,seconds,data={}){
    const duration=reduce&&kind!=='reveal'?.1:seconds;
    motion={kind,elapsed:0,duration,...data};
    drift=0;
  }
  function blocked(){
    audio.miss();
    say(state.part===0?'脚碰不到地，我走不了。':state.part===2?'身后是刚才的柱子。':'两段红线，一段都不能断。',2.7);
  }
  function act(action){
    if(motion){
      // Keep one extra quarter-turn when the player double-taps a joint.
      if(motion.kind==='twist'&&(action==='right'||action==='left'))queued=action;
      return;
    }
    const s=state;
    if(action==='lens'){
      setLens(!lens());audio.frame(lens());
      if(s.part===2&&lens())say('你还记得柱子上那道月牙吗？',3.2);
      if(s.part===1&&!f.ready(s))say(lens()?'只转我脚下这间。':'近处一动，远处也跟着动。',2.7);
      return;
    }
    if(action==='turn')return;
    if(s.part<2&&(action==='left'||action==='right')){
      const dir=action==='left'?1:-1;
      const from=[...s.angles];
      f.twist(s,dir,lens());
      audio.bend(dir);transition('twist',.49,{from,dir});return;
    }
    if(action==='stride'||action==='reverse'){
      const dir=action==='stride'?1:-1;
      const move=f.move(s,dir);
      if(move==='blocked'){blocked();return}
      if(move==='step'||move==='repeat'){
        const from=s.measure,to=((move==='repeat'?f.stops[f.stops.length-1]:f.stops[s.step])-f.start)/10;
        audio.step(true,dir);
        transition(move,.64,{from,to});return;
      }
      setLens(false);audio.frame(false);
      transition(move,move==='pair'?2.18:2.62,{last:-1});
      return;
    }
    if(action==='knock'&&s.part===2){
      const result=f.knock(s);
      if(result==='answer'){
        audio.knock();setLens(false);
        say('咚。咚。',2.6,'我');
        transition('reveal',2.83,{beat:0});
      }else{
        audio.miss();state.impact=.36;
        say(result==='early'?'只有一声。还没到后墙。':'声音从你背后传来的。',2.8,'');
      }
      return;
    }
    if(action==='photo')say('手指离开快门。说好只拍两张。',2.7);
  }
  function drag(dx){
    if(motion||state.part>1)return;
    drift+=dx;
    if(Math.abs(drift)>clamp(innerWidth*.082,32,68)){
      act(drift<0?'left':'right');drift=0;
    }
  }
  function stick(x,y){
    if(Math.hypot(x,y)<.22){joystickReady=true;return}
    if(!joystickReady||motion||Math.max(Math.abs(x),Math.abs(y))<.47)return;
    joystickReady=false;
    if(Math.abs(x)>Math.abs(y)&&state.part<2)act(x<0?'left':'right');
    else if(Math.abs(y)>.47)act(y<0?'stride':'reverse');
  }
  function tick(dt){
    const s=state,m=motion;
    s.impact=Math.max(0,s.impact-dt*2.8);
    if(!m)return;
    m.elapsed+=dt;
    const t=clamp(m.elapsed/m.duration,0,1);
    const ease=smoothstep(t,0,1);
    s.tracking=film.full()&&(m.kind==='pair'||m.kind==='measure')?Math.sin(Math.PI*t):0;
    s.snap=film.full()&&m.kind==='entry'?Math.sin(Math.PI*t):0;
    s.macro=film.full()&&m.kind==='reveal'?smoothstep(t,.415,.505)*(1-smoothstep(t,.62,.69)):0;
    if(m.kind==='entry'||m.kind==='twist'){
      const kick=reduce?0:Math.sin(Math.PI*t)*(.054*t);
      s.angles=s.rot.map((r,i)=>lerp(m.from[i],r,ease+kick));
      s.roll=(m.dir||1)*Math.sin(Math.PI*t);
    }else if(m.kind==='pair'||m.kind==='measure'){
      const i=Math.floor(t*7);
      if(m.last!==i){
        m.last=i;audio.step(true,i%2?1:-1);
        if(i===3||(i===4&&m.kind==='measure'))audio.click();
      }
      if(m.kind==='pair')s.pairMix=ease;else s.walkMix=ease;
      s.strength=Math.sin(Math.PI*t);
    }else if(m.kind==='reveal'){
      s.reveal=reduce?+(t>.29):smoothstep(t,.27,.41);
      if(!m.beat&&t>.30){
        m.beat++;audio.knock();audio.latch();s.impact=.84;
        say('咚。咚。',2,'墙里');
      }
      if(m.beat===1&&t>.68){
        m.beat++;audio.unknown();film.cue('latch');
        say('这声快门，谁按的？',1.6,'我');
      }
    }else{
      s.measure=lerp(m.from,m.to,ease);s.strength=Math.sin(t*Math.PI);
    }
    if(t<1)return;
    motion=null;
    if(m.kind==='twist'){
      if(queued){
        const next=queued;queued=null;act(next);return;
      }
      if(f.ready(s)){
        s.impact=.57;audio.latch();
        say(s.part===0?'我能走了。跟上。':'你看，线接上了。',2.36);
      }else if(s.part===1&&f.upright(s.rot[1])&&!lens()){
        say('我还是倒着的。试试从镜头里看。',3.9);
      }else audio.click();
    }
    if(m.kind==='step'&&lens()&&f.ready(s))audio.match();
    if(m.kind==='pair')say('我没动。是整间屋子在转。',3.8);
    if(m.kind==='measure'){
      say('这座殿，连头带尾只有十三米。',5.1);
      audio.loop();
    }
    if(m.kind==='repeat'){
      s.measure=0;cut();film.cue('ring');audio.bend(-1);
      say('又回到这根柱子了。最后一跨很短。',4.3);
    }
    if(m.kind==='reveal')develop();
  }
  function view(){
    const s=state,ready=f.ready(s);
    const walking=motion&&['measure','pair','step','repeat','reveal'].includes(motion.kind);
    const measuring=s.part===2,far=lens()&&s.part===1;
    const stage='第三间 · '+(measuring?'叩墙':s.part===0?'倒廊':'连环');
    let task,mode,lead='';
    if(s.part===0){
      task=ready?'红线已接，向前走':'转动廊道，让阿禾站回地面';
      mode='前跨';
    }else if(s.part===1){
      task=ready?'两跨已接，沿线前行':far?'镜中只转远跨，让她站直':'接上脚下的红线，留意远处';
      mode=far?'远跨独转':'两跨同转';
      if(!ready&&f.upright(s.rot[1])&&!far)lead='lens';
    }else{
      task=lens()?(ready?'月已圆，叩墙':'挪动脚步，把两道月牙拼圆'):'找到后墙，或举机找月牙';
      mode='进深  '+number(Math.round(f.start+s.measure*10))+' m';
    }
    if(!measuring&&ready)lead='stride';
    if(measuring&&ready&&lens())lead='knock';
    if(walking){
      if(motion.kind==='pair'){task='沿红线进入中跨';mode='前跨  '+number(f.spans[0])+' m'}
      if(motion.kind==='measure'){task='走过中跨';mode='中跨  '+number(f.spans[1])+' m'}
      if(['step','repeat'].includes(motion.kind))task='听脚步。';
      if(motion.kind==='reveal')task='墙的另一边……';
    }
    const guide=s.part===0?'看黄雨衣的双脚。按 A、D 或点左旋、右旋，等脚下的线落在正下方，再前行。':
      s.part===1?'放下相机转动近跨，把近处的红线接到脚下。再举机，只转远跨，直到阿禾站直。两段都对好才可以走。':
      '前两跨合计 10.4 米，后跨只有 2.6 米。举机迈步，直到两道月牙拼圆。在进深 13.0 米处点「叩墙」。走过头可以退回来。';
    return {stage,task,mode,guide,lead,walking,measuring,busy:!!motion,ready,
      beyond:measuring&&s.measure>f.spans[2]/10+.001};
  }
  return {open,act,tick,view,drag,stick,release(){drift=0},counts(){return [state.misses,state.repeats]},
    draw(renderer,aspect,time,v){stage.draw(renderer,state,aspect,time,v)}};
}
