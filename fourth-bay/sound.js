// Original procedural Foley. No downloads, samples, speech synthesis or microphones.
export function sound(){
  let ctx,out,buf,shelter,tone,muted=false;
  function enable(){
    if(ctx){ctx.resume().catch(()=>{});return;}
    if(!window.AudioContext)return;
    ctx=new AudioContext();
    buf=ctx.createBuffer(2,3*ctx.sampleRate,ctx.sampleRate);
    for(let ch=0;ch<2;ch++){
      let d=buf.getChannelData(ch);
      for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    }
    out=ctx.createGain();out.gain.value=muted?0:.64;out.connect(ctx.destination);
    let src=ctx.createBufferSource();src.buffer=buf;src.loop=true;
    tone=ctx.createBiquadFilter();tone.type="lowpass";tone.frequency.value=3900;
    shelter=ctx.createGain();shelter.gain.value=.122;
    src.connect(tone).connect(shelter).connect(out);src.start();
    for(const hz of [68,101.4,102.05]){
      let a=ctx.createOscillator(),gain=ctx.createGain();a.frequency.value=hz;gain.gain.value=.009;
      a.connect(gain).connect(out);a.start();
    }
  }
  function ping(f,g,seconds,after=0,pan=0,noise=false){
    if(!ctx||muted||ctx.state!=='running')return;
    let t=ctx.currentTime+after;
    const src=noise?ctx.createBufferSource():ctx.createOscillator(),amp=ctx.createGain(),pos=ctx.createStereoPanner();
    pos.pan.value=pan; amp.connect(pos).connect(out);
    if(noise){
      const fil=ctx.createBiquadFilter();fil.type='lowpass';fil.frequency.value=f;src.buffer=buf;
      src.connect(fil).connect(amp);
    }else{
      src.frequency.setValueAtTime(f,t);src.frequency.exponentialRampToValueAtTime(.93*f,t+seconds);src.connect(amp);
    }
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.exponentialRampToValueAtTime(g,t+.006);
    amp.gain.exponentialRampToValueAtTime(.0001,t+seconds);
    src.start(t);src.stop(t+seconds+.01);
  }
  function inside(v){if(ctx){shelter.gain.setTargetAtTime(.13-.084*v,ctx.currentTime,.19);tone.frequency.setTargetAtTime(4200-3150*v,ctx.currentTime,.22)}}
  function step(indoor,foot){
    ping(indoor?138:102,.05,.16,0,foot*.22);
    ping(indoor?450:1150,.21,.21,.008,foot*.2,true);
    if(!indoor)ping(4100,.064,.135,.051,foot*.22,true);
    else ping(110,.014,.25,.147,-foot*.23);
  }
  function knock(a=0){
    for(let j of [0,.335]){ping(237,.138,.224,a+j,.58);ping(491,.061,.145,a+j,.49);ping(740,.16,.123,a+j,.5,true);ping(216,.042,.49,a+j+.085,-.48)}
  }
  return {enable,inside,step,knock,pause(v){if(ctx)out.gain.setTargetAtTime(muted?0:v?.15:.64,ctx.currentTime,.095)},
    toggle(){muted=!muted;if(ctx)out.gain.setTargetAtTime(muted?0:.64,ctx.currentTime,.073);return !muted},
    note(i){
      const p=[293.66,392,440,587.33][i];
      ping(p,.088,.58,0,(i-1.5)*.32);ping(p*2.012,.043,.27);
      ping(2240,.081,.079,.005,0,true);
    },
    // Dry clappers and low opera drum alternate with a bent bronze tail.
    foley(action){
      if(action==='double'){knock();return}
      if(action==='stick'||action==='drum'){
        const n=action==='drum'?79:391;
        ping(n,.16,.44);ping(n*1.4,.077,.21,.007);ping(n*4.7,.24,.099,.002,0,true);
        if(n===79)ping(55,.112,.92,.052);
      }
      if(action==='metal'){
        [491,712,1161,1729,2417].forEach((p,i)=>ping(p,.053/(1+i*.41),1.26-i*.19,i*.004,.41));
        ping(2050,.21,.107,0,.28,true);
      }
      if(action==='slide'||action==='swish'){
        for(let i=0;i<7;i++)ping(520+i*306,.115*(1-i*.086),.149,i*.021,-.87+.29*i,true);
        if(action==='slide')ping(168,.089,.17,.19,.43);
      }
      if(action==='water'){
        for(let i=0;i<5;i++){
          ping(430+340*i,.105,.29,i*.057,i*.17-.4,true);
          ping(211+Math.random()*415,.036,.112,i*.068+.018,.2);
        }
      }
    },
    // Timber under load, a short metallic tail, then a very dry latch.
    bend(dir){
      ping(113,.063,.45,0,-.36*dir);ping(460,.17,.62,0,-.63*dir,true);
      ping(239,.039,.26,.117,-.09*dir);ping(1790,.141,.27,.186,.61*dir,true);
      ping(938,.024,.41,.27,.54*dir);ping(501,.031,.54,.32,.38*dir);
    },
    latch(){
      ping(59,.177,1.52);ping(127,.1,.51);ping(1330,.27,.171,0,.1,true);
      ping(224,.058,1.38,.064,-.39);ping(445,.048,1.59,.074,.44);
    },
    sting(){
      ping(128,.129,.45);ping(4110,.19,.114,.019,.52,true);
      ping(513,.073,.44,.026,.22);ping(1080,.035,1.04,.031,.31);
      ping(96,.114,.95,.28,-.39);ping(263,.053,.71,.33,-.12);
    },
    pair(foot){
      ping(133,.076,.23,0,foot*.31);ping(1290,.195,.19,.007,-.36,true);
      ping(194,.052,.19,.194,-foot*.31);ping(1730,.131,.22,.206,.49,true);
    },
    miss(){ping(188,.09,.21);ping(602,.122,.24,0,.13,true);ping(90,.029,.65,.18,-.68)},
    flash(){ping(2600,.35,.063,0,.12,true);ping(654,.056,.08,.009);ping(1610,.27,.055,.101,0,true);ping(220,.038,.124,.11)},
    match(){ping(980,.053,.19);ping(1620,.042,.24,.079)},
    unknown(){
      ping(1860,.34,.094,0,-.74,true);ping(590,.082,.27,.14,-.55,true);
      ping(1230,.153,.105,.16,-.65,true);ping(87,.14,1.73,.13);ping(243,.06,1.83,.28,.58);
    },
    frame(open){ping(open?670:381,.048,.122);ping(1122,.11,.135,.02,0,true)},
    loop(){ping(72,.11,1.37);ping(149,.029,1.81,.1,.5);ping(341,.023,.35,.34,-.38)},
    click(){ping(930,.052,.17)},drip(){let p=Math.random()*2-1;ping(620+Math.random()*350,.010,.106,0,p);ping(3800,.045,.082,.013,p,true)}};
}

