import {strict as assert} from 'node:assert';
import {foldRules} from './folds.mjs';
const f=foldRules([-6.5,-3.9,1.2,6.5]);
assert.deepEqual(f.spans,[53,51,26]);
assert.deepEqual(f.stops,[104,117,130,143,155]);
const s=f.initial();
assert.equal(f.move(s,1),'blocked');
f.twist(s,-1,false);assert.equal(f.move(s,1),'pair');
assert.equal(f.move(s,1),'blocked');
// All 16 layouts are solvable. Turning the nearer chamber carries the rear one.
for(let a=-2;a<=1;a++)for(let b=-2;b<=1;b++){
  const p={...s,rot:[0,a,b]};
  for(let i=0;i<4&&!f.upright(p.rot[1]);i++)f.twist(p,1,false);
  assert.equal(p.rot[2]-p.rot[1],b-a);
  for(let i=0;i<4&&!f.ready(p);i++)f.twist(p,-1,true);
  assert.equal(f.move(p,1),'measure');
}
f.twist(s,1,false);assert.deepEqual(s.rot,[0,0,2]);
assert.equal(f.move(s,1),'blocked');
f.twist(s,-1,true);f.twist(s,-1,true);
assert.equal(f.move(s,1),'measure');
assert.equal(f.move(s,-1),'blocked');
for(const expected of ['early','early','answer','late']){
  assert.equal(f.knock(s),expected);
  assert.equal(f.move(s,1),expected==='late'?'repeat':'step');
}
assert.equal(s.repeats,1);assert.equal(s.step,0);assert.equal(s.misses,3);
for(const dir of [1,1,1,-1])f.move(s,dir);
assert.equal(f.knock(s),'answer');
assert.deepEqual(f.initial().rot,[1,-1,1]);
console.log('Fold joint, all 16 paired positions, false wall, reverse and reset OK');
