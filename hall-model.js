import { ageSurfaces, addPaving, drawInkWash, batchJoinery, plaqueMaterial } from "./reconstruction/surfaces.js";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { populateDougongStudy, addRoofTileStudy } from "./model-fidelity.js";
import { makeRoofStudy, parseRoofPitch } from "./reconstruction/roof-parameters.mjs";
import { createHipGableStudy } from "./reconstruction/hip-gable-topology.mjs";
import { addEaveTerminations } from "./reconstruction/eave-details.js";
import { createGinkgoStudy } from "./reconstruction/ginkgo-study.js";
import { createVisitCourtyard } from "./reconstruction/visit-courtyard.js";
import { createVisitorFigures } from "./reconstruction/visitor-figures.js";
import { sanitizeExplosion, sanitizeFocus, explosionWeights } from "./reconstruction/ginkgo-phases.mjs";

const CAMERA_HOME = new THREE.Vector3(11.4, 10.33, 29);
const TARGET_HOME = new THREE.Vector3(0, 4.87, 0);
const POST_X = [-6.7, -3.05, 3.05, 6.7];
const POST_Z = [-6.5, -3.9, 1.2, 6.5];

export function createHallScene({ canvas, frame, pins, onPart, onReady, onVisitZone }) {
  const scene = new THREE.Scene();
  // Transparent sky lets the outer paper field meet the shaded stone court.
  scene.fog = new THREE.Fog("#fafbfa", 52, 104);

  const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 120);
  camera.position.copy(CAMERA_HOME);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.autoUpdate = false;
  let dirty = true;
  function invalidate(shadows = false) {
    dirty = true;
    if (shadows === true) renderer.shadowMap.needsUpdate = true;
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(TARGET_HOME);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = true;
  controls.enableZoom = true;
  controls.minDistance = 0.75;
  controls.maxDistance = 88;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.rotateSpeed = 0.68;
  controls.zoomSpeed = 0.82;
  controls.panSpeed = 0.74;
  controls.update();
  const cancelCameraTween = () => { cameraTween = null; cameraTouched = true; };
  controls.addEventListener("start", cancelCameraTween);
  controls.addEventListener("change", invalidate);

  scene.add(new THREE.HemisphereLight(0xf8f9ff, 0xb4ada4, 1.38));
  const keyLight = new THREE.DirectionalLight(0xfff3dc, 2.37);
  keyLight.position.set(-15, 20, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -22;
  keyLight.shadow.camera.right = 22;
  keyLight.shadow.camera.top = 22;
  keyLight.shadow.camera.bottom = -22;
  keyLight.shadow.bias = -0.00028;
  keyLight.shadow.normalBias = 0.035;
  keyLight.shadow.radius = 5;
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xdbebff, .84);
  fillLight.position.set(12, 10, -15);
  scene.add(fillLight);
  const warmInterior = new THREE.PointLight(0xffb25e, 38, 9.2, 1.7);
  warmInterior.position.set(0, 3.22, -1.3);
  scene.add(warmInterior);
  const bounce = new THREE.DirectionalLight(0xffe1bf, .37);
  bounce.position.set(-3, 1, 10);
  scene.add(bounce);

  const mats = {
    stone: new THREE.MeshStandardMaterial({ color: 0xb7b3aa, roughness: 0.94 }),
    stoneLight: new THREE.MeshStandardMaterial({ color: 0xc4bfb3, roughness: 0.94 }),
    stoneDark: new THREE.MeshStandardMaterial({ color: 0x6b655c, roughness: 0.96 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x674a39, roughness: 0.9 }),
    woodLight: new THREE.MeshStandardMaterial({ color: 0x7f583f, roughness: 0.88 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x493326, roughness: 0.94 }),
    woodEdge: new THREE.MeshStandardMaterial({ color: 0x916244, roughness: 0.88 }),
    wall: new THREE.MeshStandardMaterial({ color: 0xf9f5eb, roughness: 0.97 }),
    wallShadow: new THREE.MeshStandardMaterial({ color: 0x918474, roughness: 0.96 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x505256, roughness: 0.96, side: THREE.DoubleSide }),
    roofSide: new THREE.MeshStandardMaterial({ color: 0x6c7175, roughness: 0.97, side: THREE.DoubleSide }),
    roofSun: new THREE.MeshStandardMaterial({ color: 0x888b8b, roughness: 0.95, side: THREE.DoubleSide }),
    roofTile: new THREE.LineBasicMaterial({ color: 0xa7b0b1, transparent: true, opacity: 0.4 }),
    roofRib: new THREE.LineBasicMaterial({ color: 0x465256, transparent: true, opacity: 0.57 }),
    brass: new THREE.MeshStandardMaterial({ color: 0x94785e, roughness: 0.9, metalness: 0.04 }),
    ground: new THREE.MeshStandardMaterial({ color: 0xfafbfa, roughness: 1 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x35342e, roughness: 0.52, metalness: 0.02 })
  };

  drawInkWash(frame.querySelector(".site-ink-wash"));
  ageSurfaces(mats);
  addPaving(scene);
  const ginkgo = createGinkgoStudy(scene, {
    compact: window.innerWidth <= 720 || (navigator.deviceMemory && navigator.deviceMemory <= 4)
  });
  const visitCourtyard = createVisitCourtyard(scene);
  const remoteVisitors = createVisitorFigures(scene);
  // Environment is scene decoration with its own measured-vs-inferred labeling.
  // GLB export intentionally exports the main hall only.

  const hall = new THREE.Group();
  hall.name = "ZhenruMainHallStudy";
  hall.userData.part = "frame";
  scene.add(hall);
  const baseGroup = new THREE.Group();
  baseGroup.name = "stone-platform-and-plinth";
  baseGroup.userData.part = "base";
  hall.add(baseGroup);
  const frameGroup = new THREE.Group();
  frameGroup.name = "timber-frame";
  frameGroup.userData.part = "frame";
  hall.add(frameGroup);
  const columnGroup = new THREE.Group();
  columnGroup.name = "sixteen-column-grid";
  columnGroup.userData.part = "columns";
  hall.add(columnGroup);
  const roofGroup = new THREE.Group();
  roofGroup.name = "single-eave-roof";
  roofGroup.userData.part = "roof";
  hall.add(roofGroup);
  const extraRoofGroup = new THREE.Group();
  extraRoofGroup.name = "Qing-period-added-eave-study";
  extraRoofGroup.userData.part = "roof";
  extraRoofGroup.visible = false;
  hall.add(extraRoofGroup);
  const qingExtensionGroup = new THREE.Group();
  qingExtensionGroup.name = "Qing-period-five-bay-outline-study";
  qingExtensionGroup.userData.part = "frame";
  qingExtensionGroup.visible = false;
  hall.add(qingExtensionGroup);

  buildStoneBase(baseGroup, mats);
  const ceilingRafterStudy = buildColumnsAndFrame(frameGroup, columnGroup, mats);
  // Contemporary facade reference: main roof ridge is parallel to the hall frontage.
  // Frame axis study shares its rotation; the actual 16-column grid remains unrotated.
  const pitchParam = new URLSearchParams(window.location.search).get("roofPitch");
  const roofStudy = makeRoofStudy(parseRoofPitch(pitchParam));
  const roofFrameStudy = new THREE.Group();
  roofFrameStudy.name = "roof-framing-axis-study";
  roofFrameStudy.userData.part = "frame";
  roofFrameStudy.rotation.y = Math.PI / 2;
  // Keep the frame eave datum fixed when the ridge height changes.
  roofFrameStudy.scale.y = roofStudy.frameScaleY;
  roofFrameStudy.position.y = roofStudy.frameOffsetY;
  roofFrameStudy.userData.evidence = "INFERRED_GEOMETRY_SCALED_TO_PUBLIC_PITCH";
  frameGroup.add(roofFrameStudy);
  buildGableAndRafters(roofFrameStudy, mats);
  // The illustrative frame's top rafters can intersect the roof skin.
  // Show them only when the user explicitly inspects structure (frame/explode).
  roofFrameStudy.visible = false;
  roofGroup.rotation.y = Math.PI / 2;
  roofGroup.userData.studyPitchDeg = roofStudy.pitchDeg;
  roofGroup.userData.studyRidgeElevation = roofStudy.ridgeY;
  roofGroup.userData.reference = "Putuo District 2025 public description (26 degree roof slope); NOT a measured roof section";
  const mainRoofSkin = buildRoof(roofGroup, {
    width: roofStudy.width, depth: roofStudy.depth,
    baseY: roofStudy.baseY, ridgeY: roofStudy.ridgeY,
    ridgeHalf: roofStudy.ridgeHalf, mats, style: "main"
  });
  const extraRoofSkin = buildLowerEave(extraRoofGroup, mats);
  buildInteriorHint(hall, mats);
  buildQingExtension(qingExtensionGroup, mats);

  const fittings = buildContemporaryDetails(hall, mats);
  batchJoinery(frameGroup, [ceilingRafterStudy,roofFrameStudy]);
  for (const group of [baseGroup,columnGroup,roofFrameStudy,ceilingRafterStudy,mainRoofSkin,
    extraRoofSkin,qingExtensionGroup,fittings,hall.getObjectByName("interior-altar-and-scale-study")])
    batchJoinery(group);

  const pinAnchors = {
    roof: new THREE.Vector3(0, 9.45, 3.3),
    frame: new THREE.Vector3(-4.6, 5.89, 6.42),
    dougong: new THREE.Vector3(6.7, 6.3, 6.5),
    door: new THREE.Vector3(-2.2, 3.25, 6.5),
    columns: new THREE.Vector3(3.05, 3.15, 6.5),
    base: new THREE.Vector3(6.45, 0.64, 7.1)
  };
  const moving = new Set();
  const listenerController = new AbortController();
  const listenerOptions = { signal: listenerController.signal };
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const interactiveGroups = [fittings,baseGroup, frameGroup, columnGroup, roofGroup, extraRoofGroup, qingExtensionGroup];
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeView = "outside";
  const isCourtyardWalk = () => activeView === "walk" || activeView === "threshold";
  const isWalkView = () => isCourtyardWalk() || activeView === "interior-walk";
  let walkYaw = 0;
  let walkPitch = 0;
  let lookDrag = null;
  let lastVisitZone = "";
  const visitColor = new THREE.Color("#e9ecea");
  const archiveColor = new THREE.Color("#f9f8f4");
  let exploded = false;
  let explosionTarget = 0;
  let explosionAmount = 0;
  let explosionFocus = "all";
  let zoomReferenceDistance = 0;
  let zoomPercent = 100;
  let frameMode = false;
  let cutaway = false;
  let currentStage = 0;
  let qingOpacity = 0;
  const fadeMaterialCache = new Map();
  let cameraTween = null;
  let cameraTouched = false;
  let disposed = false;
  let readyCalled = false;
  let raf = 0;
  let lastTime = performance.now();

  function responsiveHomeFov() {
    return THREE.MathUtils.lerp(49, 26, THREE.MathUtils.smoothstep(camera.aspect, .65, 1.7));
  }

  function responsiveHomePosition() {
    const offset = CAMERA_HOME.clone().sub(TARGET_HOME);
    const narrow = window.innerWidth <= 700 || (window.innerWidth <= 820 && window.innerHeight >= 740);
    const half = Math.max(9.7, (narrow ? 14.2 : 18.25) / camera.aspect) * (1 + qingOpacity*.19);
    return TARGET_HOME.clone().add(offset.setLength(half / Math.tan(THREE.MathUtils.degToRad(responsiveHomeFov()/2))));
  }

  function responsiveTopPosition() {
    const distance = 9 + Math.max(11.4,(11.5 + qingOpacity*2.7) / camera.aspect) /
      Math.tan(THREE.MathUtils.degToRad(26));
    return new THREE.Vector3(0, distance, 0.64);
  }

  function setGroupOpacity(root, opacity) {
    root.traverse((node) => {
      if (!node.isMesh && !node.isLine) return;
      let materials = fadeMaterialCache.get(node);
      if (!materials) {
        const originals = Array.isArray(node.material) ? node.material : [node.material];
        const copies = originals.map((material) => material.clone());
        materials = {
          original: node.material,
          copies: Array.isArray(node.material) ? copies : copies[0],
          opacity: originals.map((material) => material.opacity),
          depthWrite: originals.map((material) => material.depthWrite)
        };
        fadeMaterialCache.set(node, materials);
      }
      if (opacity >= 0.995) {
        node.material = materials.original;
        return;
      }
      node.material = materials.copies;
      const copies = Array.isArray(materials.copies) ? materials.copies : [materials.copies];
      copies.forEach((material, index) => {
        material.transparent = true;
        material.opacity = materials.opacity[index] * opacity;
        material.depthWrite = opacity > 0.92 ? materials.depthWrite[index] : false;
      });
    });
  }

  function setStage(stage) {
    currentStage = THREE.MathUtils.clamp(Number(stage) || 0, 0, 3);
    if (currentStage <= 1) qingOpacity = currentStage;
    else if (currentStage <= 2) qingOpacity = 2 - currentStage;
    else qingOpacity = 0;
    qingOpacity = THREE.MathUtils.clamp(qingOpacity, 0, 1);
    if (activeView === "outside" && !cameraTouched) {
      const destination=responsiveHomePosition();
      if (cameraTween) cameraTween.toPosition.copy(destination);
      else camera.position.copy(destination);
      zoomReferenceDistance=destination.distanceTo(TARGET_HOME);
    }
    if (activeView==="top" && !cameraTouched) {
      if(cameraTween) cameraTween.toPosition.copy(responsiveTopPosition());
      else camera.position.copy(responsiveTopPosition());
    }
    extraRoofGroup.visible = qingOpacity > 0.005;
    extraRoofGroup.position.y = 1.08 * (1 - qingOpacity) + explosionAmount * 0.78;
    fittings.visible = currentStage >= 2.5;
    warmInterior.intensity = fittings.visible ? 38 : 7;
    invalidate(true);
    qingExtensionGroup.visible = qingOpacity > 0.005;
    setGroupOpacity(extraRoofGroup, qingOpacity);
    setGroupOpacity(qingExtensionGroup, qingOpacity);
    extraRoofSkin.visible = !frameMode && qingOpacity > 0.005;
    ginkgo.setStage(currentStage);
  }

  function moveCamera(position, target, nextView) {
    cameraTween = {
      startTime: performance.now(),
      duration: reducedMotionQuery.matches ? 1 : 850,
      fromPosition: camera.position.clone(),
      toPosition: position.clone(),
      fromTarget: controls.target.clone(),
      toTarget: target.clone()
    };
    const interior = v => v === "inside" || v === "interior-walk";
    if (interior(nextView) !== interior(activeView) && !reducedMotionQuery.matches) {
      const threshold = new THREE.Vector3(0, 2.32, 8.95);
      // Enter along the centre bay after arriving in front of the doors.
      cameraTween.via = threshold;
      cameraTween.doorTime = interior(nextView) ? .73 : .27;
      cameraTween.duration = 1280;
    }
    activeView = nextView;
    controls.enabled = !isWalkView();
    visitCourtyard.setVisible(isCourtyardWalk());
    scene.background = isWalkView() ? visitColor : null;
    scene.fog.color.copy(scene.background || archiveColor);
    invalidate(true);
    scene.fog.near = isWalkView() ? 28 : 52;
    scene.fog.far = isWalkView() ? 71 : 104;
    if (isWalkView()) {
      const toward = target.clone().sub(position).normalize();
      walkYaw = Math.atan2(toward.x, -toward.z);
      walkPitch = Math.asin(THREE.MathUtils.clamp(toward.y, -1, 1));
    } else {
      lastVisitZone = "";
    }
    zoomReferenceDistance = position.distanceTo(target);
    zoomPercent = 100;
    const zoomInput = document.querySelector("#zoomSlider");
    if (zoomInput) zoomInput.value = "100";
    const zoomOutput = document.querySelector("#zoomValue");
    if (zoomOutput) zoomOutput.textContent = "100%";
    ceilingRafterStudy.visible = frameMode || exploded || activeView === "inside";
    cameraTween.fromFov = camera.fov;
    cameraTween.toFov = viewFov(nextView);
    controls.maxPolarAngle = nextView === "inside" ? Math.PI * 0.88 : Math.PI * .495;
    controls.minPolarAngle = .02;
    controls.minDistance = .75;
    controls.maxDistance = nextView === "inside" ? 8 : nextView === "eave" ? 17 : 88;
    frame.dataset.view = nextView;
    document.getElementById("walkPad").classList.toggle("is-visible", nextView === "inside" || isWalkView());
    document.getElementById("exploreHint").textContent = isWalkView()
      ? "拖动转头 · WASD 走动 · 移动端使用方向按键"
      : nextView === "inside" ? "WASD 移动 · 陈设为尺度示意，造像尚未复原"
      : nextView === "eave" ? "檐下近观 · 拖动查看瓦当与补间斗栱" : "拖动环绕 · 滚轮缩放 · 右键平移";
  }

  function viewFov(view) {
    if (view === "outside") return responsiveHomeFov();
    if (view === "top") return 52;
    if (view === "courtyard") return 46;
    if (view === "inside" || isWalkView()) return 67;
    return 37;
  }

  function setView(view) {
    cameraTouched = false;
    if (view !== "inside") moving.clear();
    if (view === "inside") {
      moveCamera(new THREE.Vector3(0, 2.29, 5.45), new THREE.Vector3(0, 3.41, -1.4), "inside");
    } else if (view === "interior-walk") {
      // Inside is first-person too. The altar is a geometric placeholder;
      // no unverified Buddha iconography is modeled.
      moveCamera(new THREE.Vector3(0, 2.29, 4.5), new THREE.Vector3(0, 3.12, -2.6), "interior-walk");
    } else if (view === "walk") {
      // Human-height first-person visit from an illustrative open courtyard.
      moveCamera(new THREE.Vector3(0, 1.72, 24), new THREE.Vector3(0, 3.25, 6), "walk");
    } else if (view === "threshold") {
      // Human-height vantage under the eave, NOT an invented historical doorway.
      moveCamera(new THREE.Vector3(1.5, 1.72, 10.2), new THREE.Vector3(1.25, 6.38, 6.56), "threshold");
    } else if (view === "courtyard") {
      // Separate contemplative sightline for mobile users whose default tight
      // framing crops the ginkgo. The planted x/z remains a declared study.
      moveCamera(new THREE.Vector3(26.2, 9.7, 10.5),
        new THREE.Vector3(10.0, 6.03, -8), "courtyard");
    } else if (view === "eave") {
      // Close-up based on the main front eave + real model bracket stations.
      // No generic dolly zoom overlaid onto a photo plane.
      moveCamera(new THREE.Vector3(4.9, 4.4, 11.45),
        new THREE.Vector3(1.15, 6.04, 6.63), "eave");
    } else if (view === "top") {
      moveCamera(responsiveTopPosition(), new THREE.Vector3(0, 0.7, 0), "top");
    } else {
      moveCamera(responsiveHomePosition(), TARGET_HOME, "outside");
    }
    document.querySelectorAll(".view-button[data-view]").forEach((button) => {
      button.classList.toggle("is-selected", button.dataset.view === view);
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
    });
  }

  function setExplosion(value) {
    invalidate(true);
    explosionTarget = sanitizeExplosion(value);
    exploded = explosionTarget > 0.003;
    roofFrameStudy.visible = exploded || frameMode;
    ceilingRafterStudy.visible = exploded || frameMode || activeView === "inside";
    return explosionTarget;
  }

  function toggleExploded(force) {
    const next = typeof force === "boolean" ? (force ? 1 : 0) : (explosionTarget > 0.003 ? 0 : 1);
    setExplosion(next);
    return exploded;
  }

  function setExplosionFocus(value) {
    invalidate(true);
    explosionFocus = sanitizeFocus(value);
    return explosionFocus;
  }

  function setZoomPercent(value) {
    const numeric = Number(value);
    zoomPercent = Number.isFinite(numeric) ? THREE.MathUtils.clamp(numeric,60,180) : 100;
    if (!zoomReferenceDistance) zoomReferenceDistance = camera.position.distanceTo(controls.target);
    const radius = THREE.MathUtils.clamp(zoomReferenceDistance / (zoomPercent / 100),
      controls.minDistance + 0.08, controls.maxDistance - 0.08);
    cameraTween = null;
    cameraTouched = true;
    invalidate();
    const direction = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(direction, radius);
    controls.update();
    return zoomPercent;
  }

  function setSeason(value) { invalidate(); return ginkgo.setSeason(value); }
  function setTreeVisible(value) { invalidate(true); return ginkgo.setEnabled(value); }

  function toggleFrame(force) {
    invalidate(true);
    frameMode = typeof force === "boolean" ? force : !frameMode;
    roofFrameStudy.visible = frameMode || exploded;
    ceilingRafterStudy.visible = frameMode || exploded || activeView === "inside";
    mainRoofSkin.visible = !frameMode;
    extraRoofSkin.visible = !frameMode;
    return frameMode;
  }

  function toggleCutaway(force) {
    invalidate(true);
    cutaway = typeof force === "boolean" ? force : !cutaway;
    // Render actual WebGL section, not a screen-space screenshot.
    renderer.clippingPlanes = cutaway ? [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0)] : [];
    return cutaway;
  }

  function resetView() {
    moving.clear();
    cameraTouched = false;
    // Reset previous user zoom BEFORE creating the home-view tween.
    setZoomPercent(100);
    setView("outside");
    toggleExploded(false);
    setExplosionFocus("all");
    toggleFrame(false);
    toggleCutaway(false);
    document.getElementById("explodeToggle").setAttribute("aria-pressed", "false");
    document.getElementById("frameToggle").setAttribute("aria-pressed", "false");
    document.getElementById("cutawayToggle").setAttribute("aria-pressed", "false");
  }

  async function exportGLB() {
    const exportRoot = hall.clone(true);
    exportRoot.traverse((node) => {
      // Skip drafting lines and keep the physical wood panels.
      if(node.isLine) node.visible=false;
      if (node.userData.isRoofSkin || ["roof-framing-axis-study","upper-interior-rafter-study"].includes(node.name)) node.visible = true;
      if (["present-hall-fittings","single-eave-roof", "Qing-period-added-eave-study", "timber-frame", "sixteen-column-grid", "Qing-period-five-bay-outline-study"].includes(node.name)) node.position.y = 0;
    });
    const exportScene = new THREE.Scene();
    exportScene.add(exportRoot);
    const data = await new GLTFExporter().parseAsync(exportScene, { binary: true, onlyVisible: true });
    return new Blob([data], { type: "model/gltf-binary" });
  }

  function selectAt(event) {
    if (isWalkView()) return;
    const bounds = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(interactiveGroups, true);
    const hit=hits.find(({object,point})=>{
      for(let p=object;p;p=p.parent) if(!p.visible) return false;
      return !cutaway || point.x<=0;
    });
    if(!hit) return;
    let node = hit.object;
    while (node && !node.userData.part) node = node.parent;
    if (node && node.userData.part) onPart(node.userData.part);
  }

  let downPoint = null;
  canvas.addEventListener("pointerdown", (event) => { downPoint = { x: event.clientX, y: event.clientY }; }, listenerOptions);
  canvas.addEventListener("pointerup", (event) => {
    if (!downPoint) return;
    if (Math.hypot(event.clientX - downPoint.x, event.clientY - downPoint.y) < 5) selectAt(event);
    downPoint = null;
  }, listenerOptions);
  canvas.addEventListener("contextmenu", (event) => event.preventDefault(), listenerOptions);
  canvas.addEventListener("click", () => canvas.focus({ preventScroll: true }), listenerOptions);

  // First-person looking is not OrbitControls: orbiting would move the visitor
  // bodily around a pivot and destroy the architectural scale illusion.
  canvas.addEventListener("pointerdown",event=>{
    if(!isWalkView()||event.button!==0)return;
    lookDrag={id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
  },listenerOptions);
  canvas.addEventListener("pointermove",event=>{
    if(!isWalkView()||!lookDrag||event.pointerId!==lookDrag.id)return;
    const dx=event.clientX-lookDrag.x,dy=event.clientY-lookDrag.y;
    if(Math.abs(dx)+Math.abs(dy)<0.3)return;
    cameraTween=null;
    walkYaw-=dx*0.0035;
    walkPitch=THREE.MathUtils.clamp(walkPitch-dy*0.0031,-.47,1.1);
    lookDrag.x=event.clientX;lookDrag.y=event.clientY;
  },listenerOptions);
  const clearLook=(event)=>{if(lookDrag&&event.pointerId===lookDrag.id)lookDrag=null;};
  canvas.addEventListener("pointerup",clearLook,listenerOptions);
  canvas.addEventListener("pointercancel",clearLook,listenerOptions);

  function rotateCameraBy(horizontal, vertical) {
    if (isWalkView()) {
      cameraTween=null;
      walkYaw-=horizontal;
      walkPitch=THREE.MathUtils.clamp(walkPitch-vertical,-.47,1.1);
      return;
    }
    cameraTween = null;
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    spherical.theta -= horizontal;
    spherical.phi = THREE.MathUtils.clamp(spherical.phi + vertical, 0.12, activeView === "inside" ? Math.PI * 0.86 : Math.PI * 0.49);
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
    camera.lookAt(controls.target);
    controls.update();
  }

  function setMove(direction, isDown) {
    if (isDown) moving.add(direction);
    else moving.delete(direction);
  }
  // Immediate small displacement makes a single key tap meaningful even
  // when software WebGL is rendering slower than the user's key press.
  // Held movement continues in animate(); key repeat does not add extra jumps.
  function initialWalkStep(key) {
    if(!isWalkView()) return;
    if(cameraTween) {
      camera.fov=cameraTween.toFov;
      camera.updateProjectionMatrix();
      camera.position.copy(cameraTween.toPosition);
      controls.target.copy(cameraTween.toTarget);
      cameraTween=null;
    }
    const step=.21;
    const fwdX=Math.sin(walkYaw),fwdZ=-Math.cos(walkYaw);
    const rightX=Math.cos(walkYaw),rightZ=Math.sin(walkYaw);
    const dx=key==="w"?fwdX*step:key==="s"?-fwdX*step:key==="d"?rightX*step:-rightX*step;
    const dz=key==="w"?fwdZ*step:key==="s"?-fwdZ*step:key==="d"?rightZ*step:-rightZ*step;
    if(activeView==="interior-walk") {
      let x=THREE.MathUtils.clamp(camera.position.x+dx,-5.75,5.75);
      let z=THREE.MathUtils.clamp(camera.position.z+dz,-5.75,5.75);
      const blocked=(px,pz)=>POST_X.some(cx=>POST_Z.some(cz=>Math.hypot(px-cx,pz-cz)<.52))
        || (pz < -3.05 && Math.abs(px)<2.28);
      if(blocked(x,z)) {if(!blocked(x,camera.position.z))z=camera.position.z;
        else if(!blocked(camera.position.x,z))x=camera.position.x;
        else {x=camera.position.x;z=camera.position.z;}}
      camera.position.x=x;camera.position.z=z;
    } else {
      camera.position.x=THREE.MathUtils.clamp(camera.position.x+dx,-6.25,6.25);
      camera.position.z=THREE.MathUtils.clamp(camera.position.z+dz,8.3,30.3);
    }
  }
  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if(event.target === canvas && (key.startsWith("arrow") || ["+","-","="].includes(key))) cameraTouched=true;
    const editing = event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
    if (editing) return;
    if (key === "escape") {
      const inspector = document.getElementById("componentInspector");
      if (inspector && !inspector.hidden) {
        event.preventDefault();
        inspector.hidden = true;
        document.querySelectorAll(".scene-pin").forEach((pin) => pin.classList.remove("is-selected"));
        canvas.focus({ preventScroll: true });
      } else if (activeView === "inside") {
        event.preventDefault();
        setView("outside");
      }
      return;
    }
    if (["w", "a", "s", "d"].includes(key) && (activeView === "inside" || isWalkView())) {
      event.preventDefault();
      if(isWalkView() && !event.repeat && !moving.has(key)) initialWalkStep(key);
      moving.add(key);
      return;
    }
    if (event.target === canvas) {
      if (key === "arrowleft") { event.preventDefault(); rotateCameraBy(0.09, 0); }
      if (key === "arrowright") { event.preventDefault(); rotateCameraBy(-0.09, 0); }
      if (key === "arrowup") { event.preventDefault(); rotateCameraBy(0, -0.07); }
      if (key === "arrowdown") { event.preventDefault(); rotateCameraBy(0, 0.07); }
      if (key === "+" || key === "=") { event.preventDefault(); camera.position.sub(controls.target).multiplyScalar(0.9).add(controls.target); controls.update(); }
      if (key === "-" || key === "_") { event.preventDefault(); camera.position.sub(controls.target).multiplyScalar(1.1).add(controls.target); controls.update(); }
      if (key === "home" && !isWalkView()) { event.preventDefault(); document.getElementById("resetView").click(); }
    }
  }
  function onKeyUp(event) { moving.delete(event.key.toLowerCase()); }
  function onBlur() { moving.clear(); }
  window.addEventListener("keydown", onKeyDown, listenerOptions);
  window.addEventListener("keyup", onKeyUp, listenerOptions);
  window.addEventListener("blur", onBlur, listenerOptions);

  document.querySelectorAll(".walk-pad [data-move]").forEach((button) => {
    const directions = { forward: "w", back: "s", left: "a", right: "d" };
    const key = directions[button.dataset.move];
    const press = () => { setMove(key, true); button.setAttribute("aria-pressed", "true"); };
    const release = () => { setMove(key, false); button.setAttribute("aria-pressed", "false"); };
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.focus({ preventScroll: true });
      button.setPointerCapture(event.pointerId);
      press();
    }, listenerOptions);
    button.addEventListener("pointerup", release, listenerOptions);
    button.addEventListener("pointercancel", release, listenerOptions);
    button.addEventListener("lostpointercapture", release, listenerOptions);
    button.addEventListener("keydown", (event) => {
      if (["Enter", " ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        press();
      }
    }, listenerOptions);
    button.addEventListener("keyup", (event) => {
      if (["Enter", " ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        release();
      }
    }, listenerOptions);
    button.addEventListener("blur", release, listenerOptions);
  });

  const onVisibilityChange = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (!disposed && !raf) {
      invalidate();
      lastTime = performance.now();
      raf = requestAnimationFrame(animate);
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange, listenerOptions);

  // Updating canvas.width clears the drawing buffer. Resize it in the same
  // frame as render(), never in the observer callback between frames.
  let pendingResize = true;
  const resizeObserver = new ResizeObserver(() => {
    const ratio = renderer.getPixelRatio();
    if (canvas.width === Math.floor(canvas.clientWidth*ratio) && canvas.height === Math.floor(canvas.clientHeight*ratio)) return;
    pendingResize = true;
    invalidate();
  });
  resizeObserver.observe(canvas);
  canvas.addEventListener("webglcontextrestored", () => {
    pendingResize = true;
    invalidate(true);
  }, listenerOptions);
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    invalidate(true);
    if(cameraTween) cameraTween.toFov = viewFov(activeView);
    else camera.fov = viewFov(activeView);
    camera.updateProjectionMatrix();
    const ratio = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(width*ratio) || canvas.height !== Math.floor(height*ratio))
      renderer.setSize(width, height, false);
    if (activeView === "outside" && !cameraTouched) {
      const homePosition = responsiveHomePosition();
      const homeTarget = TARGET_HOME.clone();
      if (cameraTween) {
        cameraTween.toPosition = homePosition;
        cameraTween.toTarget = homeTarget;
      } else {
        camera.position.copy(homePosition);
        controls.target.copy(homeTarget);
        controls.update();
      }
    } else if (activeView === "top" && !cameraTouched) {
      const topPosition = responsiveTopPosition();
      const topTarget = new THREE.Vector3(0, 0.7, 0);
      if (cameraTween) {
        cameraTween.toPosition = topPosition;
        cameraTween.toTarget = topTarget;
      } else {
        camera.position.copy(topPosition);
        controls.target.copy(topTarget);
        controls.update();
      }
    }
  }

  function updatePins() {
    if (!frame.classList.contains("show-pins")) return;
    const rect = canvas.getBoundingClientRect();
    const bounds = { left: 16, right: rect.width - 16, top: 22, bottom: rect.height - 52 };
    const obstacles = [...document.querySelectorAll(".hero-copy, .viewer-topline, .view-tools, .viewer-bottom, .component-inspector, .walk-pad")]
      .filter((element) => getComputedStyle(element).display !== "none" && getComputedStyle(element).visibility !== "hidden")
      .map((element) => {
        const box = element.getBoundingClientRect();
        return { left: box.left - rect.left - 6, right: box.right - rect.left + 6, top: box.top - rect.top - 6, bottom: box.bottom - rect.top + 6 };
      });
    const candidates = [];
    for (const [part, element] of Object.entries(pins)) {
      const layer={columns:columnGroup,dougong:frameGroup,door:frameGroup,frame:frameGroup,roof:roofGroup,base:baseGroup}[part];
      const point = pinAnchors[part].clone().add(layer.position).project(camera);
      const x = (point.x * 0.5 + 0.5) * rect.width;
      const y = (-point.y * 0.5 + 0.5) * rect.height;
      const visible = point.z > -1 && point.z < 1 && x > 10 && x < rect.width - 10 && y > 10 && y < rect.height - 10 && activeView === "outside";
      element.classList.toggle("is-visible", visible);
      if (visible) candidates.push({ element, x, y, part });
    }
    candidates.sort((a, b) => a.y - b.y || a.x - b.x);
    const placed = [];
    const overlaps = (a, b, gap = 8) => !(a.right + gap <= b.left || a.left - gap >= b.right || a.bottom + gap <= b.top || a.top - gap >= b.bottom);
    for (const item of candidates) {
      const width = item.element.offsetWidth || 68;
      const height = item.element.offsetHeight || 24;
      const stepX = width + 16;
      const stepY = height + 12;
      const offsets = [[0, 0], [0, -stepY], [0, stepY], [stepX, 0], [-stepX, 0], [stepX, -stepY], [-stepX, -stepY], [stepX, stepY], [-stepX, stepY], [0, -stepY * 2], [0, stepY * 2], [stepX * 2, 0], [-stepX * 2, 0]];
      let chosen = null;
      for (const [dx, dy] of offsets) {
        const cx = THREE.MathUtils.clamp(item.x + dx, bounds.left + width / 2, bounds.right - width / 2);
        const cy = THREE.MathUtils.clamp(item.y + dy, bounds.top + height / 2, bounds.bottom - height / 2);
        const box = { left: cx - width / 2, right: cx + width / 2, top: cy - height / 2, bottom: cy + height / 2 };
        if (![...placed, ...obstacles].some((other) => overlaps(box, other))) { chosen = { x: cx, y: cy, box }; break; }
      }
      if (!chosen) {
        const cx = THREE.MathUtils.clamp(item.x, bounds.left + width / 2, bounds.right - width / 2);
        const cy = THREE.MathUtils.clamp(item.y, bounds.top + height / 2, bounds.bottom - height / 2);
        chosen = { x: cx, y: cy, box: { left: cx - width / 2, right: cx + width / 2, top: cy - height / 2, bottom: cy + height / 2 } };
      }
      item.element.style.left = String(chosen.x) + "px";
      item.element.style.top = String(chosen.y) + "px";
      placed.push(chosen.box);
    }
  }
  Object.values(pins).forEach((element) => {
    element.addEventListener("click", () => onPart(element.dataset.part), listenerOptions);
  });

  function getVisitPose() {
    return { x: camera.position.x, z: camera.position.z, yaw: walkYaw };
  }
  function addVisitTrace(part="dougong", id="local", seconds=85) {
    return visitCourtyard.leaveTrace(id,part,performance.now(),seconds);
  }
  function setRemoteVisitor(peer) { remoteVisitors.upsert(peer); }
  function removeRemoteVisitor(id) { remoteVisitors.remove(id); }
  function clearRemoteVisitors() { remoteVisitors.clear(); }

  function getSceneState() {
    return {
      visit:{active:isWalkView(), traces:visitCourtyard.getTraceCount(),
        leaves:visitCourtyard.getLeafState(),
        remoteVisitors:remoteVisitors.count, pose:getVisitPose(),
        movementKeys:[...moving], transitioning:Boolean(cameraTween)},
      stage: currentStage,
      view: activeView,
      exploded,
      explosionTarget,
      explosionFocus,
      zoomPercent,
      ginkgo: ginkgo.getState(),
      frameMode,
      cutaway,
      qingRoofVisible: extraRoofGroup.visible,
      qingExtensionVisible: qingExtensionGroup.visible,
      mainRoofSurfaceVisible: mainRoofSkin.visible,
      lowerRoofSurfaceVisible: extraRoofSkin.visible,
      camera: camera.position.toArray(),
      target: controls.target.toArray(),
      mainRoofOffset: roofGroup.position.y,
      frameOffset: frameGroup.position.y,
      columnOffset: columnGroup.position.y,
      lowerEaveOffset: extraRoofGroup.position.y
    };
  }
  function getDiagnostics() {
    let objects = 0;
    let renderables = 0;
    scene.traverse((node) => { objects += 1; if (node.isMesh || node.isLine || node.isPoints) renderables += 1; });
    return {
      revision: THREE.REVISION,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      objects,
      renderables,
      pixelRatio: renderer.getPixelRatio()
    };
  }
  if (new URLSearchParams(window.location.search).get("qa") === "1") {
    window.__zhenruQA = {
      getSceneState, getDiagnostics,
      getGinkgoScreenBounds() {
        if (!ginkgo.root.visible) return null;
        camera.updateMatrixWorld(true);
        ginkgo.root.updateMatrixWorld(true);
        const box=new THREE.Box3().setFromObject(ginkgo.root,true);
        const local=renderer.domElement.getBoundingClientRect();
        const corners=[
          [box.min.x,box.min.y,box.min.z],[box.min.x,box.min.y,box.max.z],
          [box.min.x,box.max.y,box.min.z],[box.min.x,box.max.y,box.max.z],
          [box.max.x,box.min.y,box.min.z],[box.max.x,box.min.y,box.max.z],
          [box.max.x,box.max.y,box.min.z],[box.max.x,box.max.y,box.max.z]
        ].map(pos=>new THREE.Vector3(...pos).project(camera));
        const trunk=ginkgo.root.localToWorld(new THREE.Vector3(0,4.15,0)).project(camera);
        return {left:Math.min(...corners.map(p=>local.left+(p.x+1)*local.width/2)),
          right:Math.max(...corners.map(p=>local.left+(p.x+1)*local.width/2)),
          top:Math.min(...corners.map(p=>local.top+(1-p.y)*local.height/2)),
          bottom:Math.max(...corners.map(p=>local.top+(1-p.y)*local.height/2)),
          trunkX:local.left+(trunk.x+1)*local.width/2,
          trunkY:local.top+(1-trunk.y)*local.height/2};
      },
      getRoofCalibration() {
        roofGroup.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(mainRoofSkin);
        return {
          pitchDeg: roofStudy.pitchDeg,
          ridgeY: roofStudy.ridgeY,
          meshTopY: box.max.y,
          meshBottomY: box.min.y,
          frameScaleY: roofFrameStudy.scale.y,
          framingStudyVisible: roofFrameStudy.visible,
          ceilingRafterStudyVisible: ceilingRafterStudy.visible,
          roofTopology: mainRoofSkin.parent.userData.roofTopology,
          infillBracketCount: frameGroup.userData.infillBracketCount
        };
      }
    };
  }

  function animate(now) {
    if (disposed || document.hidden) { raf = 0; return; }
    raf = requestAnimationFrame(animate);
    const elapsed = Math.max(0, (now - lastTime) / 1000);
    const delta = Math.min(elapsed, 0.05);
    // Human walking must remain time-based under low-fps software WebGL.
    // This bounded integration avoids both slow-motion and tab-resume jumps.
    const walkDelta = Math.min(elapsed, 0.24);
    lastTime = now;
    if (pendingResize) {
      resize();
      pendingResize = false;
    }
    if (!cameraTween && !isWalkView()) controls.update();
    if (!dirty && !cameraTween && !isWalkView() && !moving.size && explosionAmount===explosionTarget && readyCalled) return;
    dirty = false;
    if (explosionAmount !== explosionTarget) renderer.shadowMap.needsUpdate=true;
    explosionAmount = THREE.MathUtils.damp(explosionAmount, explosionTarget, 9, Math.min(elapsed,.17));
    if (reducedMotionQuery.matches || Math.abs(explosionAmount-explosionTarget)<.001) explosionAmount=explosionTarget;
    const weights = explosionWeights(explosionFocus);
    // The ridge rises above the original bounding box. Ease the framing
    // with the actual displacement. A hand-adjusted view always takes priority.
    if (!cameraTouched && !cameraTween && activeView === "outside") {
      const lift = explosionAmount * weights.roof;
      camera.position.copy(responsiveHomePosition());
      controls.target.copy(TARGET_HOME);
      controls.target.y += 1.62 * lift;
      camera.position.y += 1.62 * lift;
      camera.position.lerp(controls.target, -.135 * lift);
      camera.lookAt(controls.target);
    }
    frameGroup.position.y = explosionAmount * 0.93 * weights.frame;
    fittings.position.y = frameGroup.position.y;
    columnGroup.position.y = explosionAmount * 0.43 * weights.columns;
    roofGroup.position.y = explosionAmount * 3.8 * weights.roof;
    extraRoofGroup.position.y = 1.08 * (1 - qingOpacity) + explosionAmount * 2.1 * weights.extension;
    qingExtensionGroup.position.y = explosionAmount * 0.32 * weights.frame;
    if (isCourtyardWalk()) ginkgo.tick(now / 1000, reducedMotionQuery.matches);
    visitCourtyard.tick(now);
    visitCourtyard.updateLooseLeaves(now,isCourtyardWalk()?
      {x:camera.position.x,z:camera.position.z}:null,reducedMotionQuery.matches);
    remoteVisitors.tick(delta,now);
    if (cameraTween) {
      const t = THREE.MathUtils.clamp((now - cameraTween.startTime) / cameraTween.duration, 0, 1);
      const eased = t * t * (3 - 2 * t);
      const {fromPosition,toPosition,via,doorTime,fromFov,toFov}=cameraTween;
      if (via) {
        if (t<doorTime) camera.position.lerpVectors(fromPosition,via,THREE.MathUtils.smoothstep(t,0,doorTime));
        else camera.position.lerpVectors(via,toPosition,THREE.MathUtils.smoothstep(t,doorTime,1));
      } else camera.position.lerpVectors(fromPosition,toPosition,eased);
      camera.fov=THREE.MathUtils.lerp(fromFov,toFov,eased);
      camera.updateProjectionMatrix();
      controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, eased);
      camera.lookAt(controls.target);
      if (t >= 1) cameraTween = null;
    }
    if (moving.size && isWalkView() && !cameraTween) {
      const forward = new THREE.Vector3(Math.sin(walkYaw),0,-Math.cos(walkYaw));
      const right = new THREE.Vector3(Math.cos(walkYaw),0,Math.sin(walkYaw));
      const direction = new THREE.Vector3();
      if(moving.has("w"))direction.add(forward);
      if(moving.has("s"))direction.sub(forward);
      if(moving.has("a"))direction.sub(right);
      if(moving.has("d"))direction.add(right);
      if(direction.lengthSq()>0) {
        direction.normalize().multiplyScalar(walkDelta*2.05);
        if (activeView === "interior-walk") {
          const startX=camera.position.x,startZ=camera.position.z;
          let x=THREE.MathUtils.clamp(startX+direction.x,-5.75,5.75);
          let z=THREE.MathUtils.clamp(startZ+direction.z,-5.75,5.75);
          const blocked=(px,pz)=>POST_X.some(cx=>POST_Z.some(cz=>Math.hypot(px-cx,pz-cz)<.52))
            || (pz < -3.05 && Math.abs(px)<2.28);
          if(blocked(x,z)) {if(!blocked(x,startZ))z=startZ;else if(!blocked(startX,z))x=startX;else{x=startX;z=startZ;}}
          camera.position.x=x;camera.position.z=z;
        } else {
          camera.position.x = THREE.MathUtils.clamp(camera.position.x+direction.x,-6.25,6.25);
          camera.position.z = THREE.MathUtils.clamp(camera.position.z+direction.z,8.3,30.3);
        }
      }
    }
    if (moving.size && activeView === "inside") {
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize();
      const velocity = new THREE.Vector3();
      if (moving.has("w")) velocity.add(forward);
      if (moving.has("s")) velocity.sub(forward);
      if (moving.has("d")) velocity.add(right);
      if (moving.has("a")) velocity.sub(right);
      if (velocity.lengthSq()) {
        velocity.normalize().multiplyScalar(2.2 * delta);
        const startX = camera.position.x;
        const startZ = camera.position.z;
        let nextX = THREE.MathUtils.clamp(startX + velocity.x, -5.9, 5.9);
        let nextZ = THREE.MathUtils.clamp(startZ + velocity.z, -5.9, 5.9);
        const blocked = (x, z) => POST_X.some((postX) => POST_Z.some((postZ) => Math.hypot(x - postX, z - postZ) < 0.5))
          || (z < -3.05 && Math.abs(x) < 2.28);
        if (blocked(nextX, nextZ)) {
          if (!blocked(nextX, startZ)) nextZ = startZ;
          else if (!blocked(startX, nextZ)) nextX = startX;
          else { nextX = startX; nextZ = startZ; }
        }
        if (nextX !== startX || nextZ !== startZ) {
          const dx = nextX - startX;
          const dz = nextZ - startZ;
          camera.position.x = nextX;
          camera.position.z = nextZ;
          controls.target.x += dx;
          controls.target.z += dz;
        }
        camera.position.y = 2.29;
      }
    }
    if (activeView === "inside" && !cameraTween) {
      const unclamped = camera.position.clone();
      camera.position.clamp(new THREE.Vector3(-5.9,1.4,-5.7),new THREE.Vector3(5.9,5.15,5.96));
      if (camera.position.z < -3 && Math.abs(camera.position.x) < 2.28) camera.position.z = -3;
      controls.target.add(camera.position.clone().sub(unclamped));
    }
    if (isWalkView()) {
      if (!cameraTween) {
        const look = new THREE.Vector3(
          Math.sin(walkYaw)*Math.cos(walkPitch),
          Math.sin(walkPitch),
          -Math.cos(walkYaw)*Math.cos(walkPitch)
        );
        controls.target.copy(camera.position).addScaledVector(look, 8);
        camera.lookAt(controls.target);
      }
      const zone=activeView==="interior-walk"?"interior":camera.position.z<13.2?"eave":"courtyard";
      if(lastVisitZone!==zone){lastVisitZone=zone;onVisitZone?.(zone);}
    }
    updatePins();
    renderer.render(scene, camera);
    if (!readyCalled) {
      readyCalled = true;
      onReady();
    }
  }
  raf = document.hidden ? 0 : requestAnimationFrame(animate);

  return {
    setStage,
    setView,
    setExplosion,
    setExplosionFocus,
    setZoomPercent,
    setSeason,
    setTreeVisible,
    invalidate,
    getVisitPose,
    addVisitTrace,
    setRemoteVisitor,
    removeRemoteVisitor,
    clearRemoteVisitors,
    toggleExploded,
    toggleFrame,
    toggleCutaway,
    resetView,
    exportGLB,
    destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      listenerController.abort();
      controls.removeEventListener("start", cancelCameraTween);
      controls.dispose();
      visitCourtyard.dispose();
      remoteVisitors.clear();
      if (window.__zhenruQA) delete window.__zhenruQA;
      const geometries = new Set();
      const materials = new Set();
      scene.traverse((node) => {
        if (node.geometry) geometries.add(node.geometry);
        if (node.material) (Array.isArray(node.material) ? node.material : [node.material]).forEach((material) => materials.add(material));
      });
      for (const {original, copies} of fadeMaterialCache.values()) {
        for (const material of [original,copies].flat()) materials.add(material);
      }
      fadeMaterialCache.clear();
      geometries.forEach((geometry) => geometry.dispose());
      const textures = new Set();
      for (const material of materials) {
        if (material.map) textures.add(material.map);
        material.dispose();
      }
      textures.forEach(map=>map.dispose());
      keyLight.shadow.dispose();
      controls.removeEventListener("change", invalidate);
      renderer.dispose();
    }
  };
}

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

