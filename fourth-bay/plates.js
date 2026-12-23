// Printed and etched surfaces on the light table. Numbers below are in
// emulsion space: both portrait and landscape exposures fit the same carrier.
import * as T from 'three';

const TAU=Math.PI*2;
export function sheet(n,ratio=1){
  const el=document.createElement('canvas');el.width=n;el.height=Math.round(n/ratio);
  const c=el.getContext('2d');
  const texture=new T.CanvasTexture(el);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return {c,texture};
}
function disk(c,x,y,r,fill,stroke,width=3){
  c.beginPath();c.arc(x,y,r,0,TAU);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
function line(c,d,color,width=3,fill=false){
  const p=new Path2D(d);
  c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';
  if(fill){c.fillStyle=color;c.fill(p)}else c.stroke(p);
}
// Filigree, the switch bank and the diagram share exactly the same dies.
export function glyph(c,i,x,y,r,color,ground){
  c.save();c.translate(x,y);c.scale(r/50,r/50);
  if(i===0){
    line(c,'M-47 0 Q-3 -51 47 0 Q-3 51 -47 0Z',color,5);
    disk(c,0,0,19,color);disk(c,0,0,6,ground);
    disk(c,5,-6,3,ground);
    for(const n of [-1,0,1])line(c,'M'+n*17+' -29 l'+n*4+' -9',color,4);
  }else if(i===1){
    line(c,'M-14 40 Q-37 25 -42 -1 Q-41 -11 -33 -6 L-21 9 L-25 -28 Q-22 -38 -15 -30 L-9 -5 L-10 -40 Q-5 -49 1 -40 L4 -6 L6 -38 Q10 -45 16 -35 L17 -5 L24 -26 Q31 -32 34 -24 L32 9 Q29 31 19 40Z',color,4,true);
    line(c,'M-15 12 Q0 6 8 25 M-7 0 L21 6 M-9 33 L15 33',ground,4);
  }else if(i===2){
    line(c,'M18 -42 A44 44 0 1 0 42 19 A37 37 0 0 1 18 -42Z',color,3,true);
    line(c,'M25 -23 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3Z',color,3,true);
  }else{
    disk(c,0,0,40,null,color,5);
    disk(c,0,0,32,null,color,2.5);
    for(let j=0;j<6;j++){
      line(c,'M-4 -32 L17 -1',color,4);c.rotate(TAU/6);
    }
    disk(c,0,0,5,color);
  }
  c.restore();
}
export function medallion(i){
  const {texture,c}=sheet(192);
  disk(c,96,96,95,'#20130f','#c5a26c',6);
  disk(c,96,96,83,null,'#a97942',2);
  glyph(c,i,96,96,70,'#f5d59a','#150d09');
  return texture;
}
function photo(c,frame,size,opacity){
  const im=frame.image,w=im.naturalWidth,h=im.naturalHeight;
  if(!w||!h)return;
  const s=Math.min(w,h);
  const left=Math.max(0,Math.min(w-s,w*(frame.center??.5)-s*.5));
  c.save();c.globalAlpha=opacity;
  c.drawImage(im,left,(h-s)*.5,s,s,0,0,size,size);c.restore();
}
const xy=[[256,256],[768,256],[768,768],[256,768]];
function eyelet(c,x,y){
  disk(c,x,y,58,'#372011','#f6de9c',6);
  disk(c,x,y,48,'#d8a558','#ad722d',3);
  c.fillStyle='#331c13';c.fillRect(x-18,y-18,36,36);
  for(let j=0;j<4;j++)disk(c,x+Math.sin(j*TAU/4)*34,y+Math.cos(j*TAU/4)*34,5,'#563414');
}
function outline(c,accent){
  c.strokeStyle=accent;c.lineWidth=5;c.strokeRect(22,22,980,980);
  for(let x=53;x<1010;x+=42){
    c.fillStyle=accent;c.fillRect(x,36,22,11);c.fillRect(x,977,22,11);
  }
}
function printBase(c,reel,s){
  c.fillStyle='#fbe6b4';c.fillRect(0,0,1024,1024);
  photo(c,reel[0],1024,.46);
  outline(c,'#3c3122');
  for(let n=0;n<4;n++){
    const [x,y]=xy[n];
    disk(c,x,y,114,'#eed398','#3e2519',5);
    disk(c,x,y,101,'#241716','#9c724b',4);
    glyph(c,s.order[n],x,y,79,'#f8dca5','#231613');
  }
  // The red circular registration mark is half on each plate.
  c.beginPath();c.arc(512,117,51,Math.PI/2,Math.PI*1.5);
  c.lineWidth=15;c.strokeStyle='#9e1b11';c.stroke();
  disk(c,512,117,8,'#4f331b');
}
function printOverlay(c,reel){
  c.clearRect(0,0,1024,1024);
  photo(c,reel[1],1024,.21);
  c.fillStyle='rgba(161,55,22,.085)';c.fillRect(0,0,1024,1024);
  outline(c,'#833025');
  c.beginPath();c.arc(512,117,51,-Math.PI*.5,Math.PI*.5);
  c.lineWidth=15;c.strokeStyle='#b3140b';c.stroke();
  const stitch='M96 124 C111 178 135 207 171 198 M365 256 Q506 213 655 256 M768 368 C725 472 834 603 768 655 M656 768 Q490 818 369 768 M173 835 Q139 853 133 891';
  for(const [color,width] of [['#ffe5af',25],['#88130e',18],['#e94019',8]])line(c,stitch,color,width);
  for(const [x,y] of xy){
    disk(c,x,y,114,null,'#9f1a0e',12);
    disk(c,x,y,120,null,'#ee4522',3);
  }
  eyelet(c,101,124);
  c.save();c.translate(131,896);c.rotate(.63);
  line(c,'M0 -54 Q-25 -45 0 88 Q25 -45 0 -54Z','#210f0a',5,true);
  line(c,'M0 -43 Q-10 -39 0 -10 Q10 -39 0 -43Z','#edc296',5,true);c.restore();
  // A crimson tail and a small needle end, no alphabetic combination.
}
export function glass(){
  const lower=sheet(1024),upper=sheet(1024);
  return {lower:lower.texture,upper:upper.texture,print(reel,s){
    printBase(lower.c,reel,s);printOverlay(upper.c,reel);
    lower.texture.needsUpdate=upper.texture.needsUpdate=true;
  }};
}
export function slip(s){
  const {c,texture}=sheet(640,3.2);
  c.fillStyle='#ddc08a';c.fillRect(0,0,640,200);
  c.globalAlpha=.9;
  for(let i=0;i<4;i++){
    disk(c,124+i*139,101,57,'#2d1c14','#edd7a3',4);
    glyph(c,s.order[i],124+i*139,101,48,'#f6d69f','#220f0b');
    if(i<3)line(c,'M'+(180+139*i)+' 101h26','#a21c10',8);
  }
  c.save();c.translate(39,99);c.scale(.51,.51);eyelet(c,0,0);c.restore();return texture;
}
