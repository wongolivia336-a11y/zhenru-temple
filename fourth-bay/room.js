import {newRoll,names,use,resetLatch} from './spool.mjs';
import {darkTable} from './table.js';
import {slip} from './plates.js';

const stationNames=['暗房','显影盘','木匣相机','看片架'];
const node=id=>document.getElementById(id);
const set=(k,text)=>{if(node(k).textContent!==text)node(k).textContent=text};
const el=(tag,content)=>{const b=document.createElement(tag);b.textContent=content;return b};
const printed=s=>s.order.map(i=>names[i]).join('、');
export function room(plate,film,audio,say,leave){
  const area=node('bench'),verbs=node('verbs'),bank=node('bank'),sketch=node('sketch');
  let table,s,station=0,busy=0,wait=0,drag=null,delay=0;
  let on=false;
  const button=(parent,id,label,key,title)=>{
    const b=el('button',label);b.id=id;b.type='button';
    if(title)b.setAttribute('aria-label',title);
    if(key)b.append(el('kbd',key));
    parent.append(b);return b;
  };
  function init(reel,resume=false){
    table??=darkTable(plate,film);
    if(!resume||!s){
      s=newRoll(Math.round(1000*reel[0].center)+Math.round(1000*reel[1].center));
    }else resetLatch(s);
    table.load(s,reel,resume);
    s.peek=false;drag=null;wait=delay=0;station=resume?2:0;on=true;
    busy=film.full()&&!resume?1.17:0;
    area.classList.toggle('locked',busy>0);
    area.hidden=false;document.body.classList.add('darkroom');
    sketch.hidden=true;
    if(s.registered)record();
    say(resume?'把那段声音，倒过来放一次。':'那张相纸，怎么有我的手？',4.2);
    audio.foley('drum');drawUI();
  }
  function close(){
    on=false;area.hidden=true;drag=null;node('scene').style.cursor='';
    document.body.classList.remove('darkroom','examining');
  }
  function record(){
    const map=slip(s);
    node('proof').src=map.image.toDataURL();map.dispose();
    node('proof').alt='铜钱到针尖的次序，'+printed(s);
  }
  function go(n){
    if(n===station||s.result||busy>.02)return;
    s.peek=false;table.travel(n,station);station=n;busy=film.full()?.43:0;area.classList.toggle('locked',busy>0);
    drag=null;audio.foley('swish');
    if(n===0)say('红灯又亮了。',1.7,'');
    if(n===1)say(s.coin==='paper'?'红水底下好像有什么。':'纸上破了一个洞。',2.4,'我');
    if(n===2)say(s.coin==='paper'?'镜头上有个方孔。':s.coin==='hand'?'孔的大小，和那枚钱一样。':'眼睛在等一段声音。',2.45,'我');
    if(n===3)say(s.registered?'针也可以往回穿。':'前一张有图，后一张有线。',2.7);
    drawUI();
  }
  function label(){
    if(s.result)return s.result==='straight'?'镜头里，有人往前走':'门里的人在往回走';
    if(station===1){
      if(s.peek)return '隔着方孔，另一台相机正对着你';
      if(s.coin!=='paper')return '方孔钱已离开相纸';
      if(s.wet<3)return '来回划过相纸，让影像浮出来';
      return '摸一摸她腕上那枚钱';
    }
    if(station===3){
      if(s.registered)return '从方孔钱出发，沿红线读到针尖';
      if(!s.together)return '把第二张底片盖上去';
      return '旋转上层，让两个半圈合成圆';
    }
    if(station===2){
      if(s.coin==='paper')return '镜心缺了一枚方孔钱';
      if(s.coin==='hand')return '把方孔钱嵌进镜头';
      if(!s.registered)return '去看片架找按键的顺序';
      return s.miss&&!s.pressed.length?'卡住了。再看一遍红线':'沿线按下四枚铜钮';
    }
    if(s.coin==='paper')return '查看桌上的物件，找阿禾的手';
    if(!s.registered)return '把两张底片放到一起看看';
    return '老相机在等你';
  }
  function drawUI(){
    if(!on)return;
    set('chapter',stationNames[station]);set('bookMark','幕间');
    set('objective',label());set('inventory',s.coin==='hand'?'方孔钱':s.coin==='lens'?'钱已入镜':'');
    area.dataset.station=String(station);
    area.dataset.state=s.result||'open';
    document.body.classList.toggle('examining',station!==0);
    verbs.replaceChildren();bank.replaceChildren();
    sketch.hidden=!(s.registered&&station===2&&!s.result&&s.miss>0);
    node('inventory').hidden=s.coin==='paper'||!!s.result;
    if(s.result)return;
    const doIt=(id,label,key,verb,arg)=>{
      button(verbs,id,label,key).onclick=()=>execute(verb,arg);
    };
    if(station===0){
      for(let i=1;i<=3;i++)doIt('station'+i,stationNames[i],i,'station',i);
    }else{
      doIt('returnDesk','退开','Q','station',0);
      if(station===1&&s.coin==='paper'&&s.wet<3)doIt('swirl','晃动水盘','E','wash');
      if(station===1&&s.wet===3&&s.coin==='paper')doIt('lift','取钱','E','take');
      if(station===1&&s.coin!=='paper'){
        doIt('toPlates','看片架','D','station',3);
        doIt('peep',s.peek?'移开':'窥孔','E','peek');
      }
      if(station===3){
        if(!s.together)doIt('stack','叠片','E','join');
        else if(!s.registered){
          doIt('ccw','左旋','A','rotate',1);
          doIt('cw','右旋','D','rotate',-1);
        }else doIt('toLens','看相机','E','station',2);
      }
      if(station===2){
        if(s.coin==='paper')doIt('toTray','显影盘','E','station',1);
        else if(s.coin==='hand')doIt('seat','嵌入','E','fit');
        else if(!s.registered)doIt('toPlates','看片架','E','station',3);
        else{
          for(let i=0;i<4;i++){
            const b=button(bank,'tone'+i,names[i],i+1,'铜钮 '+names[i]);
            b.onclick=()=>execute('key',i);
          }
          if(s.pressed.length)doIt('undoTone','退一音','⌫','undo');
          else doIt('toPlates','看红线','E','station',3);
        }
      }
    }
    set('melody',s.pressed.map(i=>names[i]).join('　'));
    node('melody').hidden=station!==2||!s.pressed.length;
  }
  function execute(action,arg,pt){
    if(!on||s.result||busy>.02)return;
    if(action==='station'){go(arg);return}
    if(action==='peek'){
      s.peek=!s.peek;
      if(s.peek){
        audio.foley('swish');audio.knock(.42);
        say('从针尖，退回钱眼。听见我，就敲两下。',6,'墙里');
      }else{audio.click();say('孔后面也有人。',2.1,'我')}
      drawUI();return;
    }
    if(action==='wash'&&s.wet===3){
      say(s.coin==='paper'?'红绳末端，那枚钱动了。':'钱背后，什么都没有。',2,'我');return;
    }
    if(action==='fit'&&s.coin==='lens'){
      say(s.registered?'听一遍。再倒着听一遍。':'镜头里有只眼睛。先去看片架。',2.3);return;
    }
    if(action==='rotate'&&s.registered){
      say('从方孔钱到针尖。倒过来，又会怎样？',3.8,'我');return;
    }
    const result=use(s,action,arg);
    table.cue(result,arg,pt);
    switch(result){
      case 'wet':audio.foley('water');delay=.12;say(s.wet===1?'是一截黄袖子。':'再晃一下。',2.1,'我');break;
      case 'found':audio.foley('water');audio.match();say('这枚钱，昨天就丢了。',3.1);break;
      case 'took':audio.foley('metal');say('从相纸里，摸出了一枚湿钱。',3.2,'我');break;
      case 'joined':audio.foley('slide');say('两道半圆，在片边。',2.6);break;
      case 'turned':audio.click();break;
      case 'aligned':audio.latch();record();say('从钱眼穿过去，一直走到针尖。',4);break;
      case 'fits':audio.foley('metal');audio.loop();say('你看。它也眨眼了。',3);break;
      case 'empty':audio.miss();say('这台相机，少了一只眼。',2.5);break;
      case 'blind':audio.miss();say('片子还没对上。',2.3);break;
      case 'undone':audio.click();break;
      case 'pressed':audio.note(arg);say(names[arg]+'。',.68,'');break;
      case 'jam':audio.miss();audio.foley('stick');say('红线断了。从头再来。',2.4);break;
      case 'straight':case 'reverse':
        audio.note(arg);audio.latch();
        say(result==='straight'?'镜头后面，有一条路。':'原来，还能走回来。',2.1);
        wait=film.full()?1.86:.62;break;
    }
    drawUI();
  }
  function key(code){
    if(!on||s.result)return;
    const n=Number(code.match(/^(?:Digit|Numpad)([1-4])$/)?.[1]);
    if(n){
      if(!station&&n<=3)go(n);
      else if(station===2)execute('key',n-1);
      return;
    }
    if(code==='KeyQ'&&station)go(0);
    if(code==='Backspace'&&station===2)execute('undo');
    if(['Enter','KeyE','Space'].includes(code)){
      if(!station)go(s.coin==='paper'?1:!s.registered?3:2);
      else if(station===3&&!s.registered&&s.together)execute('rotate',1);
      else if(!bank.childElementCount)verbs.lastElementChild?.click();
      return;
    }
    if(code==='KeyA'||code==='KeyD'){
      const dir=code==='KeyA'?-1:1;
      if(station===3&&s.together&&!s.registered)execute('rotate',-dir);
      else if(station===1&&s.coin!=='paper'&&dir===1)go(3);
      else go(station?(station+2+dir)%3+1:dir<0?1:3);
    }
  }
  function pointer(x,y){return table.pick(x,y,s,station)}
  function down(e){
    if(!on||busy>.02||s.result)return;
    const pick=pointer(e.clientX,e.clientY);
    drag={id:e.pointerId,pick,x:e.clientX,y:e.clientY,dist:0,moved:false};
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId){
      e.target.style.cursor=pointer(e.clientX,e.clientY)?'pointer':'';return;
    }
    const x=e.clientX,y=e.clientY;
    drag.dist+=Math.hypot(x-drag.x,y-drag.y);drag.x=x;drag.y=y;
    if(drag.dist>14)drag.moved=true;
    if(station===1&&s.wet<3&&drag.dist>Math.min(94,innerWidth*.158)&&delay<=0){
      const p=pointer(x,y);
      if(p?.name==='wash'){execute('wash',0,p.pt);drag.dist=0}
    }
  }
  function release(e){
    const p=drag;drag=null;
    if(!p||p.id!==e.pointerId||!p.pick||p.moved)return;
    execute(p.pick.name,p.pick.arg,p.pick.pt);
  }
  function tick(dt){
    busy=Math.max(0,busy-dt);delay-=dt;
    if(wait>0){
      const before=wait;wait-=dt;
      if(before>1.04&&wait<=1.04)film.cue(s.result==='reverse'?'back':'latch');
      if(wait<=0){close();leave(s.result==='reverse')}
    }
  }
  function guide(){
    if(station===0)return '桌上三处都能点。先去左边的显影盘找钱，右边的看片架找红线，中间的木匣相机需要两样东西。';
    if(station===1&&s.coin!=='paper')return '靠近钱留下的洞，可以听见另一条路的线索。去看片架，用两张底片读出顺序。';
    if(station===1)return '在水盘上来回划，或点三次「晃动水盘」。摸黄袖下的方孔钱，再把它嵌进相机。';
    if(station===3&&!s.registered)return '先叠片，再左右转动，让片边两道红色半圈在正上方拼成圆。';
    if(s.coin!=='lens'&&station===2)return s.coin==='paper'?'先看左边的水盘，试着让相纸显影。':'点镜头中间的方孔，或按「嵌入」。';
    if(!s.registered)return '去右边的看片架，让两张片子的半圈拼圆。';
    return '顺着红线从铜钱读到针尖。回到木匣前按「'+printed(s)+'」。针也能沿原路退回来。';
  }
  return {init,close,guide,key,tick,down,move,release,cancel(){drag=null},
    lastPrint(frame){table.lastPrint(frame)},
    replay(r,a,dt,t,finale){table.render(r,s,1,a,dt,t,finale)},
    draw(r,a,dt,t){
      table.render(r,s,station,a,dt,t);
      if(r&&busy<=0)area.classList.remove('locked');
    }};
}