function buildColumnsAndFrame(group, columns, mats) {
  const xs = POST_X;
  const zs = POST_Z;
  for (const x of xs) for (const z of zs) {
    buildTaperedColumn(columns, x, z, mats.wood);
    meshCylinder(columns, 0.268, 0.268, 0.09, [x, 0.96, z], mats.woodLight, "columns", 14);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.213, 0.026, 6, 16), mats.woodEdge);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 5.83, z);
    ring.userData.part = "columns";
    columns.add(ring);
  }

  for(const side of [-1,1]){
    meshBox(group,[13.56,.45,.15],[0,6.23,side*6.24],mats.woodDark,"frame");
    meshBox(group,[.14,.57,13.08],[side*6.36,6.35,0],mats.woodDark,"frame");
    meshBox(group,[13.66,.24,.4],[0,6.81,side*6.67],mats.wood,"frame");
    meshBox(group,[.33,.23,13.45],[side*6.6,6.81,0],mats.wood,"frame");
  }
  const beamY = 5.92;
  meshBox(group, [13.55, 0.33, 0.38], [0, beamY, 6.5], mats.woodLight, "frame");
  meshBox(group, [13.55, 0.33, 0.38], [0, beamY, -6.5], mats.wood, "frame");
  meshBox(group, [0.38, 0.33, 12.85], [-6.7, beamY, 0], mats.wood, "frame");
  meshBox(group, [0.38, 0.33, 12.85], [6.7, beamY, 0], mats.woodLight, "frame");
  for (const z of [-3.9, 1.2]) meshBox(group, [13.2, 0.27, 0.3], [0, 5.66, z], mats.wood, "frame");
  for (const x of [-3.05, 3.05]) meshBox(group, [0.3, 0.28, 12.7], [x, 5.66, 0], mats.woodLight, "frame");

  buildFrontPanels(group, mats);
  buildSidePanels(group, mats);
  buildDougong(group, mats, xs, zs);
  const ceilingStudy = new THREE.Group();
  ceilingStudy.name = "upper-interior-rafter-study";
  ceilingStudy.userData.part = "frame";
  ceilingStudy.visible = false;
  group.add(ceilingStudy);
  buildCeilingFrame(ceilingStudy, mats);
  return ceilingStudy;
}

