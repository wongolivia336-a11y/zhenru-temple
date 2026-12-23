import * as T from 'three';

// All scene shaders output display-referred RGB. The plate and the geometry
// have separate depth, materials and world transforms.
export const u={
  time:{value:0}, plate:{value:null}, view:{value:0}, echo:{value:0},
  home:{value:0}, rain:{value:1}, noiseMap:{value:null},
  mirror:{value:null}, resolution:{value:new T.Vector2(1,1)}
};
let state=1964;
export const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
const buf=new Uint8Array(256*256*4);
for(let i=0;i<buf.length;i++)buf[i]=Math.floor(256*rand());
let noise=new T.DataTexture(buf,256,256);
noise.magFilter=T.LinearFilter; noise.minFilter=T.LinearMipMapLinearFilter;
noise.generateMipmaps=true;
noise.wrapS=noise.wrapT=T.RepeatWrapping; noise.needsUpdate=true;
u.noiseMap.value=noise;

export const vertex=`
  varying vec3 P,N; varying vec2 tex;
  void main(){
    P=(modelMatrix*vec4(position,1.)).xyz;
    N=normalize(mat3(modelMatrix)*normal); tex=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`;
export const header=`
  uniform sampler2D noiseMap,plate;
  uniform float time, view, echo, rain;
  varying vec3 P,N; varying vec2 tex;
  float sat(float a){return clamp(a,0.,1.);}
  float noise2(vec2 xy){return texture2D(noiseMap,(xy+.5)/256.).r;}
  float fbm(vec2 xy){return .54*noise2(xy)+.27*noise2(xy*2.7)+.135*noise2(xy*6.3)+.055*noise2(xy*14.3);}
  float grain(){return (fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+.019*floor(time*10.)))-.5);}
  float bars(float a,float w,float softness){
    float d=abs(fract(a+.5)-.5);
    return smoothstep(w,w+softness,d);
  }
  vec3 mute(vec3 c){
    float v=dot(c,vec3(.244,.659,.097));
    return mix(c,vec3(v*.995,v,v*1.01),view);
  }
  float wnd(vec3 p){
    float d=6.55-p.x;
    vec2 s=vec2(p.z+.412*d,p.y+.784*d);
    float a=mod(s.x+3.9,5.1);
    float e=.012+.015*abs(d);
    float fade=smoothstep(1.45-e,1.50+e,s.y)*(1.-smoothstep(5.17-e,5.22+e,s.y));
    fade*=smoothstep(.36-e,.39+e,a)*(1.-smoothstep(4.71-e,4.74+e,a));
    float b=(a-.38)/1.085;
    fade*=.18+.82*bars(b,.033,e*1.43);
    fade*=.20+.80*bars((s.y-1.48)/1.84,.01,e);
    fade*=.66+.34*bars(b*5.,.044,e*4.)*bars((s.y-1.48)/.23,.041,e*4.);
    vec2 q=s*1.91+vec2(0.02*sin(time*.4+s.y),0.);
    float leaf=fbm(q)+.25*noise2(q*6.);
    fade*=.40+.60*smoothstep(.38,.70,leaf);
    return fade*step(0.,d)*smoothstep(-2.,2.,p.x);
  }
`;
export const solid=new T.ShaderMaterial({
  uniforms:u,side:T.DoubleSide,
  vertexShader:'attribute vec4 pigment; varying vec4 paint;\n'+vertex.replace('P=(', 'paint=pigment; P=('),
  fragmentShader:header+`
  varying vec4 paint;
  void main(){
    vec3 p=P,n=normalize(N); if(!gl_FrontFacing)n=-n;
    vec3 V=normalize(cameraPosition-p);
    float k=floor(paint.w+.5);
    vec3 base=paint.rgb; float dist=length(cameraPosition-p);
    float paper=view;
    vec2 along=abs(n.x)>.72?p.zy:p.xy;
    if(abs(n.y)>.62)along=p.xz;
    vec2 a=along; float detail=1.-smoothstep(8.,29.,dist);
    float grain0=grain();
    bool timber=k==0.;
    bool stone=k==2.;
    bool tile=k==3.;
    bool cloth=k==5.;
    float pore=noise2(a*219.);
    float stain=fbm(a*2.5);
    float dirt=stain+.18*noise2(59.*a);
    vec3 color=base;
    float side=abs(p.x);
    float outer=smoothstep(6.18,6.96,p.z);
    float inHall=(1.-smoothstep(6.29,6.83,p.z))*(1.-smoothstep(6.36,6.83,side));
    if(tile)inHall=0.;
    float above=smoothstep(6.30,7.25,p.y);
    float rim=smoothstep(6.35,7.74,max(side,p.z));
    float stepEdge=1.-smoothstep(.03,.44,abs(p.y-.7));
    float ao=mix(1.,.56,stepEdge*(timber?1.:.35));
    if(timber){
      bool vertical=abs(n.y)<.3 && ((p.y<5.75&&p.y>.9)||side>6.1);
      vec2 w=vertical?a:a.yx;
      float g=fbm(w*vec2(64.,3.)+vec2(sin(w.y*3.+w.x*9.)*1.5,0.));
      float cuts=noise2(w*vec2(173.,2.)+.9*g);
      float rings=.48+.49*sin(w.x*514.+g*9.+cuts*2.);
      color*=.53+g*.52+stain*.34+detail*(.16*(rings-.5)+.18*(cuts-.5));
      color+=vec3(.17,.16,.143)*smoothstep(.70,.97,dirt)*(.18+stepEdge+.5*outer);
    }
    if(stone||k==1.){
      color*=.55+stain*.68+.22*pore;
      color+=.07*smoothstep(.68,.87,dirt);
      if(p.y<.697&&p.y>.65&&abs(n.y)>.8&&p.z<7.5){
        float h=mod(1.2-p.z,5.1);
        float edges=min(abs(fract(p.x+.5)-.5),.85*abs(fract(h/.85+.5)-.5));
        color*=.64+.36*smoothstep(.001,.015,edges);
        float ax=min(abs(side-3.05),abs(side-6.7));
        float az=min(h,5.1-h);
        ao*=.21+.79*smoothstep(.27,1.24,length(vec2(ax,az)));
        ao*=.47+.53*smoothstep(0.,.94,6.65-side);
      }
    }
    if(tile){
      color*=.72+.35*stain+.18*pore;
      color+=.089*smoothstep(.64,.91,dirt);
    }
    float grey=dot(color,vec3(.29,.58,.13));
    vec3 chalk=vec3(.67+.39*grey+.055*(pore-.5)+.069*(stain-.5));
    if(k==6.)chalk*=.34;
    if(!cloth) color=mix(color,chalk,paper*.94);
    float e=wnd(p)*echo*inHall;
    if(n.y>.52 && p.x<3.05 && p.y<1.0){
       float shadow=abs(mod(p.z+.412*(3.05-p.x)+3.9+2.55,5.1)-2.55);
       e*=.13+.87*smoothstep(.218,.32,shadow);
    }
    float dx=6.45-p.z;
    float entry=(1.-smoothstep(.6,1.1,abs(p.x-.19*dx)))*(1.-smoothstep(4.1,4.72,p.y+dx*.66))*smoothstep(1.,5.,p.z);
    vec3 L=normalize(vec3(-.71,.73,.28));
    float K=max(0.,dot(n,L));
    float S=max(0.,dot(n,normalize(vec3(.98,.73,.41))));
    float shelter=smoothstep(3.,7.4,p.y)*(1.-above);
    float outLight=.37+.17*n.y+.24*K+.085*noise2(p.xz*.4);
    outLight*=1.-.53*shelter;
    outLight+=.23*smoothstep(7.,9.7,p.z);
    if(tile)outLight=.279+.40*K+.159*max(0.,n.y)+paper*(.065+.14*max(0.,n.y));
    else outLight+=above*.09;
    float ambient=(.122+.047*n.y+.042*S+.027*stain)*(.56+.44*smoothstep(.6,3.1,side));
    ambient+=.05*max(0.,n.x)*smoothstep(2.,6.2,p.x)+.13*entry;
    ambient+=.13*max(0.,n.z)*smoothstep(1.5,6.64,p.z);
    float hit=e*(.22+1.33*S)+.39*entry*max(n.y,0.);
    float illumination=mix(outLight,ambient+hit,inHall);
    vec3 lit=color*illumination*ao*vec3(.936,.975,1.015);
    // A raking studio light takes over in the viewfinder.
    float key=smoothstep(-7.4,3.5,p.x+.48*p.y-3.6);
    if(!cloth&&k!=7.)lit+=paper*(1.-inHall)*(.14*K+.17*key*S+.04)*(1.-shelter*.54)*ao;
    if(timber && paper<1.){
      lit+=vec3(.088,.077,.066)*(.25+stain)*max(0.,n.y*.5+.45)*(.48+outer)*(1.-paper);
    }
    vec3 R=reflect(-V,n);
    if(tile){
      float glaze=pow(max(0.,dot(R,normalize(vec3(-.33,.8,-.47)))),10.);
      lit+=vec3(.49,.533,.57)*glaze*(.45+pore*.6)*(1.-paper*.85);
      lit+=.13*pow(1.-abs(dot(n,V)),3.)*(.4+stain);
    }
    if(stone||timber){
      float silk=pow(1.-sat(dot(V,n)),3.);
      lit+=vec3(.11,.12,.127)*(silk+.23*max(0.,n.y))*(.4+pore)*(.1+rim+.45*hit)*(1.-paper*.88);
    }
    if(k==4.){
      float wr=fbm(vec2(p.z,p.y)*2.83+.12);
      float c=smoothstep(.29,.67,wr);
      lit=mix(vec3(.34,.39,.392),vec3(.97,.976,.93),.36+.64*c);
      lit+=.22*(pore-.56);
    }
    if(cloth){
      float fold=.38+.59*S+.16*K+.15*stain+.051*pore;
      float sheen=pow(1.-sat(dot(n,V)),3.);
      lit=base*fold*(.88+.28*e)+(.023+.19*sheen)*(.15+.65*S+.55*e);
      if(base.r<base.b*1.6)lit=mute(lit);
    }
    if(k==9.){
      lit=base*(.42+.62*S+.18*K)+.22*pow(max(0.,dot(R,normalize(vec3(1.,1.,-.5)))),14.);
    }
    if(k==7.){
      float grainLine=noise2(vec2(770.*p.x,p.y*17.))+pore*.38;
      lit=mix(vec3(.30,.191,.107),vec3(1.,.869,.547),paper)*(.74+.31*grainLine);
    }
    if(k==8.)lit=vec3(.021,.020,.019);
    float depth=pow(1.-exp(-dist*(.021+inHall*.006)),1.31);
    vec3 haze=vec3(.29,.32,.327);
    float back=max(0.,-p.z-1.55);
    float farInside=smoothstep(0.,14.,back);
    haze=mix(haze,vec3(.084,.091,.097),inHall);
    lit=mix(lit,haze,depth*.69);
    lit*=1.-.21*farInside;
    lit=mix(lit,vec3(.024,.025,.029),smoothstep(9.,27.,back)*echo);
    lit+=vec3(.048,.052,.05)*e*min(1.,.22*dist);
    if(!cloth&&k!=7.)lit=mute(lit);
    lit+=grain0*(.022+.013*paper);
    gl_FragColor=vec4(max(vec3(.009),lit),1.);
  }`});

