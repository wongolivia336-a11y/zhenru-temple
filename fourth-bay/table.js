// One continuous set. Close-ups and the establishing view share their props.
// Click targets are projected from the same camera that shot the frame.
import * as T from 'three';
import {props} from './props.js';
import {glass} from './plates.js';
import {u} from './light.js';
const {lerp,smoothstep,clamp}=T.MathUtils;
const {sin,PI}=Math;
const uvVertex='varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
function fluids(plate){
  const uniforms={plate:{value:plate},time:u.time,map:u.noiseMap,level:{value:0},
    taken:{value:0},peek:{value:0},after:{value:0},echo:{value:plate},timer:{value:10},anchor:{value:new T.Vector2(.5,.5)}};
  return new T.ShaderMaterial({uniforms,vertexShader:uvVertex,
    fragmentShader:`varying vec2 p;
      uniform sampler2D plate,map,echo;
      uniform float time,level,taken,timer,peek,after;
      uniform vec2 anchor;
      void main(){
        vec2 t=p*vec2(2.4,1.);
        vec2 r=(p-anchor)*vec2(2.4,1.);
        float d=length(r);
        float wave=sin(88.*d-20.*timer)*exp(-7.*abs(d-.64*timer)-1.47*timer);
        float water=texture2D(map,t*.045+vec2(.003*time,.005*time)).r;
        float blot=texture2D(map,t*.009+vec2(.004,.07)).r*.59+water*.41;
        vec2 a=p+vec2(.001*sin(water*6.+time),.003*wave);
        vec3 photo=texture2D(plate,vec2(a.x,(1.005+a.y*.99)/3.)).rgb;
        float f=smoothstep(.49,.72,level*1.4+blot*.48-.29*distance(p,vec2(.5)));
        vec2 h=(p-vec2(.3535,.144))*vec2(2.4,1.);
        float hole=length(h);
        vec2 through=vec2(.5165,.113)+h*vec2(2.18,1.744);
        vec3 behind=texture2D(plate,clamp(through,vec2(.32,.003),vec2(.71,.319))).rgb;
        behind*=mix(.27,1.32,peek);
        behind+=vec3(.9,.015,.002)*exp(-260.*hole)*(.8+.2*sin(time*5.));
        photo=mix(photo,behind,taken*(1.-smoothstep(.053,.061,hole)));
        vec2 uv=vec2(.5+(p.x-.5)*1.45,.5+(p.y-.5)*.48);
        vec3 trap=texture2D(echo,clamp(uv,0.,1.)).rgb;
        float ends=smoothstep(.35,.5,abs(uv.x-.5));
        trap=mix(trap,vec3(.045,.013,.007),(1.-.09*blot)*ends);
        photo=mix(photo,trap,after);
        vec3 blank=vec3(.32,.094,.035)*(.65+blot);
        vec3 c=mix(blank,photo,f);
        float line=abs(t.x-.42-.48*t.y+.104*(water-.5)+.019*wave);
        c+=vec3(.87,.77,.63)*(1.-smoothstep(.012,.081,line))*.21*(1.-.77*level);
        c+=vec3(.87,.73,.68)*max(0.,wave)*.32;
        c+=vec3(.38,.042,.01)*pow(abs(p.y-.5)*2.,20.)*(.27+.66*blot);
        gl_FragColor=vec4(c+.009*(water-.5),1.);
      }`});
}
function aperture(plate){
  const uniforms={plate:{value:plate},time:u.time,open:{value:0},beat:{value:0}};
  return new T.ShaderMaterial({uniforms,vertexShader:uvVertex,
    fragmentShader:`varying vec2 p;
    uniform sampler2D plate;
    uniform float time,open,beat;
    void main(){
      vec2 v=p*2.-1.;
      float d=length(v);
      float a=atan(v.y,v.x);
      float sector=fract((a+d*.46+open*1.21)*1.2732);
      vec3 iris=vec3(.15,.115,.087)*(.4+sector*.81)*(.15+1.21*d);
      iris+=vec3(.49,.31,.125)*(1.-smoothstep(.003,.032,sector))*.67;
      iris*=.27+.73*smoothstep(.39,.445,d);
      iris+=vec3(.65,.41,.20)*(1.-smoothstep(.0,.016,abs(d-.45)));
      float socket=max(abs(v.x),abs(v.y));
      iris+=vec3(.82,.48,.21)*(1.-smoothstep(.0,.014,abs(socket-.117)));
      float f=open*(.93+.038*cos(a*8.));
      vec3 eye=texture2D(plate,vec2(.375+v.x*.18,.828+v.y*.144)).rgb;
      vec3 c=mix(iris,eye*(1.06+.42*beat),1.-smoothstep(f-.014,f+.014,d));
      c+=vec3(.98,.081,.016)*exp(-19.*length(v-vec2(.12,.07)))*(.18+beat);
      c+=vec3(.69,.83,.94)*(.08+.036*sin(time))*(1.-smoothstep(.01,.16,abs(length(v-.13)-.72)))*smoothstep(.14,.7,v.y);
      gl_FragColor=vec4(c,1.);
    }`});
}
function fog(){
  const g=new T.BufferGeometry(),d=[];
  for(let j=0;j<800;j++)d.push(8*Math.random()-4,Math.random()*3.1,Math.random()*3-.86);
  g.setAttribute('position',new T.Float32BufferAttribute(d,3));
  return new T.Points(g,new T.ShaderMaterial({uniforms:{t:u.time},transparent:true,depthWrite:false,
    vertexShader:`uniform float t;varying float m;
      void main(){vec3 p=position;p.x+=.104*sin(t*.48+p.y*3.);p.y+=.14*cos(t*.58+p.x*3.);
        vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(2.5/-v.z,1.,2.6);m=smoothstep(.18,1.,-v.z)*(.11+.09*cos(t*1.52+p.x*8.));}`,
    fragmentShader:'varying float m;void main(){gl_FragColor=vec4(1.,.71,.44,m);}'}));
}
export function darkTable(plate,film){
  const stage=new T.Scene(),view=new T.PerspectiveCamera(48,1,.036,30);
  stage.background=new T.Color(0x10090b);stage.add(fog());
  const {mat,tray,stand,penny,keys,faces}=props(stage);
  const plates=glass(),dish=fluids(plate),iris=aperture(plate);
  const photo=new T.Mesh(new T.PlaneGeometry(1.815,.75625),dish);
  photo.position.z=.007;tray.add(photo);
  const lens=new T.Mesh(new T.CircleGeometry(.313,88),iris);
  lens.position.set(0,1.043,.86);stage.add(lens);
  const screen=new T.Mesh(new T.PlaneGeometry(1.414,1.414),new T.MeshBasicMaterial({map:plates.lower}));
  const stencil=new T.Mesh(screen.geometry,new T.MeshBasicMaterial({map:plates.upper,transparent:true,side:T.DoubleSide}));
  screen.position.z=.02;stand.add(screen,stencil);
  const hole=new T.Vector3(-.266,.75625*(-.356),.029);
  tray.localToWorld(hole);
  const tmp=new T.Vector3(),aim=new T.Vector3();
  const ray=new T.Raycaster();
  let dip=0,joined=0,turn=0,blink=0,freeze=0,take=1,fit=1,hit=0,k=-1,wind=0;
  let start=null,previous=0,motion=1,moving=0;
  const locs=[[0,2.05,5.4,0,.85,.24],[ -1.94,2.44,1.622,-2.294,.56,.437],
    [0,1.19,3.32,0,.865,.654],[1.817,1.104,2.94,2.26,.97,.23]];
  function load(s,reel,resume){
    peephole=0;
    plates.print(reel,s);turn=s.angle;joined=+s.together;dip=s.wet/3;blink=+(s.coin==='lens');
    freeze=wind=hit=0;fit=take=1;k=-1;previous=0;start=null;
    motion=film.full()&&!resume?0:1;moving=0;
  }
  function cue(result,index,pt){
    if(result==='wet'||result==='found'){
      dish.uniforms.timer.value=0;dish.uniforms.anchor.value.copy(pt||new T.Vector2(.36+.22*dip,.57));
    }
    if(result==='took')take=0;
    if(result==='fits')fit=0;
    if(['jam','aligned','pressed','straight','reverse','fits'].includes(result)){
      hit=1;k=index??-1;freeze=result==='jam'?1:0;
    }
  }
  function travel(to,from){
    if(to===from)return;
    start=[...locs[from]];previous=from;motion=film.full()?0:1;
    moving=to-from;
  }
  let peephole=0,echo;
  function lastPrint(frame){
    echo?.dispose();echo=new T.Texture(frame.image);echo.needsUpdate=true;
    dish.uniforms.echo.value=echo;
  }
  const eyelet=tray.localToWorld(new T.Vector3(-.266,-.269,.008));
  function render(renderer,s,station,aspect,dt,t,finale=null){
    const full=film.full(),narrow=clamp((1.3-aspect)/.87,0,1);
    const end=locs[station];
    motion=full?Math.min(1,motion+dt/(start?.43:1.17)):1;
    const f=smoothstep(motion,0,1);
    const diff=(x)=>lerp(start?start[x]:[.27,1.05,2.11,0,1.03,.66][x],end[x],f);
    const finish=station===2&&s.result&&full;
    if(finish)wind=Math.min(1,wind+dt/1.12);else wind=0;
    const swing=sin(motion*PI);
    view.position.set(diff(0)+(full?.012*sin(t*.7):0),diff(1)+.098*swing,diff(2)+.65*swing);
    aim.set(diff(3),diff(4),diff(5));
    let punch=smoothstep(wind,0,.31);
    view.position.z-=.9*punch;
    aim.y+=.18*punch;
    if(full)view.position.x+=.006*freeze*sin(94*t);
    function height(i){
      const [wide,tall]=[[46,73],[37,2.45],[49,1.92],[49,2.03]][i];
      if(i===0)return lerp(wide,tall,narrow);
      const distance=i===1?2.23:i===2?2.54:2.69;
      return Math.max(wide,360/PI*Math.atan(tall/(2*distance*aspect)));
    }
    view.fov=lerp(start?height(previous):23+25*narrow,height(station),f)-punch*17;
    if(station===0||previous===0&&motion<1){
      const blend=station===0?f:1-f;
      const extra=Math.max(0,3.64/(aspect*Math.tan(height(0)*PI/360))-5.1);
      view.position.z+=extra*blend;view.position.y+=extra*blend*.24;
    }
    // An inspection through the actual puncture, with the camera axis
    // perpendicular to the emulsion plane. On return the liquid shows
    // the counter-exposure made by the player's own run.
    const close=station===1&&s.peek&&!finale?1:0;
    peephole=full?lerp(peephole,close,1-Math.exp(-dt*9)):close;
    if(finale!==null){
      const pull=full?smoothstep(finale,0,1.13):1;
      view.position.set(-1.963,2.44,1.622);
      aim.set(-2.294,.56,.437);
      view.fov=lerp(7+7*narrow,height(1),pull);
      peephole=0;
    }else if(peephole>.0001){
      view.position.lerp(tmp.set(0,0,1.83).applyQuaternion(tray.quaternion).add(eyelet),peephole);
      aim.lerp(eyelet,peephole);
      view.fov=lerp(view.fov,3.55/Math.min(1,aspect),peephole);
    }
    view.aspect=aspect;view.lookAt(aim);
    view.rotateZ((station===1?-.045:station===2?.002:station===3?.025:-.032)*f
      +(moving>0?-.058:.058)*swing+(full?freeze*.027*sin(59*t):0));
    view.updateProjectionMatrix();view.updateMatrixWorld();
    const spring=full?1-Math.exp(-dt*13):1;
    dip=lerp(dip,s.wet/3,spring*.77);
    dish.uniforms.level.value=dip;dish.uniforms.timer.value+=dt;
    dish.uniforms.taken.value=+(s.coin!=='paper');
    dish.uniforms.peek.value=peephole;
    dish.uniforms.after.value=finale===null?0:smoothstep(finale,.29,.92);
    take=full?Math.min(1,take+dt*1.32):1;fit=full?Math.min(1,fit+dt*1.6):1;
    penny.visible=s.wet===3&&(s.coin==='paper'||s.coin==='hand'&&take<1||s.coin==='lens'&&fit<1);
    if(s.coin!=='lens'){
      const lift=s.coin==='paper'?0:smoothstep(take,0,.84);
      const fade=s.coin==='paper'?1:1-smoothstep(take,.78,1);
      penny.position.copy(hole);penny.position.lerp(view.position,.43*lift);
      penny.position.y+=.17*lift;
      penny.quaternion.copy(tray.quaternion).slerp(view.quaternion,lift);
      penny.rotateY(lift*PI*2);penny.scale.setScalar((.368+.59*lift)*fade);
    }else{
      penny.position.set(0,1.043,.888+.54*(1-smoothstep(fit,0,.67)));
      penny.rotation.set(0,0,PI*(1-fit));penny.scale.setScalar(1-smoothstep(fit,.72,1));
    }
    hit=Math.max(0,hit-dt*3.1);freeze=Math.max(0,freeze-dt*1.8);
    mat.uniforms.hit.value=hit*.21;
    blink=lerp(blink,s.coin==='lens'?smoothstep(fit,.53,1):0,spring);
    iris.uniforms.open.value=blink*(full?1-.82*Math.pow(Math.max(0,sin(t*1.28)),120):1);iris.uniforms.beat.value=hit;
    for(let i=0;i<4;i++){
      keys[i].position.z=.714-(i===k?.059*hit:0);
      faces[i].material.color.setHex(i===k&&hit>.12?0xff6a32:s.pressed.includes(i)?0xfba463:0xffffff);
    }
    turn=lerp(turn,s.angle,spring);joined=lerp(joined,+s.together,spring);
    stencil.position.set(.405*(1-joined),-.079*(1-joined),.028+.12*(1-joined));
    stencil.rotation.z=turn*PI*.5+.12*(1-joined);
    stencil.scale.setScalar(.72+.28*joined);
    if(renderer)renderer.render(stage,view);
  }
  function pick(x,y,s,station){
    const pos=new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight);
    ray.setFromCamera(pos,view);
    function near(obj,dx,dy,r=0){
      obj.getWorldPosition(tmp);tmp.project(view);
      const p=(tmp.x+1)*innerWidth/2,q=(1-tmp.y)*innerHeight/2;
      if(tmp.z>1||tmp.z<0)return false;
      return Math.hypot((x-p)/Math.max(dx,r),(y-q)/Math.max(dy,r))<=1;
    }
    if(station===0){
      // Closest visible prop in a wide shot. On very small screens the
      // text labels remain available below the table.
      const scale=Math.min(innerWidth/7,innerHeight/4.6);
      for(const [n,obj] of [[1,photo],[2,lens],[3,screen]]){
        if(near(obj,scale,scale*.99))return {name:'station',arg:n};
      }
    }
    if(station===1){
      if(penny.visible&&s.coin==='paper'&&near(penny,37,37))return {name:'take'};
      const hit=ray.intersectObject(photo)[0];
      if(s.peek||hit&&s.coin!=='paper'&&Math.hypot(hit.uv.x-.3535,(hit.uv.y-.144)/2.4)<.098)return {name:'peek'};
      if(hit)return {name:'wash',pt:hit.uv};
    }
    if(station===3){
      if(ray.intersectObjects([screen,stencil]).length)return {name:s.together?'rotate':'join',arg:1};
    }
    if(station===2){
      if(ray.intersectObject(lens).length)return {name:'fit'};
      let best=Infinity,index;
      const margin=Math.max(26,Math.min(innerWidth*.09,innerHeight*.086));
      for(let i=0;i<4;i++)if(near(faces[i],margin,margin)){
        const d=Math.abs(pos.x-tmp.x);
        if(d<best){best=d;index=i}
      }
      if(index!=null)return {name:'key',arg:index};
    }
    return null;
  }
  return {load,cue,travel,render,pick,lastPrint};
}
