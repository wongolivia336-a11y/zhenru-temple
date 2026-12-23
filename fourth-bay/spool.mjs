// The two plates can be examined independently. A single coin can only be
// in the photograph, in the player's hand, or seated in the old lens.
export const names=['眼','手','月','镜'];
export const turns=n=>(n%4+4)%4;
export function newRoll(seed=0){
  const order=[[0,2,1,3],[2,3,0,1],[1,0,3,2],[3,1,2,0]][turns(seed)];
  return {
    coin:'paper',wet:0,together:false,registered:false,angle:seed%2?-1:1,
    order,pressed:[],miss:0,result:''
  };
}
export function use(s,verb,key){
  if(s.result)return 'wait';
  switch(verb){
    case 'wash':
      if(s.wet<3){s.wet++;return s.wet===3?'found':'wet'}
      return 'dry';
    case 'take':
      if(s.coin!=='paper'||s.wet<3)return 'dry';
      s.coin='hand';return 'took';
    case 'fit':
      if(s.coin!=='hand')return 'empty';
      s.coin='lens';return 'fits';
    case 'join':
      if(s.together)return 'dry';
      s.together=true;return 'joined';
    case 'rotate':
      if(!s.together||s.registered||![1,-1].includes(key))return 'dry';
      s.angle+=key;
      if(turns(s.angle))return 'turned';
      s.registered=true;return 'aligned';
    case 'undo':
      s.pressed.pop();return 'undone';
    case 'key':
      if(s.coin!=='lens')return 'empty';
      if(!s.registered)return 'blind';
      if(!Number.isInteger(key)||key<0||key>3)return 'dry';
      s.pressed.push(key);
      if(s.pressed.length<4)return 'pressed';
      const line=s.pressed.join('');
      if(line===s.order.join(''))return s.result='straight';
      if(line===[...s.order].reverse().join(''))return s.result='reverse';
      s.miss++;s.pressed=[];return 'jam';
  }
  return 'dry';
}
export function resetLatch(s){s.result='';s.pressed=[];s.miss=0}