// Bake each movable group independently; world-space shading survives reassembly.
export function bake(root,mat=solid){
  const ps=[],ns=[],ts=[],cl=[],idx=[];
  const m=new T.Matrix4(), placement=new T.Matrix4(),normal=new T.Matrix3();
  const p=new T.Vector3(),n=new T.Vector3(),rgb=new T.Color();
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert();
  root.traverse(obj=>{
    if(!obj.isMesh)return;
    const g=obj.geometry,c=obj.material;
    const {position,normal:normalA,color}=g.attributes;
    c.color.getRGB(rgb,T.SRGBColorSpace);
    for(let rep=0;rep<(obj.isInstancedMesh?obj.count:1);rep++){
      m.multiplyMatrices(inv,obj.matrixWorld);
      if(obj.isInstancedMesh){obj.getMatrixAt(rep,placement);m.multiply(placement)}
      normal.getNormalMatrix(m);
      const start=ps.length/3;
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i).applyMatrix4(m);
        n.fromBufferAttribute(normalA,i).applyNormalMatrix(normal);
        ps.push(p.x,p.y,p.z);ns.push(n.x,n.y,n.z);
        let mul=color?Math.pow(color.getX(i),.8):1;
        cl.push(rgb.r*mul,rgb.g*mul,rgb.b*mul,c.userData.kind||0);
      }
      for(let i=0;i<(g.index?g.index.count:position.count);i++)idx.push(start+(g.index?g.index.getX(i):i));
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(ps,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(ns,3));
  g.setAttribute('pigment',new T.Float32BufferAttribute(cl,4));
  g.setIndex(idx);g.computeBoundingSphere();
  const out=new T.Mesh(g,mat);out.name=root.name;
  return out;
}
export function paint(color,kind=0){
  const m=new T.MeshStandardMaterial({color});
  m.userData.kind=kind;return m;
}