// Bay widths follow the existing study grid. The curved window heads and
// panel divisions interpret the present facade and are not surveyed sections.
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

function buildSidePanels(group,m) {
  for (const side of [-1,1]) {
    const x=side*6.57;
    meshBox(group,[.036,5.03,13],[side*6.402,3.24,0],m.wallShadow,"door");
    for(const y of [1.12,5.22]){
      meshBox(group,[.13,.13,12.94],[side*6.36,y,0],m.woodDark,"frame");
    }
    for(const z of POST_Z) meshBox(group,[.15,4.91,.15],[side*6.36,3.24,z],m.wood,"frame");
    for (let i=0;i<3;i++) {
      const span=POST_Z[i+1]-POST_Z[i], z=(POST_Z[i]+POST_Z[i+1])/2;
      meshBox(group,[.27,5.16,span],[x,3.24,z],m.wall,"door");
      meshBox(group,[.31,.46,span],[x,.92,z],m.stone,"base");
      for(const y of [1.23,5.38]) meshBox(group,[.33,.12,span],[x,y,z],m.wood,"frame");
    }
  }
  for(const y of [1.12,5.22]) meshBox(group,[12.95,.15,.12],[0,y,-6.21],m.wood,"frame");
  for (const x of [-3.05,3.05]) meshBox(group,[.22,4.99,.18],[x,3.36,-6.22],m.woodDark,"frame");
  meshBox(group,[13.17,5.09,.032],[0,3.24,-6.232],m.wallShadow,"door");
  meshBox(group,[13.18,5.14,.27],[0,3.24,-6.4],m.wall,"door");
  meshBox(group,[13.36,.16,.33],[0,5.38,-6.4],m.wood,"frame");
}

