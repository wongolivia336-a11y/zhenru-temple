import * as T from 'three';
import {paint,bake,u} from './light.js';
import {meshBox as box,meshCylinder as cyl} from './hall-parts.js';
import {paperCast} from './paper-cast.js';
import {cast} from './actors.js';

// A photographic negative of the hall. Each slice has its own frame of
// reference: its shadows, person and red thread move with the joinery.
const {sin,cos,PI}=Math, {clamp,lerp,smoothstep}=T.MathUtils;
const wood=paint(0x80513d), heart=paint(0x513322), soot=paint(0x322621),
  brass=paint(0xce9860,1),edge=paint(0x916638,1),tile=paint(0x675e51,2),
  pale=paint(0xe1d7bd,3), scarlet=paint(0xcc1f0e,4), silk=paint(0x931b0c,5),
  flame=paint(0xffb656,6),black=paint(0x101011,7);
function surfaces(){
  return new T.ShaderMaterial({side:T.DoubleSide,
    uniforms:{clock:u.time,map:u.noiseMap,eye:u.view,hit:{value:0}},
    vertexShader:`
      attribute vec4 pigment;
      varying vec4 ink;varying vec3 v,l,n;
      uniform float clock;
      void main(){
        ink=pigment;l=position;n=normal;
        if(pigment.a==5.){
          float k=clamp((1.65-position.y)/3.,0.,1.);
          l.x+=k*.16*sin(clock*1.84+2.0*l.y+l.z*3.);
          l.z+=k*.24*cos(clock*1.26+4.1*l.y+l.x);
        }
        v=(modelMatrix*vec4(l,1.)).xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*vec4(v+cameraPosition,1.);
      }`,
    fragmentShader:`
      uniform sampler2D map;
      uniform float eye,clock,hit;
      varying vec4 ink;varying vec3 v,l,n;
      float hash(vec2 p){return texture2D(map,p/256.).g;}
      float pat(vec2 p){return hash(p)*.59+hash(2.93*p)*.28+hash(7.7*p)*.13;}
      float sat(float a){return clamp(a,0.,1.);}
      float grate(float a,float w,float s){return smoothstep(w,w+s,abs(fract(a+.5)-.5));}
      float lattice(vec3 p,float d){
        vec2 s=vec2(p.z+d*.56,p.y+d*.80);
        float e=.011+.014*d;
        return (.14+.86*grate(s.x/.85,.045,e)*grate(s.y/1.34,.047,e))
         *(.48+.52*grate(s.x/.17,.035,e*4.)*grate(s.y/.22333,.038,e*3.))
         *smoothstep(-1.48,-1.3,s.y)*(1.-smoothstep(1.28,1.44,s.y));
      }
      void main(){
        vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;
        float k=floor(ink.w+.5),ds=length(v),h=abs(l.x);
        vec2 t=abs(N.x)>.59?l.zy:l.xy;if(abs(N.y)>.65)t=l.xz;
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+.02*floor(clock*14.)))-.5;
        float b=pat(t*3.6),p=hash(t*181.);
        float cold=max(.0,dot(N,normalize(vec3(1.,.8,.56))));
        float copper=max(.0,dot(N,normalize(vec3(-1.,.62,.38))));
        float sun=lattice(l,2.-l.x)*(.48+.64*b)*(.93+.07*sin(clock*1.1));
        float ao=.54+.46*smoothstep(0.,.57,2.-h);

        vec3 base=ink.rgb;
        if(k<.5){
          vec2 d=(abs(N.y)>.6||abs(l.y)>1.56)?t.yx:t;
          float r=pat(d*vec2(66.,3.)+vec2(.87*sin(d.y*4.+d.x*6.),0.));
          float w=.5+.5*sin(d.x*390.+8.*r);
          base*=.39+.62*r+.11*w+.32*b+.19*p;
        }
        if(k==2.)base*=.46+.24*p+.6*b;
        vec3 c=base*(vec3(.32,.31,.31)+vec3(.34,.41,.49)*cold*.41+vec3(.52,.29,.16)*copper*.52)*ao;
        c+=vec3(.93,.85,.69)*sun*(cold+.055)*(.75+.24*b);
        c+=base*.25*max(0.,N.z);
        if(k==1.){
          c+=base*(.21+.86*pow(cold,9.)+.77*pow(copper,7.))*(.29+.52*p+.45*b);
        }
        if(k==2.){
          float pool=exp(-1.2*abs(l.x))*(.3+.7*b)*(.2+.8*p);
          c+=vec3(.088,.058,.034)*pool;
          c+=vec3(1.,.05,0.)*exp(-11.*h)*(.25+.3*p);
        }
        if(k==3.){
          float fog=pat(t*1.5+vec2(.02*clock,.12))+.22*hash(t*8.);
          c=mix(vec3(.33,.36,.37),vec3(1.13,1.10,.99),smoothstep(.2,.87,fog));
          c+=.092*(p-.5);
        }
        if(k==4.)c=vec3(1.,.09,.024)*(.91+.19*p+.07*sin(5.*l.z+clock*3.));
        if(k==5.)c=vec3(.82,.051,.014)*(.3+.47*b+.15*p+.16*sin(l.x*80.));
        if(k==6.)c=vec3(1.45,.91,.37)*(.93+.14*p+.07*sin(clock*3.+l.z));
        if(k==7.)c=vec3(.014);
        float m=dot(c,vec3(.32,.58,.1));
        if(k!=4.&&k!=5.)c=mix(c,vec3(m*.99,m,m*1.023),eye*.98);
        if(k!=4.&&k!=5.){
          c=max(vec3(.0),c-.046);
          c*=mix(vec3(1.02,.88,.79),vec3(1.),eye);
          c=mix(c*.79,c*1.08,smoothstep(.065,.51,m));
          c+=vec3(.021,.022,.025);
        }
        c+=hit*vec3(.38,.057,.009)*(.67+.3*b);
        float fade=1.-exp(-.018*ds);
        c=mix(c,vec3(.115,.11,.1),fade*.73);
        c=mix(c,vec3(.07,.069,.065),smoothstep(11.,36.,ds)*.84);
        c+=grain*.032;
        gl_FragColor=vec4(max(c,vec3(.012)),1.);
      }`
  });
}
function ring(g,r,t,z,mat,arc=PI*2){
  const o=new T.Mesh(new T.TorusGeometry(r,t,6,72,arc),mat);
  o.position.z=z;g.add(o);return o;
}
function fitting(g,x,y,z,r,mat){
  const o=cyl(g,r,r*.88,r*.65,[x,y,z],mat,'stud',10);
  o.rotation.x=PI/2;
}
function runway(g,len){
  const rows=Math.round(len/.64);
  for(let r=0;r<rows;r++){
    for(let col=-2;col<=2;col++){
      box(g,[.791,.13,len/rows-.012],[col*.8,-2.068,-(r+.5)*len/rows],tile);
    }
  }
  for(const s of [-1,1]){
    box(g,[.1,.05,len],[s*1.52,-1.99,-len/2],heart);
    box(g,[.012,.012,len],[s*1.49,-1.951,-len/2],brass);
    box(g,[.009,.012,len],[s*.075,-1.986,-len/2],edge);
  }
  box(g,[.047,.017,len],[0,-1.979,-len/2],scarlet);
  for(let i=0;i<3;i++)box(g,[.04+.04*i,.02,.018],[0,-1.972,-.20-.057*i],scarlet);
}
function sash(g,x,y,z,w,len){
  const pts=[],ix=[];
  for(let i=0;i<=22;i++){
    const a=i/22;
    for(const s of [-1,1])pts.push(x+.07*sin(a*4+z)+s*w*(.5-.095*a),y-len*a+(i===22?.13*s:0),z+.084*cos(a*11+x)+s*.028);
    if(i){const j=i*2;ix.push(j-2,j,j-1,j,j+1,j-1)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(ix);geo.computeVertexNormals();
  g.add(new T.Mesh(geo,silk));
}
function lantern(g,x,y,z){
  const loc=(dy)=>[x,y+dy,z];
  cyl(g,.036,.032,.65,loc(.49),soot);
  cyl(g,.126,.143,.365,loc(0),flame,'paper',8);
  for(let s of [-1,1])cyl(g,.161,.161,.058,loc(.203*s),heart,'cap',8);
  for(let i=0;i<8;i++){
    const a=i*PI/4;box(g,[.014,.377,.014],[x+.136*cos(a),y,z+.136*sin(a)],soot);
  }
  cyl(g,.023,.034,.19,loc(-.32),silk);
}
function chamber(len,mat,distant=false){
  const g=new T.Group();runway(g,len);
  box(g,[4.32,.2,len],[0,2.13,-len/2],soot);
  for(let i=-6;i<=6;i++)box(g,[.105,.108,len],[i*.318,1.963,-len/2],heart);
  const beams=Math.round(len/1.28);
  for(let i=0;i<beams;i++){
    box(g,[4.16,.179,.14],[0,1.825,-i*len/beams-.28],wood);
    box(g,[3.76,.021,.122],[0,1.732,-i*len/beams-.28],edge);
  }
  for(const s of [-1,1]){
    const x=s*2.02;
    box(g,[.087,2.93,len-.04],[x,0,-len/2],pale);
    box(g,[.22,.68,len],[x,-1.69,-len/2],soot);
    box(g,[.28,.62,len],[x,1.69,-len/2],wood);
    const count=Math.round(len/(distant?.34:.17));
    for(let j=0;j<=count;j++){
      let heavy=j%5===0;
      box(g,[heavy?.105:.07,2.81,heavy?.075:.021],[x*.971,0,-j*len/count],heavy?wood:soot);
    }
    for(let j=-6;j<=6;j++)box(g,[.091,j%6===0?.088:.023,len],[x*.965,j*.223,-len/2],j%6===0?wood:soot);
    for(let i=0;i<2;i++){
      const d=-.21-i*(len-.42);
      cyl(g,.144,.163,3.55,[1.77*s,-.18,d],wood,'post',20);
      for(let y of [-1.84,-1.73,1.08,1.37])cyl(g,.17,.17,.042,[1.77*s,y,d],edge,'ring',20);
      for(let j=0;j<3;j++)box(g,[.35+.23*j,.113,.36+.064*j],[(1.76-j*.047)*s,1.33+j*.14,d],j===1?wood:heart);
    }
    if(distant){
      box(g,[.228,.38,.22],[s*1.47,.98,-.63],flame);
      continue;
    }
    lantern(g,s*1.47,.98,-.63);
    if(len>4)lantern(g,s*1.48,.95,-len+.61);
    for(let j=0;j<3;j++)sash(g,(1.45+j*.102)*s,1.71,-.31-.072*j,.10-j*.018,(j===1?1.84:1.25)+.29*sin(j+s*3));
    box(g,[.32,4.36,.15],[s*2,0,-.10],soot);
    box(g,[.09,4.08,.10],[s*1.884,0,-.022],brass);
    for(let j=-5;j<=5;j++)fitting(g,s*1.992,j*.34,-.002,.047,brass);
  }
  for(let j=0;j<3;j++)box(g,[4.4,.12,.24],[0,1.76+j*.151,-.155],j===1?brass:wood);
  if(!distant){
    ring(g,2.105,.119,-.16,soot);
    ring(g,2.046,.026,-.028,edge);ring(g,2.157,.019,-.021,brass);
    for(let j=0;j<56;j++){
      const a=j*PI/28;
      fitting(g,2.1*cos(a),2.1*sin(a),-.021,j%7?.027:.048,brass);
    }
    for(let j=0;j<4;j++){
      let o=ring(g,2.016,.024,-.004,brass,.36);o.rotation.z=j*PI/2+.61;
    }
  }
  return bake(g,mat);
}
// The two halves occupy different depths. They subtend the same angle only
// with the player's toes at the end of the short bay, even on a narrow screen.
function clues(stage,end){
  const rings=[];
  for(const sign of [-1,1]){
    const d=sign<0?2:5.74;
    const pos=[],ix=[];
    for(let j=0;j<=80;j++){
      const t=j/80,theta=(t-.5)*PI,r=.138+.0012*sin(13*theta);
      const spread=.0012+.011*Math.pow(Math.max(0,sin(t*PI)),.75)*(.91+.09*sin(15*theta));
      for(const k of [-1,1]){
        const q=d*(r+k*spread);
        pos.push(sign*q*cos(theta),q*sin(theta),0);
      }
      const n=j*2;
      if(n)ix.push(n-2,n,n+1,n-2,n+1,n-1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(ix);
    const obj=new T.Mesh(geo,new T.ShaderMaterial({
      uniforms:{opacity:{value:1}},transparent:true,side:T.DoubleSide,depthWrite:false,
      vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform float opacity;void main(){float grain=fract(76.*fract(dot(gl_FragCoord.xy,vec2(.109,.013))));gl_FragColor=vec4(vec3(1.,.84,.49)*(.81+.24*grain),opacity);}'
    }));
    obj.position.set(0,-.46,-end+1.38-d);stage.add(obj);rings.push(obj);
  }
  return strength=>{
    for(const o of rings){
      o.visible=strength>.015;o.material.uniforms.opacity.value=strength;
    }
  };
}
function rearWall(mat){
  const g=new T.Group();
  for(let i=-10;i<=10;i++){
    box(g,[.204,4.18,.13],[i*.21,0,0],i%3?heart:wood);
    for(let s of [-1,1])fitting(g,i*.21,s*1.1,.186,.029,brass);
  }
  for(let s of [-1,1]){
    box(g,[4.34,.18,.105],[0,1.1*s,.111],soot);
    box(g,[.07,4.17,.064],[s*.283,0,.104],edge);
    // Shallow concentric bosses, a knurled edge, a fixed eye and a drop ring.
    const x=s*.244,y=-.307;
    fitting(g,x,y,.16,.127,edge);fitting(g,x,y,.195,.108,heart);
    for(const r of [.132,.098,.072]){
      const lip=ring(g,r,.006,.226,brass);lip.position.set(x,y,.226);
    }
    for(let i=0;i<16;i++){
      const t=i*PI/8;
      fitting(g,x+.114*cos(t),y+.114*sin(t),.225,.0096,brass);
    }
    const knot=ring(g,.166,.016,.25,brass);knot.position.set(x,-.471,.25);
    fitting(g,x,y,.239,.044,brass);
    for(const r of [-1,1])box(g,[.012,.117,.028],[x+r*.025,y,.269],edge);
    box(g,[.061,.019,.014],[x,-.635,.262],edge);
    box(g,[.039,4.21,.04],[s*.028,0,.118],scarlet);
  }
  return bake(g,mat);
}
function moteField(){
  const a=[],g=new T.BufferGeometry();
  for(let i=0;i<1280;i++)a.push((Math.random()-.5)*4,(Math.random()-.5)*4,-20*Math.random()+3);
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));
  return new T.Points(g,new T.ShaderMaterial({
    uniforms:{t:u.time},transparent:true,depthWrite:false,
    vertexShader:`uniform float t;varying float a;
      void main(){
        vec3 p=position;p.x+=.14*cos(t*.83+p.z);p.y+=.18*sin(p.z+t*.5);
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(5./-v.z,1.,3.1);
        a=smoothstep(.15,2.,-v.z)*(.18+.12*cos(p.x*3.+p.z+t));}`,
    fragmentShader:`varying float a; void main(){gl_FragColor=vec4(1.,.88,.62,a);}`
  }));
}
export function theatre(texture,spans,reduce){
  const stage=new T.Scene(),eye=new T.PerspectiveCamera(58,1,.045,66);
  stage.background=new T.Color(0x0d0c0c);
  const [a,b,c]=spans.map(n=>n/10),joints=[0,a,a+b],mat=surfaces();
  function add(object,z){
    object.position.z=-z;stage.add(object);return object;
  }
  const bridges=[a,b,c].map((n,i)=>{
    let o=add(new T.Group(),joints[i]);o.name=['前跨','中跨','后跨'][i];
    o.add(chamber(n,mat));
    return o;
  });
  const repeats=[],farRoom=chamber(b,mat,true);
  for(let i=0;i<6;i++){
    let next=add(i<2?bridges[1].children[0].clone():farRoom.clone(),a+b+c+i*b);repeats.push(next);
  }
  const deck=new T.Group();runway(deck,5.7);add(bake(deck,mat),-5.7);
  const wall=add(rearWall(mat),a+b+c),moons=clues(stage,a+b+c);
  stage.add(moteField());
  // A thin red silk thread is anchored on the approach side of the first ring.
  // The other half of the thread is attached to the floor inside that ring.
  const ribbon=new T.Group();
  for(let s of [-1,1])for(let j=0;j<6;j++){
    const d=.3+j*.79;
    sash(ribbon,(2.11+.26*sin(j*5))*s,2.95+.1*j,d,.12+.024*j,4.63-.34*j);
    box(ribbon,[.026,.026,5.9],[s*1.86,-1.31+.12*j,2.7],j===0?scarlet:heart);
  }
  add(bake(ribbon,mat),0);
  const resident=texture?paperCast(stage,texture):cast(stage);
  const visitor=resident.passenger;
  bridges[0].add(visitor);
  function draw(renderer,p,aspect,time,v){
    const narrow=clamp((1.35-aspect)/.91,0,1);
    const part=p.part,angle=p.angles,measure=p.measure;

    const slide=(p.pairMix||0);
    const dolly=2.87+1.68*narrow;
    const approach=lerp(-dolly,a-dolly,slide);
    // The sight point travels one-for-one with the scale, set back 1.38 m
    // so the joinery on the 13 m plane remains visible at contact.
    const axis=lerp(approach,a+b+measure-1.38,p.walkMix);
    const zoom=smoothstep(v,.04,.94)*slide*(1-p.walkMix);
    const offset=(reduce?0:Math.sin(time*.57)*.015)*(1-p.walkMix);
    const fov=lerp(65+24*narrow,58+23*narrow,v)-zoom*(23+12*narrow);
    const lock=p.impact;
    eye.fov=fov+(4.8*narrow+2)*p.walkMix-(reduce?0:lock*6);
    eye.aspect=aspect;eye.updateProjectionMatrix();
    const stride=reduce?0:p.strength;
    eye.position.set(.032*stride*sin(axis*3.8)+offset,lerp(-.24,-.46,p.walkMix)+.028*stride*sin(axis*8.6),-axis);
    const follow=-cos(angle[2]*PI/2)*zoom*.074;
    eye.rotation.set(-.031-.067*p.walkMix+.003*stride*sin(axis*5.2)+follow,offset*.13-.055*zoom*sin(angle[2]*PI/2),(reduce?0:p.roll*.044)+.008*stride*sin(axis*5.2));
    mat.uniforms.hit.value=lock;
    for(let i=0;i<3;i++)bridges[i].rotation.z=angle[i]*PI/2;
    // Further sections run past the real 13 m line, into black. Their roll is
    // spatial: the vanishing point and silhouettes change as the player moves.
    for(let i=0;i<repeats.length;i++){
      repeats[i].rotation.z=(i+1)*(.39+.18*p.walkMix)+(reduce?0:.059*sin(i*.37+time*.28));
    }
    // Leave a gap before passing the plane of the cutout. Her reappearance
    // in the other bay coincides with the wooden strike halfway through.
    const room=p.pairMix<.49?0:2;
    if(visitor.parent!==bridges[room])bridges[room].add(visitor);
    if(resident.glance)resident.glance(v>.4||part===1);
    visitor.visible=p.walkMix<.29&&(p.pairMix<.42||p.pairMix>.51);
    visitor.position.set((room?-.12:.068),-1.988,room?-.79:-1.22);
    visitor.rotation.y=0;
    moons(smoothstep(v,.12,.73)*smoothstep(p.walkMix,.96,1)*(1-p.reveal));
    wall.visible=p.reveal>0;
    if(wall.visible){
      wall.position.z=-(a+b+c)-lerp(2.51,0,p.reveal);
      eye.fov-=p.reveal*8;eye.updateProjectionMatrix();
    }
    const track=p.tracking||0,crash=p.snap||0,macro=p.macro||0;
    if(track||crash||macro){
      eye.position.x+=(p.part===1?-.63:.72)*track;eye.position.y-=track*.89;
      eye.rotation.z+=track*.177-crash*.18;eye.rotation.x+=track*.207+macro*.144;
      eye.rotation.y+=track*(p.part===1?-.147:.165);
      eye.fov+=track*9-crash*14-macro*(30+7*narrow);eye.updateProjectionMatrix();
    }
    renderer.render(stage,eye);
  }
  return {draw};
}
