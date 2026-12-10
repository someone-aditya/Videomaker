import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { SceneProp, SceneSpec, StickmanAction, VideoStyle } from '../types/studio';

// Reusable math helpers at module scope to avoid per-frame GC allocations
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _colorAccent = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

interface ActorRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  shadowDisc: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
}

interface PropRigs {
  container: THREE.Group;
  rocket: THREE.Group;
  rocketFlame: THREE.Mesh;
  planet: THREE.Group;
  planetMoonA: THREE.Mesh;
  planetMoonB: THREE.Mesh;
  lightbulb: THREE.Group;
  bulbGlass: THREE.MeshPhysicalMaterial;
  bulbFilament: THREE.MeshStandardMaterial;
  chart: THREE.Group;
  chartBars: THREE.Mesh[];
  cameraProp: THREE.Group;
  cameraReelA: THREE.Mesh;
  cameraReelB: THREE.Mesh;
  mic: THREE.Group;
  clock: THREE.Group;
  clockHour: THREE.Mesh;
  clockMinute: THREE.Mesh;
  clockGear: THREE.Mesh;
}

interface ThreeEngineInstance {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  fog: THREE.FogExp2;
  envTerrain: THREE.Mesh;
  envGrid: THREE.Mesh;
  plinthGroup: THREE.Group;
  plinthRings: THREE.Mesh[];
  monoliths: THREE.Mesh[];
  particles: THREE.InstancedMesh;
  particleCount: number;
  actor: ActorRig;
  props: PropRigs;
  isSoftwareGl: boolean;
  width: number;
  height: number;
}

let engineInstance: ThreeEngineInstance | null = null;
let webglUnavailable = false;

function detectSoftwareGl(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createDraftingTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(24, 24, 27, 0.12)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function createClockFaceTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
    ctx.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function buildActorRig(): ActorRig {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f5,
    roughness: 0.35,
    metalness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.2,
    metalness: 0.6,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.55,
    metalness: 0.7,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  // Ground contact shadow
  const shadowGeo = new THREE.CircleGeometry(0.95, 24);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  // Torso group pivoted at pelvis height y = 1.25
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.25, 0);
  root.add(torsoGroup);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), jointMat);
  pelvis.castShadow = true;
  torsoGroup.add(pelvis);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.78, 18), bodyMat);
  chest.position.y = 0.44;
  chest.castShadow = true;
  torsoGroup.add(chest);

  const chestBand = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 10, 24), accentMat);
  chestBand.rotation.x = Math.PI / 2;
  chestBand.position.y = 0.58;
  torsoGroup.add(chestBand);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.02, 0);
  torsoGroup.add(headGroup);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), accentMat);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  const visorBand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.12), jointMat);
  visorBand.position.set(0, 0.03, 0.26);
  headGroup.add(visorBand);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), eyeMat);
  eyeL.position.set(-0.1, 0.03, 0.31);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  headGroup.add(eyeL, eyeR);

  // Limb builder
  const makeLimb = (lenA: number, lenB: number, radius: number) => {
    const upperPivot = new THREE.Group();
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.25, 12, 12), jointMat);
    upperPivot.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.88, lenA, 12), bodyMat);
    upper.position.y = -lenA / 2;
    upper.castShadow = true;
    upperPivot.add(upper);

    const lowerPivot = new THREE.Group();
    lowerPivot.position.y = -lenA;
    upperPivot.add(lowerPivot);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.1, 12, 12), jointMat);
    lowerPivot.add(elbow);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.85, radius * 0.72, lenB, 12), bodyMat);
    lower.position.y = -lenB / 2;
    lower.castShadow = true;
    lowerPivot.add(lower);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.15, 12, 12), accentMat);
    tip.position.y = -lenB;
    lowerPivot.add(tip);

    return { upperPivot, lowerPivot };
  };

  const leftArm = makeLimb(0.45, 0.42, 0.065);
  leftArm.upperPivot.position.set(-0.28, 0.78, 0);
  torsoGroup.add(leftArm.upperPivot);

  const rightArm = makeLimb(0.45, 0.42, 0.065);
  rightArm.upperPivot.position.set(0.28, 0.78, 0);
  torsoGroup.add(rightArm.upperPivot);

  const leftLeg = makeLimb(0.55, 0.52, 0.078);
  leftLeg.upperPivot.position.set(-0.14, 0, 0);
  torsoGroup.add(leftLeg.upperPivot);

  const rightLeg = makeLimb(0.55, 0.52, 0.078);
  rightLeg.upperPivot.position.set(0.14, 0, 0);
  torsoGroup.add(rightLeg.upperPivot);

  return {
    root,
    torsoGroup,
    headGroup,
    leftShoulder: leftArm.upperPivot,
    leftElbow: leftArm.lowerPivot,
    rightShoulder: rightArm.upperPivot,
    rightElbow: rightArm.lowerPivot,
    leftHip: leftLeg.upperPivot,
    leftKnee: leftLeg.lowerPivot,
    rightHip: rightLeg.upperPivot,
    rightKnee: rightLeg.lowerPivot,
    shadowDisc,
    bodyMat,
    accentMat,
  };
}

