import * as T from 'three';
import {u} from './light.js';
import {POST_Z} from './hall-parts.js';

// Expose a 4:5 portrait without changing the active viewport or using a webcam.
export function reversePortrait(renderer,scene,people,player,run,time){
  const w=768,h=960,rt=new T.WebGLRenderTarget(w,h);
  const frame=renderer.getRenderTarget(), paper=u.view.value,echo=u.echo.value;
  // Put the optical centre exactly at the rear column row. The impossible
  // camera looks back toward the entrance, down the player's actual sightline.
  const standing={...player,z:POST_Z[0]+2.17};
  const cam=new T.PerspectiveCamera(34,w/h,.03,150);
  const pixels=new Uint8Array(4*w*h);
  try{
    const s=people.poseForReturn(standing,time);
    cam.position.set(player.x-.096*s,2.155,POST_Z[0]);
    cam.lookAt(player.x+.12*s,1.96,standing.z);
    u.view.value=1;u.echo.value=1;
    renderer.setRenderTarget(rt);
    renderer.render(scene,cam);
    renderer.readRenderTargetPixels(rt,0,0,w,h,pixels);
  } finally {
    renderer.setRenderTarget(frame);rt.dispose();
    u.view.value=paper;u.echo.value=echo;people.position(time,run,player);
  }
  const page=document.createElement('canvas');page.width=w;page.height=h;
  const ctx=page.getContext('2d'),img=ctx.createImageData(w,h);
  for(let i=0;i<h;i++)img.data.set(pixels.subarray((h-1-i)*w*4,(h-i)*w*4),i*w*4);
  ctx.putImageData(img,0,0);
  const g=ctx.createRadialGradient(w*.5,h*.43,h*.22,w*.5,h*.43,h*.71);
  g.addColorStop(0,'rgba(9,8,5,0)');g.addColorStop(1,'rgba(4,3,1,.68)');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  return page.toDataURL('image/jpeg',.955);
}

// A contact sheet assembled from the player's own successful exposures.
export function printStrip(reel){
  const page=document.createElement('canvas'), w=1320,h=698;
  page.width=w;page.height=h;
  const c=page.getContext('2d');
  c.fillStyle='#161512';c.fillRect(0,0,w,h);
  c.fillStyle='#d5cbb6';
  c.font='27px serif';c.fillText('第四间   /   真如寺',42,54);
  c.textAlign='right';c.font='21px monospace';c.fillText('SHUTTER 02     FILM 03',w-42,53);
  c.textAlign='left';
  for(let i=0;i<30;i++){
    for(const y of [81,637])c.fillRect(43+i*42,y,22,14);
  }
  for(let i=0;i<3;i++){
    const img=reel[i].image;
    const x=42+416*i,y=118,scale=Math.max(400/img.naturalWidth,446/img.naturalHeight);
    c.save();c.beginPath();c.rect(x,y,400,446);c.clip();
    const full=img.naturalWidth*scale,center=reel[i].center??.5;
    const px=Math.min(x,Math.max(x+400-full,x+200-center*full));
    c.drawImage(img,px,y+(446-img.naturalHeight*scale)/2,full,img.naturalHeight*scale);
    c.restore();c.fillStyle=i===2?'#f1c470':'#d0c6b4';c.font='22px monospace';
    c.fillText('0'+(i+1)+'    '+reel[i].tag,x,603);
  }
  return page.toDataURL('image/jpeg',.94);
}
