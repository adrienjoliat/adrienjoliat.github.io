import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ProjectId } from '../../data/research';
import { createEarth, createSun } from './bodies';
import { beam, createCHIME, createDrone, createGRACEPair, createMaterials, createSDO } from './spacecraft';

export interface SceneOptions {
  container: HTMLElement;
  canvas: HTMLCanvasElement;
  labels: Map<ProjectId, HTMLElement>;
  onSelect: (id: ProjectId) => void;
  reducedMotion: boolean;
  textures: { earthDay: string; earthNight: string; sun: string };
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Layout {
  /** World-space width and height that must stay in frame. */
  span: [number, number];
  earth: THREE.Vector3;
  earthRadius: number;
  sun: THREE.Vector3;
  sunRadius: number;
  sdo: THREE.Vector3;
  chime: THREE.Vector3;
  graceRadius: number;
  drone: THREE.Vector3;
  craftScale: number;
}

const WIDE: Layout = {
  span: [31, 13],
  earth: v(-10.4, -0.9, 0),
  earthRadius: 3.3,
  sun: v(12.6, 0.6, -6),
  sunRadius: 4.6,
  sdo: v(3.7, 1.0, 2.0),
  chime: v(-5.6, 2.3, 1.2),
  graceRadius: 4.7,
  drone: v(-8.5, -2.1, 4.1),
  craftScale: 1,
};

const COMPACT: Layout = {
  span: [21, 15],
  earth: v(-6.3, -2.2, 0),
  earthRadius: 2.8,
  sun: v(7.4, 3.6, -6),
  sunRadius: 3.6,
  sdo: v(2.0, 3.3, 1.6),
  chime: v(-2.1, 0.6, 1.2),
  graceRadius: 4.3,
  drone: v(-4.7, -3.6, 3.4),
  craftScale: 0.78,
};

/** Where each label is anchored, relative to its spacecraft (world units, before craftScale). */
const LABEL_OFFSET: Record<ProjectId, THREE.Vector3> = {
  coronal: v(0, 1.75, 0),
  chime: v(0.6, 0.15, 0),
  thesis: v(0, 0.75, 0),
  hyperbolic: v(0.95, -0.4, 0),
};

export async function createResearchScene(options: SceneOptions) {
  const { container, canvas, labels, onSelect, reducedMotion } = options;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 2, 0.1, 200);

