import * as T from 'three';
import {header,vertex,u,rand} from './light.js';

const atmosphere=header+`
vec3 outside(vec3 d){
   float yaw=atan(d.x,-d.z);
   vec2 coord=vec2(.5+.5*yaw,.262+.974*d.y);
   coord.x=1.-abs(mod(coord.x,2.)-1.);
   vec3 c=texture2D(plate,clamp(coord,.002,.998)).rgb;
   c=mix(c,vec3(.68,.701,.703),smoothstep(.57,.89,d.y));
   c=mix(c,vec3(.149,.167,.161),smoothstep(.94,1.53,abs(yaw))*.39);
   c=mix(c,vec3(.029,.030,.032),view*.965);
   return c;
}
`;
export function environment(scene,cam,rend,plate,software=false){
  u.plate.value=plate;
  const world=new T.Mesh(new T.SphereGeometry(66,48,28),
    new T.ShaderMaterial({uniforms:u,vertexShader:vertex,side:T.BackSide,depthWrite:false,
      fragmentShader:atmosphere+`
        void main(){
          vec3 d=normalize(P-cameraPosition);
          vec3 c=outside(d);
          gl_FragColor=vec4(c+.019*grain(),1.);
        }`}));
  world.name="Unbuilt environment / courtyard plate only";
  world.renderOrder=-5;scene.add(world);

  const water=new T.Mesh(new T.PlaneGeometry(140,140),
    new T.ShaderMaterial({uniforms:u,vertexShader:vertex,
    fragmentShader:atmosphere+`
      uniform sampler2D mirror;
      uniform float home;
      float sole(vec2 p,float side){
        float n=floor((p.y-9.42)/.54);
        float stepSide=mod(n,2.)*2.-1.;
        vec2 q=p-vec2(side*(.39+.042*sin(n*.73+side))+stepSide*.086,9.68+n*.54+side*.074);
        q.x+=q.y*stepSide*.19;
        float toe=length((q+vec2(0.,.047))*vec2(19.,12.));
        float heel=length((q-vec2(0.,.078))*vec2(24.,19.));
        float shoe=1.-smoothstep(.84,1.06,min(toe,heel)+.27*(noise2(90.*p)-.5));
        return shoe*step(.5,n)*(1.-step(14.,n))*smoothstep(n-1.,n+1.,home*18.);
      }
      uniform vec2 resolution;
      float ripple(vec2 p){
        vec2 i=floor(p);vec2 q=fract(p);
        vec3 r=texture2D(noiseMap,(mod(i,256.)+.5)/256.).rgb;
        float t=fract(time*1.43+r.z*10.);
        float d=length(q-.4*r.xy-.3)-t*.31;
        return (1.-smoothstep(.002,.027,abs(d)))*(1.-t);
      }
      void main(){
        vec2 p=P.xz,screen=gl_FragCoord.xy/resolution;
        float D=length(P-cameraPosition),f=1.-smoothstep(7.,31.,D);
        vec2 pp=p*vec2(.86,1.53);
        pp.x+=.5*mod(floor(pp.y),2.);
        vec2 id=floor(pp);
        float irregular=fbm(3.*p);
        vec2 d=abs(fract(pp+.014*vec2(noise2(p*77.),noise2(p*52.)))-.5);
        float seam=.5-max(d.x,d.y);
        float level=noise2(id*14.);
        float fine=noise2(p*107.);
        float edge=mix(.965,smoothstep(.004,.013+.014*(1.-f),seam),smoothstep(.0002,.34,f));
        float lip=smoothstep(.0,.024,seam)*(1.-smoothstep(.012,.042,seam));
        float r=ripple(p*2.3);
        float water=smoothstep(.26,.71,irregular*.47+.51*fbm(p*.94)+.088*fine);
        vec2 shift=(texture2D(noiseMap,p*.24).xy-.5)*vec2(.008,.025);
        shift+=vec2(.003,.016)*(noise2(p*5.)-.5);
        shift+=vec2(.006,.013)*(fine-.5)+r*.015;
        vec2 co=vec2(screen.x,1.-screen.y)+shift*(.46+1.2*(1.-water));
        vec3 reflected=texture2D(mirror,clamp(co,.003,.997)).rgb;
        float fres=pow(1.-sat(normalize(cameraPosition-P).y),3.);
        vec3 stone=vec3(.155,.163,.167)*(.39+.45*level+.49*irregular+.27*fine);
        vec3 col=mix(stone,reflected*(.81+.16*irregular),(.08+.7*fres)*water+.12*fres);
        col*=.36+.64*edge;
        col+=.079*lip*water+.185*r*f+(.045*f)*(fine-.5);
        float oc=length(max(abs(p)-vec2(7.51,7.42),vec2(0.)));
        oc=min(oc,length(max(abs(p)-vec2(2.39,9.08),vec2(0.))));
        col*=.39+.61*smoothstep(.0,1.8,oc);
        if(home>0.&&abs(p.x)<.86&&p.y<18.){
          float feet=sole(p,1.)+sole(p,-1.);
          col=mix(col,vec3(.59,.505,.374)*(.64+.36*fine),feet*.87);
        }
        col=mix(col,outside(normalize(P-cameraPosition)),smoothstep(18.,44.,D));
        col=mix(col,vec3(.136+.056*fine)*(.17+.83*edge)*(.44+.56*level),view*.81);
        gl_FragColor=vec4(mute(col)+.026*grain(),1.);
      }`}));
  water.name='Wet stone / independent reflection pass';
  water.rotation.x=-Math.PI/2;water.position.y=-.021;scene.add(water);
  const target=new T.WebGLRenderTarget(480,256,{depthBuffer:true,generateMipmaps:false});
  u.mirror.value=target.texture;
  const lower=cam.clone(),look=new T.Vector3();
  function resize(w,h){
    const scale=Math.min(1,(software?270:640)/w,(software?160:400)/h);
    target.setSize(Math.floor(w*scale),Math.floor(h*scale));u.resolution.value.set(w,h);
  }
  function reflect(){
    lower.copy(cam,false);lower.position.y=-cam.position.y;
    cam.getWorldDirection(look);look.y*=-1;lower.lookAt(look.add(lower.position));
    water.visible=false;
    rend.setRenderTarget(target);rend.render(scene,lower);rend.setRenderTarget(null);water.visible=true;
  }
  return {world,water,reflect,resize};
}

