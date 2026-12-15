import * as THREE from "three";
import {ginkgoAtStage, GINKGO_EVIDENCE, sanitizeSeason} from "./ginkgo-phases.mjs";
/**
 * 0067 Ginkgo / research representation.
 * Approximate present height/crown referenced to Putuo 2025;
 * position, unseen wood branching and earlier stages are NOT measured.
 * All leaves are true 3D instanced fan meshes (not photo cards).
 */
export function createGinkgoStudy(scene,{compact=false}={}){
 const root=new THREE.Group();
 root.name="0067-ginkgo-chronoscape-schematic";
 root.userData={part:"environment",evidence:"PRESENT_TREE_DIMENSIONS_DOCUMENTED__PAST_SHAPE_INFERRED",source:GINKGO_EVIDENCE.source};
 // Forecourt illustration only. Never use this location as measured mapping.
 // The foreground tree must be visible in the default exterior study view.
 // This x/z is an intentionally staged relative position, NOT a measured survey coordinate.
 // East-side courtyard study position. NOT a survey-grade tree coordinate.
 root.position.set(9.35,0,-9.35);
 scene.add(root);
 const bark=new THREE.MeshStandardMaterial({color:0x665844,roughness:0.98});
 const underBark=new THREE.MeshStandardMaterial({color:0x786951,roughness:0.98});
 const trunkShape=new THREE.CylinderGeometry(.26,.58,8.3,18,13);
 const p=trunkShape.attributes.position;
 for (let i=0;i<p.count;i++){
   const h=p.getY(i)+4.15, x=p.getX(i),z=p.getZ(i);
   const fluting=(.13+.38*Math.exp(-h*3))*(1+Math.sin(Math.atan2(x,z)*8+h*.39));
   p.setXYZ(i,x*(1+fluting)+.145*Math.sin(h*1.57),h-4.15,z*(1+fluting)+.12*Math.sin(h*1.29));
 }
 trunkShape.computeVertexNormals();
 const trunk=new THREE.Mesh(trunkShape,bark);
 trunk.position.y=4.15;trunk.castShadow=true;root.add(trunk);
 const trunkCore=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.34,5.2,9),underBark);
 trunkCore.position.set(0.12,8.1,0);trunkCore.rotation.z=-0.045;trunkCore.castShadow=true;root.add(trunkCore);
 // Branches are cylindrical instanced segments. Local positions are stable.
 let seed=96167;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 // Branch shoulders and clusters share the same anchors. A few low side
 // sprays and a taller core give the crown an irregular tapered silhouette.
 const branches=[], sprays=[];
 for(let arm=0;arm<24;arm++){
   const theta=arm*2.39996+random()*.4;
   const f=arm/24, reach=.68+(1-f**1.4)*(2.45+random()*1.18);
   const a=new THREE.Vector3(0,3.08+f*6.56,0);
   const b=new THREE.Vector3(Math.cos(theta)*reach,a.y+1.51+random()*1.52,Math.sin(theta)*reach);
   const elbow=a.clone().lerp(b,.48);
   elbow.y+=.29;
   elbow.z+=Math.sin(arm)*.43;
   branches.push({a,b:elbow,r:.15-f*.067},{a:elbow,b,r:.086-f*.04});
   for(let t=0;t<6;t++){
     const angle=theta+(random()-.5)*2.85, branch=elbow.clone().lerp(b,t*.19);
     const tip=branch.clone().add(new THREE.Vector3(Math.cos(angle)*1.02,.55+random()*.92,Math.sin(angle)*1.02));
     tip.y=Math.min(tip.y,12.29-random()*.84);
     branches.push({a:branch,b:tip,r:.037});
     sprays.push(tip);
   }
 }
 const stickGeom=new THREE.CylinderGeometry(.58,1,1,6);
 const stickMesh=new THREE.InstancedMesh(stickGeom,bark,branches.length);
 stickMesh.name="银杏枝桠 / procedural branches";
 const yAxis=new THREE.Vector3(0,1,0),obj=new THREE.Object3D();
 branches.forEach(({a,b,r},i)=>{
   const direction=b.clone().sub(a);
   obj.position.copy(a).add(b).multiplyScalar(0.5);
   obj.quaternion.setFromUnitVectors(yAxis,direction.clone().normalize());
   obj.scale.set(r,direction.length(),r);obj.updateMatrix();
   stickMesh.setMatrixAt(i,obj.matrix);
 });
 stickMesh.instanceMatrix.needsUpdate=true;
 stickMesh.castShadow=true;root.add(stickMesh);
 const leafShape=new THREE.Shape();
 // Two lobes, a central notch and a narrow petiole make a recognizable fan.
 leafShape.moveTo(0,-0.09);leafShape.lineTo(-0.016,-0.005);
 for(let j=0;j<=6;j++){
   const a=Math.PI*0.13+(Math.PI*0.88)*j/6;
   const scallop=0.16*(0.95+0.05*Math.cos(j*2.4));
   leafShape.lineTo(Math.cos(a)*scallop,Math.sin(a)*scallop);
 }
 leafShape.lineTo(0.013,0.010);leafShape.closePath();
 const leafGeom=new THREE.ShapeGeometry(leafShape,7);
 const leafMaterial=new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide,roughness:0.96,metalness:0});
 // Denser but still single-draw-call canopy; modest golden fans, no billboards.
 const count=compact?4200:11200;
 const leaves=new THREE.InstancedMesh(leafGeom,leafMaterial,count);
 leaves.name="银杏扇叶 / instanced fan silhouettes";
 leaves.userData.evidence="PHOTO_OBSERVED_LEAF_SHAPE__DISTRIBUTION_INFERRED";
 const colorsSpring=[0x697c52,0x7a885b,0x879266,0x9b9d68],colorsAutumn=[0x8b581a,0xc47d18,0xe7a120,0xffca45];
 const indices=[];
 for(let i=0;i<count;i++){
   const center=sprays[i%sprays.length];
   const a=2*Math.PI*random(),r=Math.sqrt(random())*1.03;
   const lift=(random()-.48)*1.28*(1.13-r*.56);
   obj.position.copy(center).add(new THREE.Vector3(Math.cos(a)*r,lift,Math.sin(a)*r));
   obj.rotation.set((random()-.5)*2.5,(random()-.5)*5.8,(random()-.5)*2.9);
   obj.scale.setScalar((compact?1.07:.67)+.65*random());
   obj.updateMatrix();leaves.setMatrixAt(i,obj.matrix);
   indices.push(Math.max(0,Math.min(3,Math.floor(1.28+random()*1.65+lift*2+(center.y-10)*.17))));
 }
 leaves.instanceMatrix.needsUpdate=true;
 leaves.frustumCulled=false;
 root.add(leaves);
 const fallenCount=compact?95:240;
 const groundLeaves=new THREE.InstancedMesh(leafGeom,leafMaterial,fallenCount);
 groundLeaves.name="银杏落叶 / near ground";
 for(let i=0;i<fallenCount;i++){
   const azimuth=random()*Math.PI*2,spread=Math.sqrt(random())*5.2;
   if (i%2) obj.position.set(Math.cos(azimuth)*spread,.006,Math.sin(azimuth)*spread);
   else obj.position.set(-16+random()*19,.005,17.1+random()**2*3.7);
   obj.rotation.set(-Math.PI/2,0,random()*Math.PI*2);obj.scale.setScalar(0.39+random()*0.43);
   obj.updateMatrix();groundLeaves.setMatrixAt(i,obj.matrix);
   groundLeaves.setColorAt(i,new THREE.Color(colorsAutumn[i%colorsAutumn.length]));
 }
 groundLeaves.instanceMatrix.needsUpdate=true;
 if(groundLeaves.instanceColor)groundLeaves.instanceColor.needsUpdate=true;
 scene.add(groundLeaves);
 groundLeaves.position.copy(root.position);
 let stage=0,season="autumn",enabled=true;
 function setSeason(value){
   season=sanitizeSeason(value);
   const colors=season==="spring"?colorsSpring:colorsAutumn;
   for(let i=0;i<count;i++)leaves.setColorAt(i,new THREE.Color(colors[indices[i]]));
   leaves.instanceColor.needsUpdate=true;
   groundLeaves.visible=season==="autumn" && root.visible && stage>=2.95;
   return season;
 }
 function setStage(value){
   stage=Number(value)||0;
   const phase=ginkgoAtStage(stage);
   const scale=phase.growthScale;
   root.scale.setScalar(Math.max(scale,0.001));
   root.visible=enabled&&phase.visible;
   groundLeaves.visible=root.visible&&season==="autumn"&&stage>=2.95;
   root.userData.stageNote=phase.historicalStatus;
   return phase;
 }
 function setEnabled(value){
   enabled=Boolean(value);setStage(stage);return enabled;
 }
 function tick(seconds,reducedMotion){
   if(!root.visible)return;
   leaves.rotation.y=reducedMotion?0:0.004*Math.sin(seconds*0.65);
   leaves.rotation.z=reducedMotion?0:0.003*Math.sin(seconds*0.52+0.5);
 }
 function getState(){
   const phase=ginkgoAtStage(stage);
   return {treeId:GINKGO_EVIDENCE.officialTreeId,visible:root.visible,
    approximateHeightM:GINKGO_EVIDENCE.heightM*phase.growthScale,
    growthScale:phase.growthScale,season,enabled,
    leafInstances:count,fallenVisible:groundLeaves.visible,locationConfidence:"UNSURVEYED_STAGE_PLACEMENT"};
 }
 setSeason("autumn");setStage(0);
 return {root,setSeason,setStage,setEnabled,tick,getState};
}
