import * as T from 'three';
import {paint,bake} from './light.js';
import {meshBox,meshCylinder} from './hall-parts.js';

function loft(g,rows,m,wrinkle=0,count=24){
  const pos=[],tri=[];
  for(let j=0;j<rows.length;j++){
    const [y,rx,rz,dx=0,dz=0]=rows[j];
    for(let i=0;i<count;i++){
      const a=2*Math.PI*i/count;
      const r=1+wrinkle*(Math.sin(7*a+2*y)+.57*Math.sin(11*a+y*4));
      pos.push(rx*Math.sin(a)*r+dx,y+wrinkle*.13*Math.cos(a*6.+y*3),rz*Math.cos(a)*r+dz);
      if(j){
        const k=j*count+i,n=j*count+(i+1)%count;
        tri.push(k-count,n-count,k,k,n-count,n);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(tri);geo.computeVertexNormals();
  const actor=new T.Mesh(geo,m);g.add(actor);return actor;
}
const hair=paint(0x1a1716,5),shoe=paint(0x211f1e,5),pants=paint(0x373636,5),skin=paint(0x9f8472,5);
export function figure(ghost=false){
  const person=new T.Group(),core=new T.Group(),legs=[],arms=[];
  const yellow=paint(ghost?0x555655:0xc0933a,5),shade=paint(ghost?0x3e4042:0xa77b2e,5);
  // Closed, pleated raincoat, dropped shoulders and folded hood.
  loft(core,[[.415,.01,.01],[.42,.238,.158,0,.024],[.443,.235,.155,0,.024],[.58,.221,.143,0,.020],[.86,.186,.132],[1.025,.154,.118],[1.072,.169,.12],[1.195,.177,.123,0,-.004],[1.322,.191,.102],[1.39,.167,.092],[1.42,.09,.068],[1.43,.04,.04]],yellow,.043,36);
  loft(core,[[1.006,.16,.123],[1.033,.162,.126],[1.05,.164,.125]],shade,.034);
  loft(core,[[1.127,.03,.024,0,.124],[1.213,.127,.071,0,.112],[1.322,.192,.083,0,.081],[1.387,.157,.12,0,.064],[1.41,.14,.103,0,.053],[1.42,.087,.075,0,.024]],shade,.059);
  loft(core,[[1.341,.153,.1,0,.06],[1.37,.17,.103,0,.058],[1.421,.143,.127,0,.045],[1.44,.099,.084,0,.023]],yellow,.041);
  loft(core,[[1.39,.054,.062],[1.45,.049,.055,0,-.019],[1.496,.08,.08,0,-.024],[1.58,.087,.105,0,-.026],[1.65,.074,.086],[1.683,.027,.031]],skin);
  loft(core,[[1.282,.122,.064,.002,.065],[1.33,.129,.073,0,.062],[1.43,.109,.11,0,.03],[1.57,.105,.119,0,-.01],[1.632,.094,.108,0,-.013],[1.672,.069,.084,0,-.008],[1.694,.038,.042],[1.698,0,0]],hair,.044,32);
  const seam=(path,r,mat)=>{
    const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
    core.add(new T.Mesh(new T.TubeGeometry(curve,20,r,5),mat));
  };
  const button=(x,y,z,r,h,m)=>{
    const part=meshCylinder(core,r,r,h,[x,y,z],m,'body',18);part.rotation.x=Math.PI/2;
  };
  const trim=paint(ghost?0x343532:0x936527,5);
  for(const s of [-1,1]){
    seam([[s*.087,1.413,.074],[s*.185,1.331,.117],[s*.164,1.273,.17],[s*.016,1.13,.145]],.004,trim);
    seam([[s*.094,1.564,.045],[s*.12,1.461,.085],[s*.111,1.368,.07],[s*.113,1.337,.056]],.007,hair);
  }
  if(ghost){
    const alloy=paint(0xbcbcb2,9),leather=paint(0x1d1e1b,9),glass=paint(0x0a0a09,9);
    for(let i=0;i<6;i++)button(.019,1.29-i*.118,-.133-i*.006,.009,.015,leather);
    seam([[-.028,1.35,-.115],[-.025,1.10,-.131],[-.025,.92,-.139],[-.025,.48,-.153]],.006,trim);
    meshBox(core,[.214,.125,.091],[0,1.528,-.161],shoe);
    meshBox(core,[.211,.018,.093],[0,1.595,-.161],alloy);
    meshBox(core,[.079,.026,.072],[0,1.614,-.163],pants);
    for(const [r,d,mat] of [[.058,-.202,alloy],[.056,-.209,leather],[.054,-.214,alloy],[.053,-.218,leather],[.052,-.226,alloy],[.051,-.229,leather],[.047,-.234,alloy],[.045,-.237,leather],[.035,-.239,glass],[.03,-.24,leather],[.029,-.241,glass]]){
      const lens=meshCylinder(core,r,r,.031,[0,1.525,d],mat,'camera',48);lens.rotation.x=Math.PI/2;
    }
    for(let i=0;i<21;i++){
      const a=i*2*Math.PI/21;
      button(.041*Math.cos(a),1.525+.041*Math.sin(a),-.2535,.00093,.002,alloy);
    }
    meshBox(core,[.056,.021,.006],[0,1.612,-.202],alloy);
    meshBox(core,[.039,.015,.009],[0,1.612,-.205],glass);
    for(let s of [-1,1]){
      meshCylinder(core,.018,.018,.017,[s*.069,1.611,-.164],alloy,'dial',18);
      seam([[.101*s,1.513,-.17],[.129*s,1.352,-.172],[.101*s,1.146,-.21],[0,1.078,-.215]],.006,leather);
    }
    meshBox(core,[.034,.018,.015],[.064,1.56,-.212],alloy);
    meshBox(core,[.03,.013,.025],[-.071,1.61,-.175],alloy);
    for(const [x,y,r] of [[-.015,1.541,.006],[-.007,1.533,.002],[.019,1.511,.003]]){
      const dot=new T.Mesh(new T.SphereGeometry(r,8,5),paint(0xf7f4e7,5));
      dot.position.set(x,y,-.258);core.add(dot);
    }
    for(const s of [-1,1]){
      const arm=(a,b,r1,r2,mat)=>{
        const va=new T.Vector3(...a),vb=new T.Vector3(...b);
        const piece=meshCylinder(core,r2,r1,va.distanceTo(vb),va.clone().lerp(vb,.5).toArray(),mat);
        piece.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),vb.sub(va).normalize());
      };
      const elbow=[.215*s,1.151,-.229];
      arm([.147*s,1.346,-.018],elbow,.092,.076,yellow);
      loft(core,[[1.085,.026,.031,s*.215,-.222],[1.1,.064,.063,s*.215,-.22],[1.16,.088,.087,s*.214,-.225],[1.179,.084,.081,s*.214,-.223],[1.204,.09,.085,s*.208,-.225],[1.216,.077,.078,s*.202,-.22],[1.24,.08,.081,s*.196,-.214],[1.335,.071,.071,s*.15,-.202],[1.396,.064,.067,s*.135,-.198],[1.417,.059,.056,s*.132,-.19],[1.428,.064,.06,s*.123,-.182],[1.447,.048,.048,s*.12,-.18]],shade,.053,26);
      arm([.124*s,1.426,-.184],[.113*s,1.466,-.185],.054,.047,yellow);
      arm([.113*s,1.454,-.181],[.113*s,1.526,-.183],.04,.028,skin);
      for(let i=0;i<4;i++){
        const finger=new T.Mesh(new T.SphereGeometry(1,15,9),skin);
        finger.scale.set(.034-i*.0025,.0104,.013);
        finger.rotation.z=.22*s;
        finger.position.set((.093+i*.003)*s,1.556-.021*i-(s<0?.006:0),-.211);
        core.add(finger);
      }
      for(const [pos,size,mat] of [[[.116*s,1.522,-.182],[.026,.046,.032],skin]]){
        const joint=new T.Mesh(new T.SphereGeometry(1,12,8),mat);
        joint.position.set(...pos);joint.scale.set(...size);core.add(joint);
      }
    }
  }
  const upper=bake(core);person.add(upper);
  for(const side of [-1,1]){
    const leg=new T.Group(),arm=new T.Group();
    loft(leg,[[-.755,.052,.044],[-.71,.064,.062],[-.58,.061,.072],[-.44,.076,.072],[-.375,.074,.081],[-.33,.077,.075],[0,.075,.082]],pants,.047,16);
    loft(leg,[[-.856,.069,.132,0,-.039],[-.829,.072,.132,0,-.04],[-.776,.066,.113,0,-.027],[-.74,.057,.065],[-.68,.054,.056]],shoe,.016);
    const l=bake(leg);l.position.set(side*.092,.856,side*.034);person.add(l);legs.push(l);
    if(ghost)continue;
    loft(arm,[[-.544,.041,.053,side*.048,-.077],[-.51,.061,.056,side*.052,-.068],[-.29,.071,.064,side*.062,-.012],[-.25,.072,.066,side*.053,.009],[-.14,.079,.074,side*.038],[-.046,.085,.078,side*.019],[.025,.064,.067],[.055,.004,.009]],yellow,.039);
    loft(arm,[[-.645,.009,.017,side*.063,-.081],[-.596,.032,.038,side*.068,-.078],[-.53,.03,.033,side*.065,-.073],[-.5,.035,.039,side*.047,-.068]],skin);
    const a=bake(arm);a.position.set(side*.158,1.338,0);person.add(a);arms.push(a);
  }
  const shadow=new T.Mesh(new T.PlaneGeometry(1.4,.95),new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader:'varying vec2 c;void main(){c=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 c;void main(){gl_FragColor=vec4(.007,.006,.006,.91*exp(-22.*dot(c-.5,c-.5)));}'}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(-.05,.011,0);person.add(shadow);
  function pose(t,walk=0){
    upper.position.y=.003*Math.sin(2.25*t)+.014*walk*Math.sin(12*t);
    upper.rotation.y=.027*Math.sin(1.7*t);
    for(let i=0;i<2;i++){
      let swing=walk*Math.sin(6*t+Math.PI*i);
      legs[i].rotation.x=swing*.37;
      legs[i].position.y=.856+Math.max(0,walk*Math.cos(6*t+i*Math.PI))*.049;
      if(!ghost)arms[i].rotation.x=-swing*.27+.023*Math.sin(2*t+i);
    }
  }
  return {person,pose};
}
export function cast(scene){
  const lead=figure(),past=figure(true);
  const repeats=[lead.person.clone(),lead.person.clone(),lead.person.clone()];
  scene.add(lead.person,...repeats,past.person);
  function position(t,run,player){
    const {phase,walkIn,loops,closed}=run;
    let main=lead.person;
    past.person.visible=false;
    repeats.forEach(o=>o.visible=false);
    if(run.ending==='together'){
      main.visible=true;main.position.set(.46,.015,9.83);main.rotation.y=.4;
      return;
    }
    if(!['corridor','end'].includes(phase)){
      let p=T.MathUtils.smoothstep(13.65-player.z,0,5.9);
      let last=T.MathUtils.smoothstep(walkIn,0,1);
      main.position.set(.085+3.47*(p*.93+.07*last),.681,4.56-3.86*(p*.56+.44*last));
      main.rotation.y=-(1.-p)*.56-1.06*Math.sin(p*Math.PI);
      main.visible=true;lead.pose(t,p>.01&&p<.96?.86:.01);
    }else{
      main.visible=false;
      const forward=(1.2-player.z)/5.1;
      for(let j=0;j<repeats.length;j++){
        let obj=repeats[j],z=.48-j*5.1;
        let shift=T.MathUtils.smoothstep(forward-j,-.52,.014);
        obj.visible=!closed&&player.z>z+.38&&shift<.999&&
          (j===0||(!run.marked&&player.z<1.4&&j===1))&&!run.paired;
        obj.position.set(3.045+.045*Math.sin(t*1.93+j)-shift*.99,.684,z);
        obj.rotation.y=.19+shift*.88;
        obj.children[0].position.y=.006*Math.cos(t*2+j);
        obj.children[0].rotation.y=.072*Math.sin(t*1.5+j);
      }
      if(run.paired&&loops>run.atLoop&&!closed){
        const a=Math.min(1,run.sinceLoop/6);
        past.person.visible=true;past.person.position.set(4.5,.681,5.64-.87*a);
        past.person.rotation.y=Math.atan2(4.5-player.x,past.person.position.z-player.z);past.pose(t,0);
        if(run.ending==='caught'){
          past.person.position.set(run.trapX,.681,run.trapZ);past.person.rotation.y=Math.PI;
          main.visible=true;main.position.set(run.trapX+.44,.681,run.trapZ-.38);main.rotation.y=.32;
        }
      }
    }
  }
  // The returned frame is exposed from a second physical camera in this aisle.
  function poseForReturn(player,t){
    repeats.forEach(o=>o.visible=false);
    past.person.visible=lead.person.visible=true;
    past.person.position.set(player.x,.681,player.z);
    past.person.rotation.y=.065;
    const side=player.x>5.61?-1:1;
    lead.person.position.set(player.x+.365*side,.681,player.z+.425);
    lead.person.rotation.y=Math.PI+.2*side;
    lead.pose(t,0);past.pose(t,0);
    return side;
  }
  return {position,poseForReturn,visitor:past.person,passenger:lead.person};
}