export function weather(scene){
  const g=new T.BufferGeometry(),a=[],s=[];
  for(let i=0;i<8200;i++){
    const e=i<810;
    let x=rand()*27-13.5,y=rand(),z=8.61+rand()*26;
    if(e){x=(rand()-.5)*16.78;z=8.66+.037*rand();}
    let len=(.042+.19*rand())*(e?1.08:1);
    a.push(x,y,z,x,y,z);
    let seed=rand();
    s.push(len,seed,e?1:0,0, len,seed,e?1:0,1);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));
  g.setAttribute('drop',new T.Float32BufferAttribute(s,4));
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`
    uniform float time,view,rain; attribute vec4 drop; varying float fade;
    void main(){
      vec3 p=position;float e=drop.z;
      float high=mix(15.,6.41,e);
      float r=fract(p.y-time*(.51+.14*drop.y)*mix(1.,1.72,e));
      p.y=r*high+drop.w*drop.x;
      p.x+=(1.-e)*p.y*(.035+.006*sin(.5*time));
      p.z-=.038*r*(1.-e);
      fade=(.049+.14*drop.y)*mix(1.,.21,drop.w)*mix(1.,1.6,e)*(1.-view)*rain;
      fade*=smoothstep(.12,1.9,distance(p,cameraPosition));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying float fade; void main(){gl_FragColor=vec4(.82,.87,.89,fade);}`});
  const shower=new T.LineSegments(g,m);shower.frustumCulled=false;
  shower.name='Rain, outside drip line only';scene.add(shower);

  const airy=new T.BufferGeometry(),pos=[];
  for(let i=0;i<1650;i++)pos.push(rand()*7-1,rand()*5+.8,rand()*24-18);
  airy.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  let dust=new T.Points(airy,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time; varying float amt;
      void main(){
        vec3 p=position;p.x+=.12*sin(time*.4+p.z);p.y+=.11*sin(time*.32+p.x);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(4./max(.11,-eye.z),1.,3.);
        amt=smoothstep(1.6,4.4,p.x)*(.095+.1*cos(p.z+p.x*7.+time*.41))*smoothstep(.18,1.,-eye.z);
      }`,
    fragmentShader:`varying float amt;void main(){gl_FragColor=vec4(.94,.93,.91,amt*max(0.,1.-length(gl_PointCoord-.5)*2.));}`}));
  scene.add(dust);
  return {shower,dust};
}

