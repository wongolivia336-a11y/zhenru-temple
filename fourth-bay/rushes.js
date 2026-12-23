// The interventions follow the same clock as the game. The 35 mm inserts
// are still photographs. All zooms, tracking and rolls use a 3D camera.
import {MathUtils as M} from 'three';
const {smoothstep,lerp}=M;
const sheets={
  // start, stop, cutaway, sound cue
  gate:[[0,.72,'push','drum']],
  promise:[[0,.31,'look','swish'],[.31,.95,'fist','double'],[.95,1.26,'look','stick']],
  threshold:[[0,.44,'hall','swish'],[.44,.85,'look','stick'],[.85,1.27,'scar','metal']],
  blind:[[0,.24,'look','stick'],[.24,.56,'lens','metal'],[.56,.94,'black','drum']],
  ring:[[0,.28,'fist','stick'],[.28,.56,'look','swish'],[.56,1.03,'reverse','metal']],
  latch:[[0,.46,'lens','metal'],[.46,.74,'look','stick'],[.74,1.03,'black','drum']],
  silver:[[0,.31,'look','stick'],[.31,.63,'lens','metal'],[.63,.98,'red','drum']],
  back:[[0,.35,'lens','metal'],[.35,.71,'fist','double'],[.71,1.07,'look','stick']],
  duel:[[.19,.52,'look','stick'],[.52,.95,'lens','metal']],
  hand:[[0,.62,'fist','double'],[.62,.89,'black','stick']],
  reply:[[0,.34,'fist','stick'],[.34,.64,'look','swish']]
};
export function rushes(audio,reduced){
  const root=document.body,insert=document.getElementById('cutaway'),bar=document.getElementById('scope');
  const pref=document.getElementById('tempo');
  let active=null,last=-1,full=!reduced;
  function stop(){
    active=null;last=-1;root.classList.remove('scope');
    insert.removeAttribute('data-frame');bar.removeAttribute('data-cue');
  }
  function settings(){
    pref.textContent=full?'镜头　锣鼓版':'镜头　舒缓版';
    pref.setAttribute('aria-pressed',String(full));
  }
  settings();
  pref.onclick=()=>{full=!full;stop();settings()};
  function cue(name){
    if(!full)return;
    stop();active={cuts:sheets[name],elapsed:0};
    root.classList.add('scope');
    tick(0);
  }
  function tick(dt){
    if(!active)return;
    const {cuts}=active, t=active.elapsed+=dt;
    if(t>=cuts[cuts.length-1][1]){stop();return}
    const n=cuts.findIndex(([a,b])=>a<=t&&t<b);
    if(n===last||n<0)return;
    last=n;
    const [, ,frame,sound]=cuts[n];
    insert.dataset.frame=frame;bar.dataset.cue=frame;
    audio.foley(sound);
  }
  // Low side angle on the threshold. Cut on gaze to the scar in the timber.
  function compose(camera){
    if(!active||last<0)return false;
    const [start,end,shot]=active.cuts[last];
    if(shot==='push'){
      const t=(active.elapsed-start)/(end-start);
      const f=smoothstep(t,.03,.32)*(1-smoothstep(t,.75,1.));
      const look=camera.quaternion.clone();
      camera.lookAt(.045,1.993,4.60);
      camera.rotateZ(.042);
      camera.quaternion.slerp(look,1-f);
      camera.fov=lerp(camera.fov,camera.aspect<.9?12.3:7.6,f);
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      return true;
    }
    if(!['hall','scar'].includes(shot))return false;
    const mix=smoothstep((active.elapsed-start)/(end-start),0,.7);
    const portrait=camera.aspect<1;
    if(shot==='hall'){
      camera.position.set(-1.3+.4*mix,.99,5.83);camera.lookAt(3.18,2.13,1.35);
      camera.rotateZ(-.107);camera.fov=lerp(58,portrait?52:34,mix);
    }else{
      camera.position.set(3.22,2.23,2.47);camera.lookAt(3.2,2.25,1.37);
      camera.rotateZ(.05);camera.fov=lerp(portrait?48:33,portrait?25:16,mix);
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    return true;
  }
  return {cue,tick,stop,compose,full:()=>full};
}