function buildPropRigs(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean): PropRigs {
  const container = new THREE.Group();

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.92,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.75,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.5,
  });

  // 1. Rocket (7 parts)
  const rocket = new THREE.Group();
  const hullPts = [
    new THREE.Vector2(0.01, 1.35),
    new THREE.Vector2(0.28, 0.85),
    new THREE.Vector2(0.42, 0.15),
    new THREE.Vector2(0.36, -0.65),
    new THREE.Vector2(0.22, -0.82),
  ];
  const hull = new THREE.Mesh(new THREE.LatheGeometry(hullPts, 24), chromeMat);
  hull.castShadow = true;
  rocket.add(hull);

  const noseBand = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 24), accentMat);
  noseBand.rotation.x = Math.PI / 2;
  noseBand.position.y = 0.78;
  rocket.add(noseBand);

  const porthole = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1,
      transmission: isSoftwareGl ? 0 : 0.7,
    })
  );
  porthole.position.set(0, 0.28, 0.34);
  rocket.add(porthole);

  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.42, -0.45);
  finShape.lineTo(0.42, -0.75);
  finShape.lineTo(0, -0.5);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 });
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(finGeo, accentMat);
    fin.rotation.y = (i / 4) * Math.PI * 2;
    fin.position.set(Math.cos(fin.rotation.y) * 0.28, -0.15, -Math.sin(fin.rotation.y) * 0.28);
    rocket.add(fin);
  }
  const rocketFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.75, 16),
    new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.9 })
  );
  rocketFlame.rotation.x = Math.PI;
  rocketFlame.position.y = -1.2;
  rocket.add(rocketFlame);
  container.add(rocket);

  // 2. Planet (4 parts)
  const planet = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4, metalness: 0.15 })
  );
  core.castShadow = true;
  planet.add(core);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.08, 10, 48),
    accentMat
  );
  ring.rotation.x = Math.PI * 0.38;
  ring.rotation.y = 0.25;
  planet.add(ring);
  const planetMoonA = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), chromeMat);
  const planetMoonB = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 14), accentMat);
  planet.add(planetMoonA, planetMoonB);
  container.add(planet);

  // 3. Lightbulb (4 parts)
  const lightbulb = new THREE.Group();
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.4, 18), chromeMat);
  screw.position.y = -0.62;
  const bulbGlass = new THREE.MeshPhysicalMaterial({
    color: 0xfef3c7,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1,
    transparent: true,
    opacity: isSoftwareGl ? 0.55 : 0.85,
  });
  const glassOrb = new THREE.Mesh(new THREE.SphereGeometry(0.58, 28, 28), bulbGlass);
  glassOrb.position.y = 0.1;
  const bulbFilament = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
  });
  const filament = new THREE.Mesh(new THREE.TorusKnotGeometry(0.18, 0.03, 40, 8), bulbFilament);
  filament.position.y = 0.12;
  lightbulb.add(screw, glassOrb, filament);
  container.add(lightbulb);

  // 4. Chart (5 parts)
  const chart = new THREE.Group();
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.9), darkMetalMat);
  basePlate.position.y = -0.75;
  chart.add(basePlate);
  const chartBars: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 1.0, 0.28),
      i === 3 ? accentMat : chromeMat
    );
    bar.position.set(-0.58 + i * 0.39, -0.2, 0);
    bar.castShadow = true;
    chart.add(bar);
    chartBars.push(bar);
  }
  container.add(chart);

  // 5. Cinema Camera (6 parts)
  const cameraProp = new THREE.Group();
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.62), darkMetalMat);
  camBody.castShadow = true;
  const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.55, 24), chromeMat);
  lensBarrel.rotation.z = Math.PI / 2;
  lensBarrel.position.set(0.75, -0.02, 0);
  const lensGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.05, 24),
    new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.05, clearcoat: 1 })
  );
  lensGlass.rotation.z = Math.PI / 2;
  lensGlass.position.set(1.03, -0.02, 0);
  const cameraReelA = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 24), accentMat);
  cameraReelA.rotation.x = Math.PI / 2;
  cameraReelA.position.set(-0.26, 0.58, 0);
  const cameraReelB = cameraReelA.clone();
  cameraReelB.position.set(0.28, 0.58, 0);
  cameraProp.add(camBody, lensBarrel, lensGlass, cameraReelA, cameraReelB);
  container.add(cameraProp);

  // 6. Studio Mic (4 parts)
  const mic = new THREE.Group();
  const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.1, 24), darkMetalMat);
  micBase.position.y = -0.82;
  const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 14), chromeMat);
  micStem.position.y = -0.35;
  const micHead = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.36, 8, 18), chromeMat);
  micHead.position.y = 0.25;
  const micRing = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 10, 24), accentMat);
  micRing.rotation.x = Math.PI / 2;
  micRing.position.y = 0.12;
  mic.add(micBase, micStem, micHead, micRing);
  container.add(mic);

  // 7. Clock (5 parts)
  const clock = new THREE.Group();
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.08, 14, 36), accentMat);
  const dial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.72, 0.08, 32),
    new THREE.MeshStandardMaterial({ map: createClockFaceTexture(renderer), roughness: 0.3 })
  );
  dial.rotation.x = Math.PI / 2;
  const clockHour = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.04), chromeMat);
  clockHour.position.set(0, 0.14, 0.07);
  const clockMinute = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.04), accentMat);
  clockMinute.position.set(0, 0.2, 0.09);
  const clockGear = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.025, 8, 32), chromeMat);
  clock.add(bezel, dial, clockHour, clockMinute, clockGear);
  container.add(clock);

  return {
    container,
    rocket,
    rocketFlame,
    planet,
    planetMoonA,
    planetMoonB,
    lightbulb,
    bulbGlass,
    bulbFilament,
    chart,
    chartBars,
    cameraProp,
    cameraReelA,
    cameraReelB,
    mic,
    clock,
    clockHour,
    clockMinute,
    clockGear,
  };
}