function buildGableAndRafters(group,m) {
  for(const z of [-5.8,-3.05,3.05,5.8]){
    for (const [half,y] of [[6.55,6.36],[4.1,7.28],[2.1,8.27]]) {
      meshBox(group,[half*2,.32,.34],[0,y,z],m.wood,"frame");
      for(const side of [-1,1]){
        const x=side*half*.47;
        meshBox(group,[.26,.96,.26],[x,y+.55,z],m.woodLight,"frame");
        meshBox(group,[.56,.15,.38],[x,y+.87,z],m.woodEdge,"frame");
      }
    }
    meshBox(group,[.32,1.22,.32],[0,8.86,z],m.wood,"frame");
  }
  for(const x of [-6.3,-4,-2,0,2,4,6.3]){
    const y=9.54-.49*Math.abs(x);
    meshCylinder(group,.145,.145,12.1,[x,y,0],m.wood,"frame").rotation.x=Math.PI/2;
  }
}

function buildDougong(group, mats, xs, zs) {
  // Research geometry only, not verified historic joinery.
  populateDougongStudy(group, xs, zs, mats);
}

function buildCeilingFrame(group,m) {
  for(let i=-18;i<=18;i++) for(const side of [-1,1]){
    const x=i*.312;
    beamBetween(group,[x,9.62,0],[x,7.52,side*4],.105,m.woodLight,"frame",.123);
    beamBetween(group,[x,7.52,side*4],[x,6.49,side*6.52],.105,m.wood,"frame",.123);
  }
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
  const compact = window.innerWidth <= 720 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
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

function buildQingExtension(group, mats) {
  const inferredTimber = mats.woodLight;
  const outerX = [-10.05, 10.05];
  for (const x of outerX) {
    meshBox(group,[3.32,.67,14.36],[Math.sign(x)*9.16,.335,0],mats.stone,"base");
    for (const z of POST_Z) {
      meshBox(group, [0.54, 0.16, 0.54], [x, 0.75, z], mats.stoneLight, "base");
      meshBox(group, [0.38, 0.08, 0.38], [x, 0.87, z], mats.stone, "base");
      buildTaperedColumn(group, x, z, inferredTimber).scale.y=.85;
    }
    meshBox(group, [0.28, 0.28, 13.0], [x, 5.11, 0], inferredTimber, "frame");
    for (const z of [-6.5, -3.9, 1.2, 6.5]) {
      meshBox(group, [0.72, 0.15, 0.7], [x, 5.28, z], inferredTimber, "dougong");
    }
  }
  for (const z of [-6.5, 6.5]) {
    beamBetween(group, [-10.05, 5.11, z], [-6.7, 5.35, z], 0.28, inferredTimber, "frame", 0.38);
    beamBetween(group, [6.7, 5.35, z], [10.05, 5.11, z], 0.28, inferredTimber, "frame", 0.38);
  }
  for (const x of outerX) {
    for (const z of [-6.5, -3.9, 1.2, 6.5]) {
      meshBox(group, [0.28, 0.24, 0.3], [x, 4.94, z], inferredTimber, "frame");
    }
  }
}

function buildLowerEave(parent, mats) {
  // Qing-period additional lower eave: annular roof only.
  // Its construction is conjectural, not a scan of the lost 19th-century configuration.
  const skin = new THREE.Group();
  skin.name = "Qing-addition-eave-skin";
  skin.userData.part = "roof";
  skin.userData.isRoofSkin = true;
  parent.add(skin);
  const outerX = 11.2;
  const outerZ = 9.35;
  const innerX = 6.55;
  const innerZ = 6.42;
  const compact = window.innerWidth <= 720;
  for(const sign of [-1,1]) for(const front of [true,false]) {
    const at=(u,t)=>{
      const x=THREE.MathUtils.lerp(innerX,outerX,t);
      const z=THREE.MathUtils.lerp(innerZ,outerZ,t);
      const y=THREE.MathUtils.lerp(6.46,5.48,1-(1-t)**1.38)+.48*t*u**4;
      return front?[u*x,y,z*sign]:[x*sign,y,u*z];
    };
    surfacePatch(skin,at,mats.roofSide,"roof",40,9);
    addRoofTileStudy(skin,at,mats,{bays:compact?32:front?68:56,courses:compact?6:10,label:"qing-eave"});
    const fascia=Array.from({length:37},(_,i)=>at(i/18-1,1));
    addTube(skin,fascia,.117,mats.woodDark,"roof");
    const hip=Array.from({length:18},(_,i)=>at(front?sign:-sign,i/17));
    addTube(skin,hip,.1,mats.roofSun,"roof");
  }
  return skin;
}

function buildContemporaryDetails(hall,m) {
  const fittings = new THREE.Group();
  fittings.name="present-hall-fittings";
  fittings.userData={part:"door",evidence:"PHOTO_OBSERVATION__SCALE_AND_POSITION_INFERRED"};
  hall.add(fittings);
  meshBox(fittings,[1.04,1.73,.125],[0,5.29,6.88],m.woodDark,"door");
  const tablet=new THREE.Mesh(new THREE.PlaneGeometry(.91,1.56),plaqueMaterial());
  tablet.position.set(0,5.29,6.95);
  tablet.userData.part="door";
  fittings.add(tablet);
  const silk = new THREE.MeshStandardMaterial({color:0xe8ac56,emissive:0xff9c2c,emissiveIntensity:1.28});
  for(const x of [-1.8,1.8]) {
    const z=-.22;
    meshCylinder(fittings,.022,.022,1.39,[x,5.41,z],m.woodDark,"frame");
    meshCylinder(fittings,.31,.30,.68,[x,4.35,z],silk,"frame",6);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      meshCylinder(fittings,.025,.025,.76,[x+.31*Math.sin(a),4.35,z+.31*Math.cos(a)],m.wood,"frame",6);
    }
    for (const y of [4.01,4.1,4.6,4.69])
      meshCylinder(fittings,.37,.37,.045,[x,y,z],m.woodDark,"frame",6);
    meshCylinder(fittings,.16,.39,.17,[x,4.79,z],m.wood,"frame",6);
    meshCylinder(fittings,.35,.12,.145,[x,3.93,z],m.woodLight,"frame",6);
    meshCylinder(fittings,.036,.056,.24,[x,3.74,z],m.brass,"frame");
    meshCylinder(fittings,.08,.08,.09,[x,3.84,z],m.woodDark,"frame");
  }
  return fittings;
}

