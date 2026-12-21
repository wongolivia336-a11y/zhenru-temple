import * as T from 'three';
import {makeRoofStudy} from '../reconstruction/roof-parameters.mjs';
import {plaqueMaterial} from '../reconstruction/surfaces.js';
import {populateDougongStudy} from '../model-fidelity.js';
import {POST_X,POST_Z,meshBox as box,meshCylinder as cyl,buildStoneBase,buildTaperedColumn,buildFrontPanels,buildRoof} from './hall-parts.js';
import {bake,paint,u} from './light.js';

const wood=paint(0x704d36),light=paint(0x906f55),black=paint(0x392d26),
  edge=paint(0x917556),stone=paint(0x9d9b90,2),grey=paint(0x666462,2),ash=paint(0x686363,1),
  sky=paint(0xbebebb,4),ochre=paint(0xc69d53,7),dark=paint(0x19171a,8);
const mats={stone,stoneDark:grey,stoneLight:paint(0xb5b1a5,2),wood,
  woodLight:light,woodDark:black,woodEdge:edge,wall:ash,wallShadow:grey,
  roof:paint(0x515052,3),roofSide:paint(0x666767,3),roofSun:paint(0x87837b,3)};
export const BAY=POST_Z[2]-POST_Z[1];
function group(name){const g=new T.Group();g.name=name;return g;}
function facade(g){
  buildFrontPanels(g,mats);
  for(const s of [1,-1]){
    // Layers just behind the narrow lattice. The central passage stays open.
    box(g,[3.4,3.46,.055],[s*4.88,3.89,6.32],black);
    for(let j=0;j<7;j++)box(g,[.026,3.56,.037],[s*(3.39+j*.483),3.93,6.47],light);
    for(let j=0;j<2;j++){
      const x=s*(1.41+j*.98);
      box(g,[.88,2.1,.02],[x,3.33,6.39],dark);
      for(const k of [-1,1])box(g,[.77,.022,.027],[x,1.49+.55*k,6.55],edge);
      const ring=new T.Mesh(new T.TorusGeometry(.055,.012,6,16),edge);
      ring.position.set(x-.28*s,1.98,6.59);g.add(ring);
    }
    for(let y of [1.1,2.19,3.92,4.43])box(g,[.125,.12,.042],[s*2.79,y,6.59],edge);
    box(g,[.18,.09,1.89],[s*.95,4.66,7.09],black);
  }
  box(g,[1.04,1.73,.125],[0,5.29,6.88],black);
}
function plaque(){
  // Keep the archive's vertical inscription and let it change with the lens.
  const original=plaqueMaterial();
  const sign=new T.Mesh(new T.PlaneGeometry(.91,1.56),new T.ShaderMaterial({
    uniforms:{glyphs:{value:original.map},view:u.view},
    vertexShader:`varying vec2 coord; void main(){
      coord=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`uniform sampler2D glyphs; uniform float view;
      varying vec2 coord;
      void main(){
        vec3 color=pow(texture2D(glyphs,coord).rgb,vec3(.4545));
        float value=dot(color,vec3(.26,.64,.10));
        gl_FragColor=vec4(mix(color*.51+.021,vec3(.057+value*.56),view),1.);
      }`
  }));
  original.dispose();
  sign.position.set(0,5.29,6.95);
  sign.name='法界真如';
  return sign;
}
function row(g,z,xs=POST_X){
  for(const x of xs){
    buildTaperedColumn(g,x,z,wood);
    cyl(g,.268,.268,.09,[x,.96,z],light,'columns',18);
    box(g,[.56,.12,.55],[x,5.84,z],black);
  }
  for(const y of [5.65,6.12,6.91])box(g,[13.53,y===5.65?.29:.2,.3],[0,y,z],y===6.12?black:wood);
}
function ceilings(g,a,b){
  let d=b-a,z=(a+b)/2;
  for(const x of POST_X)box(g,[.31,.33,d],[x,5.68,z],wood);
  for(const x of [-5.04,-4.10,4.10,5.04]){
    box(g,[.115,.14,d],[x,6.16,z],black);
  }
  box(g,[13.43,.18,d],[0,7.14,z],black);
  const count=Math.ceil(d/.4);
  for(let j=0;j<count;j++){
    box(g,[13.7,.105,.135],[0,6.98,a+(j+.5)*d/count],wood);
    if(j%3===0)for(let s of [-1,1])box(g,[3.49,.115,.117],[4.89*s,6.16,a+(j+.5)*d/count],wood);
  }
  for(let s of [-1,1]){
    box(g,[.14,1.45,d],[s*6.65,6.38,z],black);
    box(g,[.29,.21,d],[s*3.05,6.53,z],wood);
    box(g,[.11,.09,d],[s*6.34,5.34,z],light);
  }
}
function wall(g,a,b,s=1,windows=false){
  const w=b-a,z=(a+b)*.5;
  if(!windows){
    box(g,[.25,5.08,w],[6.57*s,3.22,z],ash);
    box(g,[.32,.47,w],[6.53*s,.92,z],grey);
    box(g,[.23,.13,w],[6.47*s,1.22,z],black);
  }else{
    // These openings belong to the impossible photographic corridor only.
    box(g,[.29,.82,w],[6.55*s,1.075,z],ash);
    box(g,[.25,.57,w],[6.55*s,5.47,z],ash);
    box(g,[.049,3.76,w-.58],[6.555*s,3.34,z],sky);
    for(const y of [1.43,5.26])box(g,[.35,.13,w],[6.49*s,y,z],wood);
    const panel=(w-.76)/4;
    for(let k=0;k<=20;k++){
      const heavy=k%5===0,span=heavy?.108:.027;
      box(g,[heavy?.21:.069,3.79,span],[6.476*s,3.36,a+.38+panel*k/5],heavy?wood:black);
    }
    for(let j=0;j<=16;j++){
      box(g,[j%8===0?.18:.067,j%8===0?.094:.024,w-.64],[6.473*s,1.48+j*.23,z],j%8===0?wood:black);
    }
    for(let e of [-1,1])box(g,[.19,3.86,.36],[6.50*s,3.3,z+e*(w-.36)/2],wood);
  }
  for(let e of [-1,1])box(g,[.15,4.9,.18],[6.34*s,3.2,z+e*w/2],black);
}
function back(g){
  box(g,[13.36,5.17,.2],[0,3.25,-6.43],ash);
  for(let y of [1.11,5.18])box(g,[13.3,.13,.18],[0,y,-6.24],wood);
  for(let x of [-5,-3.05,3.05,5])box(g,[.17,4.9,.15],[x,3.22,-6.23],black);
  for(let i=0;i<17;i++)box(g,[.321,3.28,.09],[(i-8)*.326,3.17,-4.58],i%2?wood:black);
  for(let s of [-1,1])for(let d of [-4.28,-3.4])box(g,[.21,.65,.21],[1.88*s,.99,d],black);
  box(g,[4.31,.27,1.31],[0,1.39,-3.82],wood);
  box(g,[4.44,.12,1.42],[0,1.57,-3.82],black);
}
function scar(z){
  const g=group('Lunar grain / fictional photographic mark');
  // A tapered surface decal on the two sight lines, following the column profile.
  for(const dir of [-1,1]){
    const pos=[],idx=[];
    for(let j=0;j<=72;j++){
      const t=j/72-.5,h=t*.334,r=.218-.0102*h;
      const bow=Math.max(0,Math.cos(t*Math.PI));
      const angle=dir*.79-.38*bow+.015*Math.sin(26*t)+.008*Math.sin(69*t);
      const w=.007+.15*Math.pow(bow,.81)*(.96+.08*Math.sin(t*46));
      for(const a of [angle-w,angle+w])pos.push(3.05+r*Math.cos(a),2.25+h,z+r*Math.sin(a));
      const n=j*2;
      if(j)idx.push(n-2,n,n+1,n-2,n+1,n-1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setIndex(idx);geo.computeVertexNormals();
    g.add(new T.Mesh(geo,ochre));
  }
  return bake(g);
}
export function structure(scene,software=false){
  const original=group('Zhenru / study grid 13.4 × 13.0');
  const rear=group('Short rear bay / 2.6m');
  scene.add(original);
  const stoneBase=group('Platform + stairs');buildStoneBase(stoneBase,mats);
  const lastBases=group("Back plinths");
  for(const foot of [...stoneBase.children])if(foot.position.z===-6.5&&foot.position.y>.69)lastBases.add(foot);
  const footRow=bake(lastBases);original.add(footRow,bake(stoneBase));
  const shell=group('Front joinery and three transverse bents');
  facade(shell);
  for(const z of POST_Z.slice(1))row(shell,z);
  ceilings(shell,-3.9,6.5);
  for(let j=1;j<=2;j++)wall(shell,POST_Z[j],POST_Z[j+1],-1);
  for(const s of [-1,1]){
    const frame=s===1?shell:rear;
    box(frame,[13.56,.45,.15],[0,6.23,s*6.24],black);
    box(frame,[13.68,.24,.38],[0,6.81,s*6.67],wood);
  }
  const dou=group('Columns and infills');
  populateDougongStudy(dou,POST_X,POST_Z,mats);
  // Remove the entire rear bent during the fold, including its 8 infills.
  for(const block of [...dou.children])if(block.position.z===POST_Z[0])rear.add(block);
  shell.add(dou);
  original.add(bake(shell),plaque());
  const enclosing=group('Original outer study walls');
  for(let j=1;j<=2;j++)wall(enclosing,POST_Z[j],POST_Z[j+1]);
  const solidWalls=bake(enclosing);original.add(solidWalls);
  row(rear,-6.5);back(rear);ceilings(rear,-6.5,-3.9);
  for(let s of [-1,1])wall(rear,-6.5,-3.9,s);
  const stop=bake(rear);original.add(stop);
  const top=group('Single eave hip-gable');const model=makeRoofStudy();
  buildRoof(top,{...model,mats,compact:software,style:'main'});
  const roof=bake(top);roof.rotation.y=Math.PI/2;original.add(roof);
  const porch=group('Photographic corridor / nonhistoric');
  for(let j=1;j<=2;j++)wall(porch,POST_Z[j],POST_Z[j+1],1,true);
  const windows=bake(porch);scene.add(windows);
  const anomaly=group('Unmeasured space');scene.add(anomaly);
  const fictive=group('One additional 5.10 m bay');const a=-3.9-BAY,b=-3.9;
  wall(fictive,a,b,1,true);wall(fictive,a,b,-1);row(fictive,a);ceilings(fictive,a,b);
  box(fictive,[14,.13,BAY],[0,.612,(a+b)/2],grey);
  for(const x of POST_X){
    box(fictive,[.72,.105,.72],[x,.72,a],mats.stoneLight);
    cyl(fictive,.31,.36,.10,[x,.812,a],stone,'base',24);
    cyl(fictive,.285,.31,.06,[x,.88,a],mats.stoneLight,'base',24);
    for(let j=0;j<3;j++)box(fictive,[.69+j*.3,.18,.28],[x,6.08+j*.23,a],wood);
  }
  const extra=bake(fictive);
  for(let j=0;j<5;j++){let bay=extra.clone();bay.position.z=-BAY*j;anomaly.add(bay);}
  const marks=group('Light on the knot');scene.add(marks);
  for(let j=0;j<4;j++){let s=scar(1.2);s.position.z=-BAY*j;marks.add(s);}
  const endScreen=group('Behind the back wall');
  box(endScreen,[14,7,.15],[0,3.24,-29.28],dark);
  anomaly.add(bake(endScreen));
  function setFold(inside,open){
    solidWalls.visible=!inside;windows.visible=inside;
    footRow.visible=!open;stop.visible=!open;anomaly.visible=open;marks.visible=inside;
    for(let j=1;j<marks.children.length;j++)marks.children[j].visible=open;
  }
  setFold(false,false);
  return {original,roof,windows,stop,anomaly,marks,setFold};
}