function getOrCreateEngine(width: number, height: number): ThreeEngineInstance | null {
  if (webglUnavailable) return null;
  if (engineInstance) {
    if (engineInstance.width !== width || engineInstance.height !== height) {
      engineInstance.width = width;
      engineInstance.height = height;
      engineInstance.camera.aspect = width / height;
      engineInstance.camera.updateProjectionMatrix();
      engineInstance.renderer.setSize(width, height, false);
    }
    return engineInstance;
  }

  try {
    const isSoftwareGl = detectSoftwareGl();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(1); // Match target composition canvas 1:1
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x09090b, 0.042);
    scene.fog = fog;
    scene.background = new THREE.Color(0x09090b);

    // Mandatory studio reflection environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 120);
    camera.position.set(0, 2.7, 7.6);
    camera.lookAt(0, 1.3, 0);

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    keyLight.position.set(6, 9, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf59e0b, 1.4);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Terrain / Horizon Plane
    const terrainGeo = new THREE.PlaneGeometry(46, 46, 48, 48);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const dist = Math.sqrt(vx * vx + vz * vz);
      const wave =
        dist > 3.5
          ? (Math.sin(vx * 0.35) * Math.cos(vz * 0.32) * 1.1 + Math.sin(dist * 0.4) * 0.35) *
            Math.min(1, (dist - 3.5) / 6)
          : 0;
      posAttr.setY(i, wave - 0.05);
    }
    terrainGeo.computeVertexNormals();
    const envTerrain = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.75,
        metalness: 0.2,
      })
    );
    envTerrain.receiveShadow = true;
    scene.add(envTerrain);

    // Drafting Grid Plane (for Stickman 3D mode)
    const envGrid = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 46),
      new THREE.MeshStandardMaterial({
        map: createDraftingTexture(renderer),
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    envGrid.rotation.x = -Math.PI / 2;
    envGrid.position.y = 0.01;
    envGrid.receiveShadow = true;
    scene.add(envGrid);

    // Architectural Studio Plinth Rings
    const plinthGroup = new THREE.Group();
    const plinthRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(2.8 - i * 0.55, 2.95 - i * 0.55, 0.14, 48),
        new THREE.MeshStandardMaterial({
          color: i === 2 ? 0x27272a : 0x18181b,
          roughness: 0.25 + i * 0.1,
          metalness: 0.7,
        })
      );
      ring.position.y = 0.07 + i * 0.04;
      ring.receiveShadow = true;
      plinthGroup.add(ring);
      plinthRings.push(ring);
    }
    scene.add(plinthGroup);

    // Background Architectural Monoliths
    const monoliths: THREE.Mesh[] = [];
    const monoMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.22,
      metalness: 0.82,
    });
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 1.3 - Math.PI * 0.65;
      const dist = 7.5 + (i % 2) * 2.5;
      const h = 3.2 + (i % 3) * 1.8;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 0.9), monoMat);
      m.position.set(Math.sin(angle) * dist, h / 2 - 0.1, -Math.cos(angle) * dist * 0.7 - 2.5);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      monoliths.push(m);
    }

    // Instanced Floating Particles
    const particleCount = 60;
    const pGeo = new THREE.OctahedronGeometry(0.06, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const particles = new THREE.InstancedMesh(pGeo, pMat, particleCount);
    particles.frustumCulled = false;
    scene.add(particles);

    const actor = buildActorRig();
    scene.add(actor.root);

    const props = buildPropRigs(renderer, isSoftwareGl);
    scene.add(props.container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    engineInstance = {
      canvas,
      renderer,
      scene,
      camera,
      keyLight,
      hemiLight,
      rimLight,
      fog,
      envTerrain,
      envGrid,
      plinthGroup,
      plinthRings,
      monoliths,
      particles,
      particleCount,
      actor,
      props,
      isSoftwareGl,
      width,
      height,
    };
    return engineInstance;
  } catch (err) {
    console.warn('3D WebGL unavailable, using 2D canvas fallback:', err);
    webglUnavailable = true;
    return null;
  }
}

