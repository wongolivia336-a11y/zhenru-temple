// Fixed-grain masks. Draw once at startup, independent of the WebGL surfaces.
// Edge stains, bristles and seal ink are CSS masks, so the buttons remain text.
export function brushwork(){
  let seed=4271;
  function random(){seed=Math.imul(1664525,seed)+1013904223>>>0;return seed/4294967296}
  const noise=Float32Array.from({length:65536},random);
  const lerp=(a,b,t)=>a+t*(b-a);
  const v=(x,y)=>noise[(x&255)+(y&255)*256];
  function n(x,y){
    const i=Math.floor(x),j=Math.floor(y),dx=x-i,dy=y-j;
    return lerp(lerp(v(i,j),v(i+1,j),dx),lerp(v(i,j+1),v(i+1,j+1),dx),dy);
  }
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  function bake(name,w,h,fn){
    canvas.width=w;canvas.height=h;
    const img=c.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)
      img.data[4*(i+j*w)+3]=255*fn(i/w,j/h,i,j);
    c.putImageData(img,0,0);
    document.documentElement.style.setProperty('--'+name,'url('+canvas.toDataURL()+')');
  }
  const edge=(x,y)=>{
    const r=.18*n(x*4,y*5)+.11*n(x*9,y*11)+.057*n(x*29,y*33)+.021*n(x*87,y*83)+.019*random();
    const wav=.67+.048*Math.sin(6*y)-.10*Math.sin(3.14159*y);
    const stain=wav-x+r-.183;
    return Math.min(.986,(.117+stain)*2.5+(stain>.02?.082:0)+(stain>.19?.09:0));
  };
  bake('mist',368,412,edge);
  bake('skyMist',264,258,(x,y)=>edge(y,x));
  bake('stroke',436,129,(x,y,i,j)=>{
    const e=(y-.5-.032*Math.sin(3.4*x)+.038*x)*2;
    const body=.985+.049*n(x*16,y*3)+.028*n(i*.20,j*.32);
    const drag=j+5.1*Math.sin(i*.009)+2.8*Math.sin(i*.017+j*.015);
    const fibres=n(i*.006,drag*.74);
    const start=.088+.024*e+.028*n(12,drag*.059)+.036*fibres+.038*e*e;
    const stop=.881+.055*n(.2,drag*.077)-.089*fibres-.036*e*e;
    const q=Math.min((x-start)*65,(stop-x)*24,(body*.68-Math.abs(e))*28);
    const dry=Math.max(q,(q+.75)*Math.pow(fibres,2));
    return Math.max(0,Math.min(1,dry))*(.895+.113*n(i*.01,j*.45)+.055*random())+
      ((x>start-.013&&x<stop+.09&&Math.abs(e)<.74&&n(i*.002,drag)>.69)?.35:0);
  });
  bake('enso',174,174,(x,y,i,j)=>{
    const a=Math.atan2(y-.5,x-.5)+Math.PI,d=Math.hypot(x-.5,y-.5)*2;
    const r=.884+.016*Math.sin(3*a)+.016*Math.cos(7*a)+.017*n(24*x,24*y);
    const thick=.023+.041*Math.sin(.5*a)**2+.012*Math.cos(5*a);
    const mark=1-Math.abs(d-r)/thick;
    return Math.min(1,mark*2+n(5*a,d*109)*.98)*(.62+.38*random())*(a>.10?1:.12);
  });
  bake('cinnabar',103,115,(x,y,i,j)=>{
    const border=Math.min(x,y,1-x,1-y);
    const chipped=n(i*.46,j*.53)*.38+.5*random()+.12*n(i*.08,j*.081);
    if(border<.031-.013*chipped+.017*n(i*.17,j*.21))return 0;
    if(border>.075&&border<.094)return chipped>.59?.55:.18;
    return (chipped<.14||chipped>.89?.19:1)*(.91+.125*chipped);
  });
}
