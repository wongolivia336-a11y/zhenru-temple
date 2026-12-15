import * as THREE from "three";

// All surfaces generated locally, independent of the reference photographs.
export function randomStream(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}

function paint(size, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d"), size);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export function ageSurfaces(mats) {
  const rand = randomStream(905);
  const texture = wood => paint(512, (ctx, size) => {
    const pixels = ctx.createImageData(size, size);
    const field = new Float32Array(size * size);
    // Periodic, multi-scale weathering. Timber stretches along the V axis.
    for (let n = 4; n <= size; n *= 2) {
      const h = wood ? Math.max(2, n/16) : n;
      const noise = Float32Array.from({length:n*h}, () => rand() - .5);
      for (let j = 0; j < size; j++) {
        const y = j*h/size, t = y%1, a = Math.floor(y)*n, b = (a+n)%(n*h);
        const bend = wood ? 0.005*Math.sin(j*Math.PI/128) : 0;
        for (let i = 0; i < size; i++) {
          const x = (1+i/size+bend)*n, u = x%1, p = Math.floor(x)%n, q = (p+1)%n;
          field[j*size+i] += ((noise[a+p]*(1-u)+noise[a+q]*u)*(1-t)
            +(noise[b+p]*(1-u)+noise[b+q]*u)*t) * (wood ? 28 : 18);
        }
      }
    }
    for (let i=0; i<field.length; i++) {
      const c = 211+field[i]+rand()*16;
      pixels.data.set([c, c, c, 255], i*4);
    }
    ctx.putImageData(pixels, 0, 0);
  });
  const oak = texture(true), stone = texture(false);
  for (const name of ["wood","woodLight","woodEdge","woodDark","stone","stoneDark","stoneLight","wall","wallShadow"]) {
    const mat = mats[name];
    mat.map = name.startsWith("wood") ? oak : stone;
    mat.bumpMap = mat.map;
    mat.bumpScale = name.startsWith("wood") ? .003 : .009;
  }
}

// Bake local transforms into one buffer per selectable, independently moving
// part and finish. Keep visibility switches and instancing outside the batch.
export function batchJoinery(group, omit = []) {
  const buckets = new Map();
  group.updateWorldMatrix(true, true);
  const inverse = group.matrixWorld.clone().invert();
  function collect(mesh) {
    if (omit.includes(mesh)) return;
    if (mesh.isGroup) {
      mesh.children.forEach(collect);
      return;
    }
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.geometry.attributes.color) return;
    const id = [mesh.userData.part, mesh.material.uuid, mesh.castShadow, mesh.receiveShadow].join("/");
    if (!buckets.has(id)) buckets.set(id, []);
    buckets.get(id).push(mesh);
  }
  collect(group);
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    const points=[], normals=[], uvs=[], indices=[];
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (const mesh of meshes) {
      const matrix = inverse.clone().multiply(mesh.matrixWorld);
      const normal = new THREE.Matrix3().getNormalMatrix(matrix);
      const {index,attributes:{position,normal:ns,uv}} = mesh.geometry;
      const base = points.length/3;
      const box = mesh.geometry.type === "BoxGeometry";
      const dims = mesh.geometry.parameters;
      for (let i=0; i<position.count; i++) {
        v.fromBufferAttribute(position,i);
        n.fromBufferAttribute(ns,i);
        if (box && mesh.material.map) {
          const {width:w,height:h,depth:d} = dims;
          const span = Math.max(w,h,d);
          const s = Math.abs(n.x) ? v.z : v.x;
          const t = Math.abs(n.y) ? v.z : v.y;
          const vertical = span === h || (span === d && Math.abs(n.y));
          uvs.push((vertical?s:t)*1.9 + base*.013, (vertical?t:s)*.34);
        } else uvs.push(uv?.getX(i) || 0, uv?.getY(i) || 0);
        v.applyMatrix4(matrix);
        n.applyNormalMatrix(normal);
        points.push(v.x,v.y,v.z);
        normals.push(n.x,n.y,n.z);
      }
      for (let i=0; i<(index?.count ?? position.count); i++) indices.push(base + (index ? index.getX(i) : i));
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    geometry.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);
    const first=meshes[0], batch=new THREE.Mesh(geometry,first.material);
    batch.name = first.userData.part+" / "+meshes.length;
    batch.userData = {part:first.userData.part, evidence:"RESEARCH_GEOMETRY_NOT_SURVEY"};
    batch.castShadow=first.castShadow;
    batch.receiveShadow=first.receiveShadow;
    group.add(batch);
  }
}