function animateActor3D(actor: ActorRig, action: StickmanAction, t: number, sceneProgress: number, style: VideoStyle) {
  const cycle = t * 5.2;
  let torsoTiltX = 0;
  let torsoRotY = Math.sin(t * 1.2) * 0.15;
  let jumpY = 0;
  let lArmX = 0.2;
  let rArmX = -0.2;
  let lArmZ = 0.25;
  let rArmZ = -0.25;
  let lElbowX = -0.35;
  let rElbowX = -0.35;
  let lLegX = 0;
  let rLegX = 0;
  let lKneeX = 0.1;
  let rKneeX = 0.1;

  if (action === 'run') {
    torsoTiltX = 0.26;
    jumpY = Math.abs(Math.sin(cycle * 1.4)) * 0.22;
    lArmX = Math.sin(cycle * 1.4) * 0.95;
    rArmX = -Math.sin(cycle * 1.4) * 0.95;
    lElbowX = -0.9;
    rElbowX = -0.9;
    lLegX = -Math.sin(cycle * 1.4) * 0.85;
    rLegX = Math.sin(cycle * 1.4) * 0.85;
    lKneeX = Math.max(0.1, Math.sin(cycle * 1.4) * 0.9);
    rKneeX = Math.max(0.1, -Math.sin(cycle * 1.4) * 0.9);
  } else if (action === 'wave') {
    rArmZ = -2.45 + Math.sin(t * 8) * 0.35;
    rElbowX = -0.45;
    lArmZ = 0.25;
  } else if (action === 'jump' || action === 'celebrate') {
    jumpY = Math.abs(Math.sin(t * 4.2)) * 0.55;
    lArmZ = 2.35 + Math.sin(t * 6) * 0.2;
    rArmZ = -2.35 - Math.sin(t * 6) * 0.2;
    lLegX = 0.25;
    rLegX = -0.25;
  } else if (action === 'think') {
    torsoTiltX = -0.06;
    rArmX = -1.25;
    rElbowX = -1.35;
    actor.headGroup.rotation.z = Math.sin(t * 1.5) * 0.12;
  } else if (action === 'point' || action === 'present') {
    rArmX = -1.15;
    rArmZ = -0.35 + Math.sin(t * 3) * 0.1;
    lArmX = -0.35;
    torsoRotY = 0.2 + Math.sin(t * 1.5) * 0.15;
  } else if (action === 'build') {
    torsoTiltX = 0.18;
    rArmX = -0.8 + Math.sin(t * 7) * 0.45;
    lArmX = -0.6 - Math.sin(t * 7) * 0.3;
  }

  actor.root.position.set(
    style === 'stickman' && action === 'run' ? -1.4 + sceneProgress * 2.0 : -1.05,
    0,
    0.25
  );
  actor.torsoGroup.position.y = 1.25 + jumpY;
  actor.torsoGroup.rotation.set(torsoTiltX, torsoRotY, 0);
  actor.headGroup.rotation.x = Math.sin(t * 2.1) * 0.08;

  actor.leftShoulder.rotation.set(lArmX, 0, lArmZ);
  actor.leftElbow.rotation.set(lElbowX, 0, 0);
  actor.rightShoulder.rotation.set(rArmX, 0, rArmZ);
  actor.rightElbow.rotation.set(rElbowX, 0, 0);
  actor.leftHip.rotation.set(lLegX, 0, 0);
  actor.leftKnee.rotation.set(lKneeX, 0, 0);
  actor.rightHip.rotation.set(rLegX, 0, 0);
  actor.rightKnee.rotation.set(rKneeX, 0, 0);
}

