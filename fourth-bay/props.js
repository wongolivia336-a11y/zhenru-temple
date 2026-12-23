import * as T from 'three';
import {u,paint,bake} from './light.js';
import {meshBox as box,meshCylinder as cyl} from './hall-parts.js';
import {medallion} from './plates.js';
const {sin,cos,PI}=Math;
const oak=paint(0x723321),ebony=paint(0x271613),lacquer=paint(0x9f2817),black=paint(0x151418,2),
  gold=paint(0xf6c579,1),old=paint(0xb58342,1),steel=paint(0x776b5e,1),
  silk=paint(0x942216,3),paper=paint(0xf9d9a1,4),red=paint(0xf2310a,5),frost=paint(0xa6cecc,6);
function patina(){
  return new T.ShaderMaterial({
    uniforms:{ticks:u.time,dust:u.noiseMap,hit:{value:0}},
    side:T.DoubleSide,
    vertexShader:`
    attribute vec4 pigment;
    varying vec4 ink;varying vec3 P,N,L;
    void main(){
      ink=pigment;L=position;
      P=(modelMatrix*vec4(position,1.)).xyz;
      N=mat3(modelMatrix)*normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader:`
    varying vec4 ink;varying vec3 P,N,L;
    uniform float ticks,hit;uniform sampler2D dust;
    float n(vec2 p){return texture2D(dust,p/256.).r;}
    float fb(vec2 p){return .55*n(p)+.29*n(2.9*p)+.16*n(7.33*p);}
    float pos(float x){return max(0.,x);}
    float gleam(vec3 normal,vec3 light,vec3 v,float s){
      return pow(pos(dot(normal,normalize(v+light))),s);
    }
    void main(){
      vec3 v=normalize(cameraPosition-P),m=normalize(N);
      if(!gl_FrontFacing)m=-m;
      vec3 a=vec3(-1.43,2.19,-.16)-P,b=vec3(2.5,2.72,1.87)-P;
      vec3 f=normalize(a),k=normalize(b),rim=normalize(vec3(-.24,.74,-1.));
      float fade=1./(.36+.76*length(a));
      vec2 t=abs(m.y)>.64?L.xz:abs(m.x)>.6?L.zy:L.xy;
      float tarnish=fb(t*11.),speck=n(320.*t);
      float grain=fb(t*vec2(3.,91.)+2.3*tarnish);
      float g=.51+.49*sin(310.*t.y+grain*12.);
      vec3 base=ink.rgb;
      float kind=floor(.5+ink.a);
      if(kind==0.)base*=.37+.67*grain+.19*g+.17*speck;
      float flick=.95+.03*sin(ticks*13.4)+.02*sin(ticks*9.);
      vec3 key=vec3(.68,.60,.53)*(.42*pos(dot(m,k))+.11);
      vec3 crimson=vec3(1.,.112,.026)*flick*fade*(.38+pos(dot(f,m))*1.3);
      vec3 fill=vec3(.37,.59,.69)*(.98*pos(dot(m,rim))+.035);
      vec3 light=base*(key+crimson+fill);
      float rough=(kind==1.?1.1:.18)*(.25+.33*speck+.4*tarnish);
      vec3 glint=vec3(1.,.73,.35)*(gleam(m,k,v,26.)+.33*gleam(m,k,v,5.))
       +vec3(1.,.16,.057)*fade*(gleam(m,f,v,20.)+.36*gleam(m,f,v,4.))
       +vec3(.36,.72,.88)*gleam(m,rim,v,17.);
      light+=glint*rough;
      if(kind==1.)light+=base*(.13+.21*tarnish)*(.57+.33*speck);
      if(kind==3.)light+=vec3(.22,.014,.00);
      if(kind==4.)light=(.42+.54*tarnish+.12*speck)*base;
      if(kind==5.)light=base*(1.1+flick*.32+.29*speck);
      if(kind==6.){
        float wet=n(vec2(235.*t.x,2.7*t.y+ticks*2.));
        light=base*(.052+.42*fb(t*1.2+vec2(.04*ticks,0.))+.075*wet+.03*speck)*(.69+smoothstep(.75,4.,P.y));
      }
      if(P.y<.013&&P.z<1.5){
        float d=length(P.xz*vec2(.76,1.14));
        float shade=smoothstep(.6,1.11,d)*smoothstep(.24,.98,length(P.xz-vec2(-2.35,.45)))*smoothstep(.53,1.1,length(P.xz-vec2(2.15,.18)));
        light*=.27+.73*shade;
      }
      float r=length(P-cameraPosition);
      float grain2=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+.023*floor(ticks*16.)))-.5;
      light=mix(light,vec3(.032,.023,.027),smoothstep(3.,12.,r)*.64);
      gl_FragColor=vec4(max(vec3(.014),light+grain2*.04+vec3(.29,.044,.014)*hit),1.);
    }`
  });
}
function coinBody(g){
  const shape=new T.Shape();shape.absarc(0,0,.129,0,2*PI,false);
  const hole=new T.Path();hole.moveTo(-.033,-.033);hole.lineTo(-.033,.033);hole.lineTo(.033,.033);hole.lineTo(.033,-.033);hole.closePath();shape.holes.push(hole);
  g.add(new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.009,steps:1,curveSegments:36,bevelSegments:2,bevelSize:.002,bevelThickness:.002}),old));
  rim(g,.123,.007,0,0,.012,gold);
  rim(g,.097,.002,0,0,.014,gold);
  for(let i=0;i<4;i++){
    const edge=new T.Group();edge.rotation.z=PI/2*i;g.add(edge);
    box(edge,[.078,.007,.01],[0,.037,.014],gold);
    box(edge,[.035,.006,.008],[0,.064,.014],gold);
    box(edge,[.005,.026,.008],[.006,.072,.015],gold);
    box(edge,[.026,.005,.008],[0,.085,.015],gold);
  }
}
function part(g,geometry,m,x,y,z){
  const o=new T.Mesh(geometry,m);g.add(o);o.position.set(x,y,z);return o;
}
function rim(g,r,d,x,y,z,m){
  return part(g,new T.TorusGeometry(r,d,8,r>.16?80:32),m,x,y,z);
}
function plug(g,x,y,z,r,h,m,n=36){
  const mesh=cyl(g,r,r,h,[x,y,z],m,'',n);mesh.rotation.x=PI*.5;return mesh;
}
function screw(g,x,y,z,s=.019){
  plug(g,x,y,z,s,.015,gold,12);
  box(g,[s*1.46,s*.26,.006],[x,y,z+.009],ebony).rotation.z=x*4+y;
}
function string(g,pts,d,m){
  const path=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));
  part(g,new T.TubeGeometry(path,48,d,5,false),m,0,0,0);
}
function square(g,x,y,z,w,h,d,m){
  for(const s of [-1,1]){
    box(g,[d,h,d],[x+s*(w-d)/2,y,z],m);
    box(g,[w-d*2,d,d],[x,y+s*(h-d)/2,z],m);
  }
}
function chamber(g){
  for(let i=-5;i<=6;i++){
    box(g,[13,.162,.318],[0,-.082,i*.323],i%3?oak:ebony);
  }
  box(g,[12,.33,.18],[0,-.23,2.06],ebony);
  box(g,[12,.018,.013],[0,-.11,2.16],old);
  box(g,[20,12,.06],[0,2,-3.35],ebony);
  for(let bay=-3;bay<=3;bay++){
    const x=bay*1.73;
    if(!bay)continue;
    box(g,[1.7,3.97,.12],[x,2.21,-3.24],frost);
    square(g,x,2.21,-3.14,1.73,4,.117,black);
    for(let i=-3;i<=3;i++)box(g,[i%2?.031:.057,3.86,.06],[x+i*.212,2.21,-3.106],ebony);
    for(let i=-5;i<=5;i++){
      box(g,[1.62,i%3?.025:.079,.07],[x,2.21+i*.342,-3.13],ebony);
      if(i%3===0)box(g,[1.62,.027,.05],[x,2.32+i*.342,-3.13],black);
    }
  }
  // Red safelight and its pull cord.
  const x=-1.43;
  cyl(g,.012,.012,3,[x,3.99,-.16],black);
  cyl(g,.061,.089,.19,[x,2.57,-.16],old);
  cyl(g,.085,.35,.127,[x,2.416,-.16],black,'',44);
  cyl(g,.349,.354,.019,[x,2.347,-.16],old,'',44);
  cyl(g,.185,.18,.345,[x,2.168,-.16],red,'',40);
  for(let j=0;j<6;j++)cyl(g,.189,.187,.009,[x,2.293-.055*j,-.16],silk,'',36);
  cyl(g,.184,.157,.031,[x,1.993,-.16],ebony);
  cyl(g,.007,.007,.53,[x-.254,2.093,-.16],old);
  cyl(g,.02,.02,.063,[x-.254,1.81,-.16],gold);
  // The drying line is bowed by the weight of the wet prints.
  string(g,[[-5.6,3.25,-1.73],[0,2.37,-1.97],[5.6,2.93,-1.55]],.008,silk);
  for(let n=-5;n<=5;n++){
    if(Math.abs(n)<2)continue;
    let x=n*.832+.09*sin(n*22),y=2.38+x*x*.024-x*.031,z=-1.95+.012*x*x;
    const clip=new T.Group();clip.position.set(x,y,z);clip.rotation.z=.16*sin(n*3.3+.3);g.add(clip);
    box(clip,[.52,.69,.012],[0,-.328,0],n%2?old:paper);
    box(clip,[.47,.59,.01],[0,-.31,.01],black);
    for(let j=0;j<6;j++)box(clip,[.035,.59,.01],[-.19+j*.075,-.31,.018],ebony);
    box(clip,[.05,.17,.044],[0,-.021,.032],oak);
  }
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      let x=s*(3.44+.31*i),z=i%2?-.01:-.71,y=.24+.078*(i%3);
      cyl(g,.102,.127,y*1.62,[x,y*.81,z],black,'',28);
      cyl(g,.047,.103,.15,[x,1.62*y+.075,z],black,'',28);
      cyl(g,.05,.05,.098,[x,1.62*y+.19,z],old);
      cyl(g,.117,.124,y*.62,[x,y*.95,z],i%2?oak:paper,'',28);
    }
  }
  for(let j=0;j<3;j++){
    const x=1.22+j*.28;
    cyl(g,.115,.115,.04,[x,.036,.9-j*.037],gold,'',32);
    cyl(g,.09,.09,.28,[x,.19,.9-j*.037],black,'',32);
    cyl(g,.117,.117,.044,[x,.344,.9-j*.037],old,'',32);
    cyl(g,.05,.05,.04,[x,.384,.9-j*.037],steel);
  }
  string(g,[[-3.8,.02,1.4],[-2.1,.02,1.31],[-1.52,.02,1.24],[-1.03,.025,.99],[-.84,.24,.85]],.013,silk);
}
function cameraBox(g){
  // Leather bellows, focusing bed, ratchet, brass face board and pegs.
  box(g,[1.98,.144,1.59],[0,.084,0],ebony);
  box(g,[1.83,.036,1.61],[0,.161,0],old);
  box(g,[1.92,1.51,.16],[0,.95,-.62],oak);
  for(let j=0;j<18;j++){
    const w=1.78-j*.017,h=1.37-j*.019;
    box(g,[w,h,.061],[0,1.032,-.494+j*.052],j%2?ebony:black);
    square(g,0,1.032,-.462+j*.052,w+.043,h+.045,.024,j%2?old:oak);
  }
  for(const s of [-1,1]){
    box(g,[.123,.082,1.48],[.879*s,.204,.03],steel);
    for(let i=0;i<21;i++)box(g,[.093,.021,.03],[.871*s,.25,-.5+i*.06],old);
    box(g,[.096,1.26,.076],[.834*s,.863,.353],old);
    cyl(g,.119,.119,.127,[.85*s,.52,.38],gold,'',30).rotation.z=PI/2;
    cyl(g,.124,.124,.079,[.88*s,.52,.38],ebony,'',30).rotation.z=PI/2;
    cyl(g,.058,.065,.053,[.72*s,1.63,.42],gold);
  }
  string(g,[[-.38,1.66,-.6],[-.28,1.84,-.6],[.29,1.84,-.6],[.39,1.66,-.6]],.046,ebony);
  box(g,[1.59,1.37,.16],[0,.91,.45],lacquer);
  square(g,0,.91,.54,1.624,1.404,.061,old);
  square(g,0,.91,.551,1.505,1.29,.016,gold);
  box(g,[1.43,.977,.031],[0,1.038,.539],ebony);
  square(g,0,1.038,.576,1.4,.95,.015,old);
  for(const x of [-.659,.659]){
    for(const y of [.607,1.462])screw(g,x,y,.596,.029);
    for(let j=0;j<3;j++)rim(g,.046,.007,x*.91,.946+j*.092,.584,old);
  }
  for(const [radius,z,depth,m] of [[.491,.605,.072,old],[.453,.658,.05,black],[.419,.69,.041,gold],[.386,.726,.041,ebony],[.347,.768,.065,steel],[.318,.824,.046,black]]){
    plug(g,0,1.043,z,radius,depth,m,84);
    rim(g,radius,.009,0,1.043,z+depth*.5,old);
  }
  for(let i=0;i<76;i++){
    let a=i*PI/38;
    box(g,[.009,i%4?.036:.065,.019],[sin(a)*.456,1.043+cos(a)*.456,.654],i%4?black:gold).rotation.z=-a;
    box(g,[.01,.03,.05],[sin(a)*.349,1.043+cos(a)*.349,.787],i%2?old:steel).rotation.z=-a;
  }
  for(let j=0;j<8;j++){
    let a=j*PI/4;screw(g,sin(a)*.46,1.043+cos(a)*.46,.669,.016);
  }
  for(let n=0;n<4;n++){
    let x=(n-1.5)*.348;
    plug(g,x,.404,.586,.164,.11,black);
    rim(g,.158,.008,x,.404,.64,old);
  }
  string(g,[[.796,1.45,.54],[.944,1.26,.65],[.961,.66,.569],[.876,.207,.65],[.961,.02,1.262],[1.47,.02,1.29],[1.76,.02,1.52],[2.55,.02,1.4]],.014,silk);
}
export function props(stage){
  const mat=patina(),stat=new T.Group();
  chamber(stat);cameraBox(stat);
  const stand=new T.Group();stand.position.set(2.26,.97,.16);stand.rotation.y=-.17;
  const rack=new T.Group(),tray=new T.Group(),bowl=new T.Group();
  tray.position.set(-2.294,.56,.437);tray.rotation.order='YXZ';tray.rotation.set(-1.023,.191,0);
  // Glazed enamel lip and raised bone-white print border.
  box(bowl,[2.16,1.258,.098],[0,0,-.06],black);
  square(bowl,0,0,.014,2.16,1.258,.086,paper);
  square(bowl,0,0,.062,2.128,1.219,.022,black);
  square(bowl,0,0,-.001,1.887,.869,.061,paper);
  box(bowl,[1.81,.792,.01],[0,0,-.003],black);
  box(stat,[1.4,.254,.39],[-2.358,.132,.18],ebony);
  tray.add(bake(bowl,mat));
  box(rack,[1.77,1.759,.175],[0,0,-.14],oak);
  square(rack,0,0,-.027,1.8,1.79,.075,old);
  box(rack,[1.632,1.634,.04],[0,0,-.036],paper);
  for(const x of [-.765,.765]){
    for(const y of [-.77,.77])screw(rack,x,y,.02,.029);
    box(rack,[.18,.25,.55],[x,-.844,-.136],ebony);
  }
  for(let i=-4;i<=4;i++)box(rack,[.026,.058,.048],[i*.137,.772,.031],old);
  stand.add(bake(rack,mat));
  stage.add(bake(stat,mat),tray,stand);
  const token=new T.Group();coinBody(token);
  const penny=bake(token,mat);stage.add(penny);
  const keys=[],faces=[];
  for(let j=0;j<4;j++){
    const k=new T.Group(),stud=new T.Group();k.position.set((j-1.5)*.348,.404,.714);
    plug(stud,0,0,-.065,.149,.119,old);
    rim(stud,.141,.009,0,0,.002,gold);k.add(bake(stud,mat));
    const face=part(k,new T.CircleGeometry(.138,48),new T.MeshBasicMaterial({map:medallion(j)}),0,0,.004);
    stage.add(k);keys.push(k);faces.push(face);
  }
  return {mat,tray,stand,penny,keys,faces};
}
