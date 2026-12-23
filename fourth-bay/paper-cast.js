// Interchangeable pose studies, registered at the feet. The PNG is a single
// row of three equal cells — back view, sidelong glance, photographer.
// The figures participate in depth testing, the planar reflection and the
// second camera exposure, but have no bone rig or projected animation.
import * as T from 'three';
import {u} from './light.js';

export function paperCast(scene,texture){
  // The artwork is display-referred, like the other scene materials.
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  function cutout(name,height){
    const root=new T.Group();
    root.name=name;
    const media=new T.ShaderMaterial({
      uniforms:{ink:{value:texture},cell:{value:0},view:u.view,gain:{value:1}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform sampler2D ink;uniform float cell,view,gain;varying vec2 v;'+
      'void main(){vec4 p=texture2D(ink,vec2((cell+v.x)/3.,v.y));if(p.a<.39)discard;'+
      'float grey=dot(p.rgb,vec3(.245,.69,.065));'+
      'float wax=smoothstep(.032,.18,p.r-p.b)*step(cell,1.5);'+
      'vec3 base=mix(p.rgb,vec3(grey),view*(1.-wax));'+
      'vec3 light=mix(vec3(.93,.95,.96),vec3(1.28,1.20,.92),wax);'+
      'gl_FragColor=vec4(base*light*gain*(.8+v.y*.26),1.);}',
      side:T.DoubleSide
    });
    const figure=new T.Mesh(new T.PlaneGeometry(height*.5,height),media);
    figure.position.y=height*(.5-.009);
    const shade=new T.Mesh(new T.PlaneGeometry(1.04,.56),new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;void main(){vec2 d=(v-.5)*2.;float a=exp(-dot(d,d)*5.6);gl_FragColor=vec4(.016,.011,.008,.69*a);}'
    }));
    shade.rotation.x=-Math.PI/2;shade.position.y=.006;
    root.add(figure,shade);scene.add(root);root.visible=false;
    function place(cell,x,z,eyeX,eyeZ,gain=1){
      root.position.set(x,.684,z);
      root.rotation.y=Math.atan2(eyeX-x,eyeZ-z);
      media.uniforms.cell.value=cell;media.uniforms.gain.value=gain;
      root.visible=true;
    }
    return {root,place};
  }
  const coat=cutout('阿禾 · 背影与回望',1.69);
  const other=cutout('对面的摄影人',1.744);
  function clear(){coat.root.visible=other.root.visible=false}
  function position(t,r,p){
    clear();
    if(r.phase==='opening'||r.phase==='court'){
      if(!r.vacant)coat.place(r.glance?1:0,.045,4.6,p.x,p.z,1.09);
      return;
    }
    if(r.phase==='intro')return;
    if(r.ending==='together'){
      coat.place(1,.46,9.83,p.x,p.z,1.21);
      coat.root.position.y=.015;
      return;
    }
    if(!r.paired){
      const second=!r.marked&&p.z<1.36;
      const z=.40-(second?5.1:0);
      if(p.z>z+.76){
        // Looking through the viewfinder reveals the over-the-shoulder pose.
        coat.place(u.view.value>.41?1:0,3.155,z,p.x,p.z,1.12);
      }
    }else if(r.ending==='caught'){
      other.place(2,r.trapX,r.trapZ,p.x,p.z,1.22);
      coat.place(0,r.trapX+.45,r.trapZ-.38,p.x,p.z,1.05);
    }else if(r.loops>r.atLoop&&!r.closed){
      if(u.view.value<.36)coat.place(1,4.5,5.22,p.x,p.z,1.24);
      else other.place(2,4.5,5.22,p.x,p.z,1.37);
    }
  }
  function poseForReturn(p){
    clear();
    const side=p.x>5.61?-1:1,ex=p.x-.096*side,ez=p.z-2.17;
    other.place(2,p.x,p.z,ex,ez,1.28);
    coat.place(1,p.x+.37*side,p.z+.318,ex,ez,1.08);
    return side;
  }
  return {position,poseForReturn,visitor:other.root,passenger:coat.root,glance(on){coat.place(on?1:0,0,0,0,1,1.25)}};
}