  /* --- textures --------------------------------------------------------- */
  const loader = new THREE.TextureLoader();
  const [earthDay, earthNight, sunMap] = await Promise.all(
    [options.textures.earthDay, options.textures.earthNight, options.textures.sun].map((url) => loader.loadAsync(url)),
  );
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const texture of [earthDay, earthNight, sunMap]) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
  }

  /* --- bodies and spacecraft ------------------------------------------- */
  const earth = createEarth(earthDay, earthNight);
  const sun = createSun(sunMap);
  scene.add(earth.group, sun.group);

  const materials = createMaterials();
  const sdo = createSDO(materials);
  const chime = createCHIME(materials);
  const grace = createGRACEPair(materials);
  const drone = createDrone(materials);
  sdo.userData.project = 'coronal';
  chime.userData.project = 'chime';
  grace.group.userData.project = 'thesis';
  drone.group.userData.project = 'hyperbolic';
  const crafts: Record<ProjectId, THREE.Object3D> = {
    coronal: sdo,
    chime,
    thesis: grace.group,
    hyperbolic: drone.group,
  };
  scene.add(sdo, chime, grace.group, drone.group);

  const chimeBeam = beam(1, 1, 0x64ffda, 0.2);
  const droneBeam = beam(1, 1, 0x64ffda, 0.26);
  scene.add(chimeBeam.mesh, droneBeam.mesh);

  const orbitMaterial = new THREE.LineBasicMaterial({ color: 0x72b7ff, transparent: true, opacity: 0.16, depthWrite: false });
  const graceOrbit = new THREE.LineLoop(new THREE.BufferGeometry(), orbitMaterial);
  const chimeOrbit = new THREE.LineLoop(new THREE.BufferGeometry(), orbitMaterial.clone());
  (chimeOrbit.material as THREE.LineBasicMaterial).color.set(0x64ffda);
  scene.add(graceOrbit, chimeOrbit);

  /* --- light ------------------------------------------------------------- */
  const sunlight = new THREE.DirectionalLight(0xfff2e2, 3.4);
  scene.add(sunlight, sunlight.target);
  scene.add(new THREE.HemisphereLight(0x9cc2ff, 0x0a0d16, 0.35));

  /* --- layout -------------------------------------------------------------- */
  let layout = WIDE;
  const graceOffsets: [THREE.Vector3, THREE.Vector3] = [v(0, 0, 0), v(0, 0, 0)];

  function ringPoints(center: THREE.Vector3, radius: number, a: THREE.Vector3, b: THREE.Vector3, count = 160) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2;
      points.push(center.clone().add(a.clone().multiplyScalar(Math.cos(t) * radius)).add(b.clone().multiplyScalar(Math.sin(t) * radius)));
    }
    return points;
  }

  function placeBeam(target: ReturnType<typeof beam>, from: THREE.Vector3, radius: number) {
    const toEarth = layout.earth.clone().sub(from);
    const length = Math.max(0.2, toEarth.length() - layout.earthRadius * 0.98);
    target.mesh.position.copy(from);
    target.mesh.scale.set(radius, length, radius);
    target.mesh.quaternion.setFromUnitVectors(v(0, -1, 0), toEarth.normalize());
    target.material.uniforms.length.value = 1;
  }

  function applyLayout(next: Layout) {
    layout = next;
    const s = next.craftScale;

    earth.group.position.copy(next.earth);
    earth.group.scale.setScalar(next.earthRadius);
    sun.group.position.copy(next.sun);
    sun.group.scale.setScalar(next.sunRadius);

    // Light from the Sun's side, turned toward the viewer so most of the visible disk is in daylight.
    const sunDir = next.sun.clone().sub(next.earth).normalize().add(v(0, 0.12, 0.95)).normalize();
    earth.setSunDirection(sunDir);
    sunlight.position.copy(next.earth).add(sunDir.clone().multiplyScalar(30));
    sunlight.target.position.copy(next.earth);

    // SDO: instruments toward the Sun, turned partly to the viewer so the arrays read.
    sdo.position.copy(next.sdo);
    sdo.scale.setScalar(0.78 * s);
    sdo.lookAt(next.sun.clone().add(v(0, 2, 30)));

    // CHIME: nadir face toward Earth, wing turned toward the Sun and the viewer.
    chime.position.copy(next.chime);
    chime.scale.setScalar(0.5 * s);
    const chimeNadir = next.earth.clone().sub(next.chime).normalize();
    // Zenith up, wing (local +X) across the line of sight so the array is seen face-on.
    const chimeUp = chimeNadir.clone().negate();
    const chimeWing = new THREE.Vector3().crossVectors(chimeUp, v(0, 0, 1)).normalize();
    const chimeFront = new THREE.Vector3().crossVectors(chimeWing, chimeUp).normalize();
    chime.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(chimeWing, chimeUp, chimeFront));
    placeBeam(chimeBeam, next.chime.clone().add(chimeNadir.clone().multiplyScalar(0.58 * s)), 0.55 * s);
    const chimeRadius = next.chime.distanceTo(next.earth);
    const chimeA = next.chime.clone().sub(next.earth).normalize();
    const chimeB = v(-0.35, 1, -0.9).sub(chimeA.clone().multiplyScalar(chimeA.dot(v(-0.35, 1, -0.9)))).normalize();
    chimeOrbit.geometry.setFromPoints(ringPoints(next.earth, chimeRadius, chimeA, chimeB));

    // GRACE-FO: polar orbit, the pair straddling the North Pole.
    const up = v(0, 1, 0);
    const across = v(-0.95, 0, 0.3).normalize();
    const r = next.graceRadius;
    const at = (t: number) => next.earth.clone().add(up.clone().multiplyScalar(Math.cos(t) * r)).add(across.clone().multiplyScalar(Math.sin(t) * r));
    graceOffsets[0] = at(0.36);
    graceOffsets[1] = at(-0.3);
    grace.leader.scale.setScalar(0.72 * s);
    grace.follower.scale.setScalar(0.72 * s);
    grace.place(graceOffsets[0], graceOffsets[1], up.clone().add(v(0, 0, 0.9)).normalize());
    graceOrbit.geometry.setFromPoints(ringPoints(next.earth, r, up, across));

    // Survey drone hovering over the day side, camera pointing down at the surface.
    drone.group.position.copy(next.drone);
    drone.group.scale.setScalar(1.7 * s);
    const droneDown = next.earth.clone().sub(next.drone).normalize();
    // Three-quarter view from above so the four rotors read; the camera beam still points at Earth.
    const droneUp = v(0, 1, 0.75).normalize();
    const droneSide = v(1, 0, 0);
    drone.group.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(droneSide, droneUp, new THREE.Vector3().crossVectors(droneSide, droneUp)),
    );
    drone.group.rotateY(0.55);
    placeBeam(droneBeam, next.drone.clone().add(droneDown.clone().multiplyScalar(0.3 * s)), 0.6 * s);
  }

  /** The point each label follows: midpoint of the GRACE pair, otherwise the craft itself. */
  function anchorOf(id: ProjectId) {
    const base = id === 'thesis' ? graceOffsets[0].clone().add(graceOffsets[1]).multiplyScalar(0.5) : crafts[id].position.clone();
    return base.add(LABEL_OFFSET[id].clone().multiplyScalar(layout.craftScale));
  }

  /* --- sizing -------------------------------------------------------------- */
  let width = 0;
  let height = 0;
  const cameraBase = v(0, 0, 30);
  const lookTarget = v(0, 0, 0);

  function resize() {
    const rect = container.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;

    const next = width < 760 ? COMPACT : WIDE;
    if (next !== layout || !earth.group.position.lengthSq()) applyLayout(next);

    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(next.span[0] / 2 / (tan * camera.aspect), next.span[1] / 2 / tan);
    cameraBase.set(0, 0, distance);
    lookTarget.set(0, next === COMPACT ? 0 : 0.3, 0);
    camera.updateProjectionMatrix();
    container.dataset.layout = next === COMPACT ? 'compact' : 'wide';
  }

  /* --- labels ---------------------------------------------------------------- */
  const projected = new THREE.Vector3();
  function updateLabels() {
    for (const [id, element] of labels) {
      projected.copy(anchorOf(id)).project(camera);
      const x = ((projected.x + 1) / 2) * width;
      const y = ((1 - projected.y) / 2) * height;
      element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  }

  /* --- picking ---------------------------------------------------------------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const parallax = new THREE.Vector2();
  const parallaxTarget = new THREE.Vector2();
  let hovered: ProjectId | null = null;

  function projectAt(event: PointerEvent): ProjectId | null {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(Object.values(crafts), true)[0];
    let object: THREE.Object3D | null = hit?.object ?? null;
    while (object && !object.userData.project) object = object.parent;
    return (object?.userData.project as ProjectId) ?? null;
  }

  function setHovered(id: ProjectId | null) {
    if (id === hovered) return;
    if (hovered) labels.get(hovered)?.classList.remove('is-active');
    hovered = id;
    if (id) labels.get(id)?.classList.add('is-active');
    canvas.style.cursor = id ? 'pointer' : '';
    if (reducedMotion) render();
  }

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    parallaxTarget.set((event.clientX - rect.left) / rect.width - 0.5, (event.clientY - rect.top) / rect.height - 0.5);
    if (event.pointerType === 'mouse') setHovered(projectAt(event));
  });
  canvas.addEventListener('pointerleave', () => {
    parallaxTarget.set(0, 0);
    setHovered(null);
  });
  canvas.addEventListener('click', (event) => {
    const id = projectAt(event as PointerEvent);
    if (id) onSelect(id);
  });
  for (const [id, element] of labels) {
    element.addEventListener('pointerenter', () => setHovered(id));
    element.addEventListener('pointerleave', () => setHovered(null));
  }

  /* --- render loop ------------------------------------------------------------ */
  const timer = new THREE.Timer();
  let elapsed = 0;
  let running = false;
  let frame = 0;
  const scales: Record<ProjectId, number> = { coronal: 1, chime: 1, thesis: 1, hyperbolic: 1 };

  function render() {
    camera.position.set(cameraBase.x + parallax.x * 1.4, cameraBase.y - parallax.y * 0.8, cameraBase.z);
    camera.lookAt(lookTarget);
    sun.face(camera);
    earth.face(camera);
    updateLabels();
    renderer.render(scene, camera);
  }

  function tick() {
    if (!running) return;
    frame = requestAnimationFrame(tick);
    timer.update();
    const delta = Math.min(timer.getDelta(), 0.05);
    elapsed += delta;

    earth.update(delta);
    sun.update(elapsed);
    grace.update(elapsed);
    drone.update(delta);
    chimeBeam.material.uniforms.time.value = elapsed;
    droneBeam.material.uniforms.time.value = elapsed;

    // Gentle station-keeping drift
    const s = layout.craftScale;
    sdo.position.y = layout.sdo.y + Math.sin(elapsed * 0.5) * 0.08 * s;
    chime.position.y = layout.chime.y + Math.sin(elapsed * 0.42 + 1.3) * 0.06 * s;
    drone.group.position.y = layout.drone.y + Math.sin(elapsed * 1.3) * 0.05 * s;

    // Hover emphasis
    for (const id of Object.keys(crafts) as ProjectId[]) {
      const target = hovered === id ? 1.12 : 1;
      scales[id] += (target - scales[id]) * Math.min(1, delta * 10);
    }
    sdo.scale.setScalar(0.78 * s * scales.coronal);
    chime.scale.setScalar(0.5 * s * scales.chime);
    drone.group.scale.setScalar(1.7 * s * scales.hyperbolic);
    grace.leader.scale.setScalar(0.72 * s * scales.thesis);
    grace.follower.scale.setScalar(0.72 * s * scales.thesis);

    parallax.lerp(parallaxTarget, Math.min(1, delta * 2.5));
    render();
  }

  function start() {
    if (running || reducedMotion) return;
    running = true;
    timer.update();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(frame);
  }

  const resizeObserver = new ResizeObserver(() => {
    resize();
    render();
  });
  resizeObserver.observe(container);
  resize();
  // Compile shaders and upload textures before the first visible frame.
  renderer.compile(scene, camera);
  render();

  if (import.meta.env.DEV) {
    // Handy for tuning poses from the browser console during development.
    (window as unknown as Record<string, unknown>).__researchScene = { scene, camera, crafts, renderer, render, applyLayout: () => applyLayout(layout) };
  }

  return { start, stop, render };
}
