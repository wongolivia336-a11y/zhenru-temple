// Geometry from ../hall-model.js. Rebuild with node fourth-bay/extract.mjs.
import * as THREE from "three";
import { addRoofTileStudy } from "../model-fidelity.js";
import { createHipGableStudy } from "../reconstruction/hip-gable-topology.mjs";
import { addEaveTerminations } from "../reconstruction/eave-details.js";
const POST_X = [-6.7, -3.05, 3.05, 6.7];
const POST_Z = [-6.5, -3.9, 1.2, 6.5];


function meshBox(parent, dimensions, position, material, part) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (part) mesh.userData.part = part;
  parent.add(mesh);
  return mesh;
}
function meshCylinder(parent, topRadius, bottomRadius, height, position, material, part, segments = 12) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments, 1), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (part) mesh.userData.part = part;
  parent.add(mesh);
  return mesh;
}
function beamBetween(parent, a, b, thickness, material, part, width = thickness) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(direction.length(), thickness, width), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (part) mesh.userData.part = part;
  parent.add(mesh);
  return mesh;
}
function cylinderBetween(parent, a, b, radius, material, part, segments = 10) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius, direction.length(), segments), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (part) mesh.userData.part = part;
  parent.add(mesh);
  return mesh;
}
function addLineSegments(parent, points, material, part) {
  if (!points.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  const lines = new THREE.LineSegments(geometry, material);
  if (part) lines.userData.part = part;
  parent.add(lines);
  return lines;
}
function addTube(parent, points, radius, material, part) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(2,points.length), radius, 7, false), material);
  mesh.castShadow = true;
  if (part) mesh.userData.part = part;
  parent.add(mesh);
  return mesh;
}
function polygonMesh(parent, vertices, material, part) {
  const positions = [];
  for (let i = 1; i < vertices.length - 1; i += 1) positions.push(...vertices[0], ...vertices[i], ...vertices[i + 1]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (part) mesh.userData.part = part;
  parent.add(mesh);
  return mesh;
}

function buildStoneBase(group, mats) {
  meshBox(group,[15.12,.22,14.92],[0,.09,0],mats.stoneDark,"base");
  meshBox(group,[14.86,.35,14.64],[0,.36,0],mats.stone,"base");
  for (let i=0;i<15;i++) for (let j=0;j<15;j++) {
    meshBox(group,[.994,.15,.98],[i-7,.605,(j-7)*.986],
      (i>0 && i<14 && j>0 && j<14)?mats.stoneDark:((i*7+j*19)%13<3?mats.stoneLight:mats.stone),"base");
  }
  for (const x of POST_X) for (const z of POST_Z) {
    meshBox(group,[.72,.105,.72],[x,.72,z],mats.stoneLight,"base");
    meshCylinder(group,.31,.36,.10,[x,.812,z],mats.stone,"base",24);
    meshCylinder(group,.285,.31,.06,[x,.88,z],mats.stoneLight,"base",24);
  }
  for (let i=0;i<4;i++) {
    const z=7.54 + i*.415, h=.68-i*.17;
    meshBox(group,[4.36,h,.47],[0,h/2,z],mats.stone,"base");
    meshBox(group,[4.4,.06,.49],[0,h-.03,z+.025],mats.stoneLight,"base");
    for (const x of [-2.31,2.31])
      meshBox(group,[.24,h+.1,.416],[x,h/2+.04,z],mats.stoneDark,"base");
  }
}

function buildTaperedColumn(parent, x, z, material) {
  const profile = [
    new THREE.Vector2(0.255, 0), new THREE.Vector2(0.27, 0.09),
    new THREE.Vector2(0.235, 0.22), new THREE.Vector2(0.222, 0.72),
    new THREE.Vector2(0.212, 1.7), new THREE.Vector2(0.207, 2.8),
    new THREE.Vector2(0.205, 4.05), new THREE.Vector2(0.214, 4.78),
    new THREE.Vector2(0.245, 4.96), new THREE.Vector2(0.26, 5.03)
  ];
  const geometry = new THREE.LatheGeometry(profile, 20);
  geometry.computeVertexNormals();
  const column = new THREE.Mesh(geometry, material);
  column.position.set(x, 0.88, z);
  column.castShadow = true;
  column.receiveShadow = true;
  column.userData.part = "columns";
  parent.add(column);
  return column;
}


function buildFrontPanels(group, m) {
  const panel = (x,y,z,w,h,d,material=m.wood) => meshBox(group,[w,h,d],[x,y,z],material,"door");
  for (const side of [-1,1]) {
    const center=side*4.875;
    panel(center,1.21,6.43,3.52,1.06,.27,m.wall);
    panel(center,1.76,6.44,3.54,.15,.31,m.woodDark);
    panel(center,2.03,6.42,3.52,.5,.13);
    panel(center,2.29,6.44,3.52,.09,.21,m.woodEdge);
    for (let i=-12;i<=12;i++) {
      const u=i/12, x=center+u*1.63;
      const top=Math.abs(i)>9?2.29:4.5+.65*Math.pow(1-Math.abs(u),1.35)-.14*Math.sin(u*7)**2;
      panel(x,(top+5.78)/2,6.42,.132,5.78-top,.13,i%5===0?m.woodDark:m.wood);
      if (top>3) panel(x,(top+2.29)/2,6.4,.046,top-2.28,.075,m.woodDark);
    }
    for (const y of [2.56,4.18]) panel(center,y,6.375,2.7,.055,.078);
    for (let leaf=0;leaf<2;leaf++) {
      const x=side*(1.41+leaf*.98);
      panel(x,1.49,6.46,.91,1.52,.085,m.woodDark);
      panel(x,1.5,6.51,.67,1.04,.036);
      for (const dx of [-.45,.45]) panel(x+dx,2.69,6.46,.085,3.94,.16);
      for (const y of [.81,1.03,2.05,2.28,4.42,4.63]) panel(x,y,6.475,.93,.094,.172,m.woodLight);
      for (let k=-3;k<=3;k++) panel(x+k*.105,3.35,6.46,.026,2.12,.058);
      for (let k=0;k<=16;k++) panel(x,2.42+k*.116,6.462,.83,.025,.05);
      for (const dx of [-.32,.32]) panel(x+dx,1.52,6.535,.032,.98,.028,m.woodEdge);
    }
    panel(side*.925,2.68,6.49,.14,4.08,.22,m.woodDark);
  }
  panel(0,5.21,6.42,5.9,1.07,.18,m.woodDark);
  panel(0,4.72,6.46,6.02,.17,.32);
  panel(0,5.58,6.46,6.11,.22,.32);
  for(let i=-5;i<=5;i++) panel(i*.5,5.14,6.56,.053,.66,.065);
  panel(0,.76,6.46,5.98,.155,.31,m.woodLight);
}


function finishEaves(skin,roof,mats,compact) {
  // Stacked courses and a restrained inward curl from the photographed
  // silhouette. All dimensions and sections are GEOMETRIC_STUDY_NOT_SURVEY.
  const {ridgeY:y,ridgeHalf:r}=roof;
  for(const [dy,w,h,d,material] of [
    [.11,.53,.14,.23,mats.roofSide],[.32,.37,.36,.13,mats.roof],
    [.52,.46,.09,.19,mats.roofSun],[.58,.37,.056,.13,mats.roofSide]
  ]) meshBox(skin,[w,h,2*(r+d)],[0,y+dy,0],material,"roof");
  const outline=new THREE.Shape();
  outline.moveTo(-.18,.12);
  outline.quadraticCurveTo(-.5,.75,-.07,1.015);
  outline.quadraticCurveTo(.16,1.12,.46,1.16);
  outline.lineTo(.43,1.015);
  outline.bezierCurveTo(.07,.935,.035,.65,.45,.57);
  outline.lineTo(.59,.5);
  outline.lineTo(.29,.43);
  outline.lineTo(.34,.21);
  outline.closePath();
  for(const side of [-1,1]){
    const terminal=new THREE.Mesh(new THREE.ExtrudeGeometry(outline,{
      depth:.29,curveSegments:8,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:2
    }),mats.roofSun);
    terminal.geometry.translate(0,0,-.145);
    terminal.rotation.y=side*Math.PI/2;
    terminal.position.set(0,y,side*r);
    terminal.userData={part:"roof",evidence:"OBSERVED_SILHOUETTE_INFERRED_PROFILE"};
    terminal.castShadow=terminal.receiveShadow=true;
    skin.add(terminal);
    const edgeFns=[
      t=>roof.mainEave(side,roof.halfD*t),
      t=>roof.endEave(side,t)
    ];
    edgeFns.forEach((edge,axis)=>{
      const count=compact?32:54;
      for(let i=0;i<count;i++) {
        const t=-1+2*(i+.5)/count;
        const [x,h,z]=edge(t);
        beamBetween(skin,[x*(axis ? .88:.74),h-.52,z*(axis ? .74:.88)],
          [x*.998,h-.285,z*.998],.119,mats.wood,"roof",.126);
      }
      for(const [drop,inset,radius] of [[.1,.995,.127],[.285,.973,.086],[.58,.921,.112]]) {
        const line=Array.from({length:37},(_,i)=>{
          const [x,h,z]=edge(i/18-1);
          return [x*inset,h-drop,z*inset];
        });
        addTube(skin,line,radius,mats.woodDark,"roof");
      }
    });
  }
}

function buildRoof(parent, options) {
  const { width, depth, baseY, ridgeY, ridgeHalf, mats, style } = options;
  const roof = createHipGableStudy({ width, depth, baseY, ridgeY, ridgeHalf });
  const root = new THREE.Group();
  root.userData.part = "roof";
  root.userData.topology = "SINGLE_EAVE_HIP_GABLE_NINE_RIDGE_STUDY";
  root.userData.evidence = "PUBLIC_STYLE + INFERRED_3D_SURFACES_NOT_SURVEY";
  parent.add(root);

  const skin = new THREE.Group();
  skin.userData.part = "roof";
  skin.userData.isRoofSkin = true;
  skin.name = "one-main-four-vertical-four-hip-ridge-roof";
  root.add(skin);
  const compact = options.compact || window.innerWidth <= 720 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
  const mainBays = compact ? 24 : 42, mainCourses = compact ? 18 : 30;
  const hipBays = compact ? 30 : 54, hipCourses = compact ? 6 : 10;
  const wingBays = compact ? 5 : 8, wingCourses = compact ? 7 : 12;
  const roofFace = mats.roof.clone();
  const hipFace = mats.roofSide.clone();
  roofFace.side = hipFace.side = THREE.DoubleSide;
  // Two broad transverse main slopes, from longitudinal ridge to side eaves.
  for (const signX of [-1,1]) {
    const fn=(u,v)=>roof.main(signX,u,v);
    const mesh=surfacePatch(skin,fn,roofFace,"roof",32,21);
    mesh.name = `main tiled slope ${signX}`;
    mesh.userData.evidence = "HIP_GABLE_TOPOLOGY_INFERRED";
    addRoofTileStudy(skin,fn,mats,{bays:mainBays,courses:mainCourses,label:`main-slope-${signX}`});
  }
  // End hip slopes start below a separate dark triangular gable wall.
  for (const signZ of [-1,1]) {
    const fn=(u,v)=>roof.end(signZ,u,v);
    const mesh=surfacePatch(skin,fn,hipFace,"roof",24,14);
    mesh.name=`lower hip-end surface ${signZ}`;
    mesh.userData.evidence="HIP_GABLE_TOPOLOGY_INFERRED";
    addRoofTileStudy(skin,fn,mats,{bays:hipBays,courses:hipCourses,label:`end-hip-${signZ}`});

    const gableOutline = new THREE.Shape();
    gableOutline.moveTo(-roof.shoulderX,roof.shoulderY);
    for(let i=0;i<=28;i++) {
      const x=-roof.shoulderX+2*roof.shoulderX*i/28;
      gableOutline.lineTo(x,roof.gableTop(x));
    }
    gableOutline.lineTo(roof.shoulderX,roof.shoulderY);
    gableOutline.closePath();
    const wall = new THREE.Mesh(new THREE.ShapeGeometry(gableOutline),mats.woodDark.clone());
    wall.material.side=THREE.DoubleSide;
    wall.name=`gable timber triangle / study ${signZ}`;
    wall.position.z=signZ*(roof.ridgeHalf+0.018);
    wall.userData.part="roof";
    wall.userData.evidence="PHOTO_OBSERVED_GABLE_INFERRED_PANEL_SPACING";
    wall.receiveShadow=true;
    skin.add(wall);

    // Fine dark vertical boarding creates scale, not a claim about real joinery.
    const boardLines=[];
    for(let i=-6;i<=6;i++) {
      const x=i*roof.shoulderX/7;
      const top=roof.gableTop(x)-0.08;
      if(top>roof.shoulderY+0.10) {
        boardLines.push(x,roof.shoulderY+0.055,signZ*(roof.ridgeHalf+0.045),
          x,top,signZ*(roof.ridgeHalf+0.045));
      }
    }
    addLineSegments(skin,boardLines,new THREE.LineBasicMaterial({
      color:0x8f816d,transparent:true,opacity:0.42
    }),"roof");
    const boji=[];
    for(let i=0;i<=18;i++) {
      const t=-1+2*i/18;
      boji.push([roof.shoulderX*t,roof.shoulderY+0.045,signZ*roof.ridgeHalf]);
    }
    addTube(skin,boji,0.042,mats.woodDark,"roof");
  }
  // Four interlocking triangular corner surfaces. Their edges share exact
  // formulae with BOTH main slopes and hip-end trapezoids.
  for(const signX of [-1,1]) for(const signZ of [-1,1]) {
    const fn=(u,v)=>roof.wing(signX,signZ,2*v-1,(u+1)/2);
    const mesh=surfacePatch(skin,fn,roofFace,"roof",12,12);
    mesh.name=`upturned corner wing ${signX}/${signZ}`;
    mesh.userData.evidence="PHOTO_OBSERVED_EAVE_LIFT_INFERRED_SPLINE";
    addRoofTileStudy(skin,fn,mats,{bays:wingBays,courses:wingCourses,label:`wing-${signX}-${signZ}`});
  }
  // 1 main ridge, four descending gable ridges, four diagonal hip ridges.
  finishEaves(skin,roof,mats,compact);
  for(const signX of [-1,1]) for(const signZ of [-1,1]) {
    const verticalRidge=[];
    for(let i=0;i<=18;i++) {
      const p=roof.gableRim(signX,signZ,i/18);
      verticalRidge.push([p[0],p[1]+0.13,p[2]+signZ*0.035]);
    }
    const ridgeA=addTube(skin,verticalRidge,0.134,mats.roofSide,"roof");
    ridgeA.name=`descending ridge ${signX}/${signZ}`;
    const hipRidge=[];
    for(let i=0;i<=18;i++) {
      const p=roof.hipLine(signX,signZ,i/18);
      hipRidge.push([p[0],p[1]+0.128,p[2]]);
    }
    const ridgeB=addTube(skin,hipRidge,0.132,mats.roofSide,"roof");
    ridgeB.name=`diagonal hip ridge ${signX}/${signZ}`;
  }
  // Actually modeled eave end discs + shaped drip tiles along all 4 borders.
  // Geometry is instanced into just two draw calls and scales with mobile tier.
  const eaveDetail=addEaveTerminations(skin,roof,mats,{compact});
  root.userData.roofTopology = {
    mainRidges:1,descendingRidges:4,hipRidges:4,
    gableTriangles:2,cornerWings:4,
    shoulderFraction:0.58,cornerLiftM:roof.cornerLift,
    eaveTileEnds:eaveDetail.tileEnds,
    dripTiles:eaveDetail.dripTiles,
    eaveBatchCount:3
  };
  return skin;
}

function surfacePatch(parent, pointAt, material, part, segmentsU = 24, segmentsV = 14) {
  const positions = [];
  const indices = [];
  for (let v = 0; v <= segmentsV; v += 1) {
    for (let u = 0; u <= segmentsU; u += 1) positions.push(...pointAt(-1 + 2 * u / segmentsU, v / segmentsV));
  }
  const row = segmentsU + 1;
  for (let v = 0; v < segmentsV; v += 1) {
    for (let u = 0; u < segmentsU; u += 1) {
      const a = v * row + u;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.part = part;
  parent.add(mesh);
  return mesh;
}


export {POST_X,POST_Z,meshBox,meshCylinder,beamBetween,buildStoneBase,buildTaperedColumn,buildFrontPanels,buildRoof};