function updateActiveProp(props: PropRigs, prop: SceneProp, t: number) {
  props.rocket.visible = prop === 'rocket';
  props.planet.visible = prop === 'planet';
  props.lightbulb.visible = prop === 'lightbulb';
  props.chart.visible = prop === 'chart';
  props.cameraProp.visible = prop === 'camera';
  props.mic.visible = prop === 'mic';
  props.clock.visible = prop === 'clock';

  props.container.position.set(1.25, 1.55 + Math.sin(t * 2.1) * 0.14, 0.25);
  props.container.rotation.y = t * 0.55;

  if (prop === 'rocket') {
    props.rocket.rotation.z = -0.18 + Math.sin(t * 2) * 0.06;
    props.rocketFlame.scale.set(1, 0.8 + Math.sin(t * 28) * 0.35, 1);
  } else if (prop === 'planet') {
    props.planetMoonA.position.set(Math.cos(t * 1.7) * 1.4, Math.sin(t * 1.2) * 0.3, Math.sin(t * 1.7) * 1.4);
    props.planetMoonB.position.set(Math.cos(-t * 2.4) * 1.05, 0.35, Math.sin(-t * 2.4) * 1.05);
  } else if (prop === 'lightbulb') {
    props.bulbFilament.emissiveIntensity = 1.8 + Math.sin(t * 5) * 0.7;
  } else if (prop === 'chart') {
    const heights = [0.45, 0.72, 0.58, 1.18];
    props.chartBars.forEach((bar, i) => {
      const h = heights[i] * (0.75 + 0.25 * Math.sin(t * 2.3 + i));
      bar.scale.y = h;
      bar.position.y = -0.68 + h * 0.5;
    });
  } else if (prop === 'camera') {
    props.cameraReelA.rotation.z = -t * 3.5;
    props.cameraReelB.rotation.z = -t * 3.5;
  } else if (prop === 'clock') {
    props.clockMinute.rotation.z = -t * 1.8;
    props.clockHour.rotation.z = -t * 0.35;
    props.clockGear.rotation.z = t * 0.7;
  }
}

