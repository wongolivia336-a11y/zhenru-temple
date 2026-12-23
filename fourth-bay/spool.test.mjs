import assert from 'node:assert/strict';
import {use,newRoll,resetLatch} from './spool.mjs';
for(let n=0;n<16;n++){
  for(const backwards of [false,true]){
    const s=newRoll(n);
    const key=i=>use(s,'key',i);
    function wash(){
      assert.equal(use(s,'fit'),'empty');
      assert.equal(use(s,'take'),'dry');
      for(let i=0;i<3;i++)use(s,'wash');
      assert.equal(use(s,'take'),'took');
      assert.equal(use(s,'take'),'dry');
      assert.equal(use(s,'fit'),'fits');
      assert.equal(use(s,'fit'),'empty');
    }
    function align(){
      assert.equal(use(s,'rotate',-s.angle),'dry');
      assert.equal(use(s,'join'),'joined');
      const d=s.angle;
      assert.equal(use(s,'rotate',d),'turned');
      assert.equal(use(s,'rotate',d),'turned');
      assert.equal(use(s,'rotate',d),'aligned');
      assert.equal(use(s,'rotate',-1),'dry');
    }
    assert.equal(key(0),'empty');
    if(backwards){wash();assert.equal(key(0),'blind');align()}
    else {align();assert.equal(key(3),'empty');wash()}
    key(3);use(s,'undo');assert.equal(s.pressed.length,0);
    for(let i=0;i<3;i++)key(1);
    assert.equal(key(1),'jam');assert.equal(s.miss,1);
    assert.equal(s.pressed.length,0);
    const a=backwards?[...s.order].reverse():s.order;
    for(const i of a)key(i);
    assert.equal(s.result,backwards?'reverse':'straight');
    assert.equal(key(0),'wait');
    resetLatch(s);assert.equal(s.result,'');assert.equal(s.coin,'lens');
    for(const i of s.order)key(i);
    assert.equal(s.result,'straight');
  }
}
console.log('Darkroom OK: each clue first, four plates, both winding directions, jams and retries');