export function addPaving(scene) {
  const rand=randomStream(1320);
  const map=paint(1024,(ctx,size)=>{
    // Fade the joints into the paper at the edge of the court.
    ctx.translate(size/2,size/2);
    ctx.fillStyle="#aaa699";
    ctx.fillRect(-512,-512,1024,1024);
    for(let y=-24;y<24;y++) for(let x=-13;x<13;x++){
      const c=212+Math.floor(rand()*18);
      ctx.fillStyle="rgb("+c+","+(c-2)+","+(c-10)+")";
      ctx.fillRect(43*x+21*(y%2),22*y,42.35,21.4);
    }
    const shade=ctx.createRadialGradient(0,0,155,0,0,320);
    shade.addColorStop(0,"#282018ad");
    shade.addColorStop(1,"#28201800");
    ctx.fillStyle=shade;
    ctx.fillRect(-512,-512,1024,1024);
    ctx.save();
    ctx.translate(9.35*size/44,-9.35*size/44);
    ctx.scale(1,.82);
    const soil=ctx.createRadialGradient(0,0,3,0,0,70);
    soil.addColorStop(0,"#291a0fb0");
    soil.addColorStop(1,"#291a0f00");
    ctx.fillStyle=soil;
    ctx.fillRect(-72,-72,144,144);
    ctx.restore();
    ctx.globalCompositeOperation="destination-in";
    const fade=ctx.createRadialGradient(0,0,138,0,0,500);
    fade.addColorStop(0,"#000");
    fade.addColorStop(.38,"#000a");
    fade.addColorStop(1,"#0000");
    ctx.fillStyle=fade;
    ctx.fillRect(-512,-512,1024,1024);
  });
  const stone = new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
  const shadow = new THREE.ShadowMaterial({opacity:.22,color:0x352d23,depthWrite:false});
  for (const mat of [stone,shadow]) {
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(44,44),mat);
    surface.rotation.x=-Math.PI/2;
    surface.position.y=mat===stone ? -.035 : -.03;
    surface.receiveShadow=mat===shadow;
    surface.renderOrder=mat===stone ? -3 : -2;
    scene.add(surface);
  }
}

export function plaqueMaterial() {
  const map=paint(512,(ctx,size)=>{
    ctx.fillStyle="#1e2b32";
    ctx.fillRect(0,0,size,size);
    ctx.strokeStyle=ctx.fillStyle="#e7c78a";
    ctx.lineWidth=6;
    ctx.strokeRect(22,12,468,488);
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.font='bold 112px KaiTi,"STKaiti","Songti SC",serif';
    ctx.scale(2,1);
    [..."法界真如"].forEach((c,i)=>ctx.fillText(c,128,91+111*i));
  });
  return new THREE.MeshBasicMaterial({map,toneMapped:false});
}

// Abstract ink washes on the margin of the sheet. They are outside the
// model, unlabelled as geography, and excluded from the study GLB.
export function drawInkWash(container) {
  const rand=randomStream(9381);
  const paper=document.createElement("canvas");
  paper.width=2400;
  paper.height=1000;
  const ctx=paper.getContext("2d");
  for (let l=0; l<3; l++) {
    const base=565+l*83;
    const wash=ctx.createLinearGradient(0,base-190,0,base+91);
    wash.addColorStop(0,["#939a9554","#84908450","#6b786743"][l]);
    wash.addColorStop(.75,"#93978e17");
    wash.addColorStop(1,"#93978e00");
    ctx.fillStyle=wash;
    const octaves=Array.from({length:10},(_,i)=>{
      const step=520/2**i, amp=168*.61**i;
      const samples=Array.from({length:Math.ceil(2400/step)+1},()=>rand()-.5);
      return x=>{
        const k=Math.floor(x/step);
        return amp*THREE.MathUtils.lerp(samples[k],samples[k+1],x/step-k);
      };
    });
    ctx.beginPath();
    ctx.moveTo(0,1000);
    for(let x=0;x<=2400;x++){
      const fall=Math.abs(x-1200)/1200;
      const height=octaves.reduce((sum,octave)=>sum+octave(x),0);
      const y=base+height-132*fall**5+Math.sin(x/77-l)*18;
      ctx.lineTo(x,y);
    }
    ctx.lineTo(2400,1000);
    ctx.fill();
  }
  const veil=ctx.createLinearGradient(0,0,2400,0);
  for(const t of [0,.19,.31,.69,.81,1]) veil.addColorStop(t,t>.2 && t<.8?"#0000":"#000");
  ctx.fillStyle=veil;
  ctx.globalCompositeOperation="destination-in";
  ctx.fillRect(0,0,2400,1000);
  container.replaceChildren(paper);
}