export function renderThreeFrame(
  width: number,
  height: number,
  style: VideoStyle,
  sceneSpec: SceneSpec,
  timeSec: number,
  sceneProgress: number
): HTMLCanvasElement | null {
  const engine = getOrCreateEngine(width, height);
  if (!engine) return null;

  const isStickman = style === 'stickman';
  const isRealistic = style === 'realistic';
  const isAnimated = style === 'animated';

  // Palette synchronization
  _colorA.set(isStickman ? '#f4efe6' : sceneSpec.palette.bgTop || '#09090b');
  _colorB.set(isStickman ? '#e7dfd0' : sceneSpec.palette.bgBottom || '#18181b');
  _colorAccent.set(sceneSpec.palette.accent || '#f59e0b');

  engine.scene.background = _colorA;
  engine.fog.color.copy(_colorA);
  engine.fog.density = isStickman ? 0.015 : isRealistic ? 0.052 : 0.036;

  engine.rimLight.color.copy(_colorAccent);
  engine.envTerrain.visible = !isStickman;
  engine.envGrid.visible = isStickman;
  engine.plinthGroup.visible = !isRealistic;
  (engine.envTerrain.material as THREE.MeshStandardMaterial).color.copy(_colorB);

  engine.monoliths.forEach((m, idx) => {
    m.visible = style === '3d' || style === 'motion' || isRealistic;
    m.position.y = 1.4 + Math.sin(timeSec * 0.8 + idx) * 0.25;
  });

  // Actor visibility & material tint
  engine.actor.root.visible = style !== 'motion';
  engine.actor.bodyMat.color.set(isStickman ? 0x18181b : 0xf4f4f5);
  engine.actor.accentMat.color.copy(_colorAccent);

  animateActor3D(engine.actor, sceneSpec.action, timeSec, sceneProgress, style);
  updateActiveProp(engine.props, sceneSpec.prop, timeSec);

  // Update instanced particle field (zero GC)
  for (let i = 0; i < engine.particleCount; i++) {
    const angle = (i / engine.particleCount) * Math.PI * 2 + timeSec * 0.18;
    const radius = 3.2 + (i % 5) * 1.4;
    const y = 0.6 + ((i * 0.37 + timeSec * 0.45) % 4.5);
    _pos.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius - 1.5);
    _euler.set(timeSec + i, timeSec * 0.6 + i, 0);
    _quat.setFromEuler(_euler);
    const s = 0.55 + (i % 4) * 0.25;
    _scale.set(s, s, s);
    _mat4.compose(_pos, _quat, _scale);
    engine.particles.setMatrixAt(i, _mat4);
  }
  engine.particles.instanceMatrix.needsUpdate = true;
  (engine.particles.material as THREE.MeshStandardMaterial).color.copy(_colorAccent);
  (engine.particles.material as THREE.MeshStandardMaterial).emissive.copy(_colorAccent);

  // Smooth cinematic camera choreography
  let camX = Math.sin(timeSec * 0.45) * 0.55;
  let camY = 2.45 + Math.sin(timeSec * 0.35) * 0.2;
  let camZ = 6.9;

  if (sceneSpec.cameraMotion === 'zoom-in') {
    camZ = 7.4 - sceneProgress * 1.6;
  } else if (sceneSpec.cameraMotion === 'zoom-out') {
    camZ = 5.8 + sceneProgress * 1.6;
  } else if (sceneSpec.cameraMotion === 'pan-left') {
    camX = 1.2 - sceneProgress * 2.4;
  } else if (sceneSpec.cameraMotion === 'pan-right') {
    camX = -1.2 + sceneProgress * 2.4;
  }

  if (isAnimated) {
    camY += 0.25;
  }

  engine.camera.position.set(camX, camY, camZ);
  engine.camera.lookAt(0, 1.35, 0);

  engine.renderer.render(engine.scene, engine.camera);
  return engine.canvas;
}
