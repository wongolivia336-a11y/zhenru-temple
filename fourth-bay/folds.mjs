// Integer decimetres on the reconstruction's depth axis. These are stage
// marks, not a measured survey. The camera never needs a frame-perfect stop.
export function foldRules(postZ) {
  const z=postZ.map(x=>Math.round(x*10)).reverse();
  const spans=z.slice(1).map((v,i)=>z[i]-v);
  const [front,middle,rear]=spans;
  const start=front+middle, wall=start+rear;
  const stops=[start,start+Math.round(rear/2),wall,wall+Math.round(rear/2),start+middle];
  const upright=n=>((n%4)+4)%4===0;
  const initial=()=>({part:0,rot:[1,-1,1],step:0,misses:0,repeats:0});
  const ready=s=>s.part===0?upright(s.rot[0]):s.part===1?upright(s.rot[1])&&upright(s.rot[2]):s.step===2;
  function twist(s,direction,finder){
    if(s.part===0)s.rot[0]+=direction;
    if(s.part===1){
      // The paper model detaches the rear bay. Naked eyes turn both together.
      if(!finder)s.rot[1]+=direction;
      s.rot[2]+=direction;
    }
  }
  function move(s,dir){
    if(s.part<2){
      if(dir<0||!ready(s))return 'blocked';
      return ++s.part===1?'pair':'measure';
    }
    if(dir<0&&s.step===0)return 'blocked';
    s.step+=dir;
    if(s.step>=stops.length-1){s.step=0;s.repeats++;return 'repeat'}
    return 'step';
  }
  function knock(s){
    if(s.part!==2)return 'blocked';
    if(ready(s))return 'answer';
    s.misses++;return stops[s.step]<wall?'early':'late';
  }
  return {spans,start,wall,stops,initial,upright,ready,twist,move,knock};
}