function buildInteriorHint(hall, mats) {
  const interior = new THREE.Group();
  interior.name = "interior-altar-and-scale-study";
  interior.userData.part = "frame";
  hall.add(interior);

  // The altar is a spatial study. Its dimensions and carving are not surveyed.
  for (const x of [-1.84,1.84]) for (const z of [-4.32,-3.42])
    meshBox(interior,[.17,.49,.17],[x,.91,z],mats.wood,"frame");
  for(let i=-6;i<=6;i++) {
    meshBox(interior,[.31,2.76,.046],[i*.321,3.23,-4.58],i%3?mats.wood:mats.woodDark,"frame");
  }
  for(const y of [1.97,4.51,4.73]) meshBox(interior,[4.83,.123,.38],[0,y,-4.62],mats.woodEdge,"frame");
  meshBox(interior, [4.25, 0.22, 1.25], [0, 1.1, -3.88], mats.woodDark, "frame");
  meshBox(interior, [3.95, 0.12, 1.12], [0, 1.26, -3.88], mats.woodLight, "frame");
  meshBox(interior, [3.5, 0.42, 0.98], [0, 1.54, -3.82], mats.wood, "frame");
  meshBox(interior, [3.3, 0.1, 1.02], [0, 1.79, -3.82], mats.woodEdge, "frame");
  for (const x of [-1.43, -0.72, 0, 0.72, 1.43]) {
    meshBox(interior, [0.025, 0.32, 0.02], [x, 1.54, -3.315], mats.woodLight, "frame");
  }
  for (const x of [-1.76, 1.76]) {
    meshBox(interior, [0.1, 0.5, 0.08], [x, 1.55, -3.8], mats.woodDark, "frame");
  }

  // Only a plain altar volume and backing remain. Its scale is illustrative;
  // adding a devotional sculpture without a verified reference would fabricate history.
  meshBox(interior, [4.7, 3.25, 0.12], [0, 3.2, -4.72], mats.woodDark, "frame");
  meshBox(interior, [4.36, 2.92, 0.035], [0, 3.2, -4.64], mats.woodLight, "frame");
}

function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function raised(point) { return [point[0], point[1] + 0.022, point[2]]; }


