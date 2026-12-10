import * as THREE from 'three';
import { GLOW_ALPHA, glowBlending } from './bodies';

/* ----------------------------------------------------- shared materials -- */

function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void, srgb = true) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** Solar-array cells: dark blue cells, silver gaps and busbars. */
function solarCellTexture(cols = 6, rows = 4) {
  return canvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#8c96a6';
    ctx.fillRect(0, 0, s, s);
    const cw = s / cols, ch = s / rows, gap = 5;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const g = ctx.createLinearGradient(x * cw, y * ch, (x + 1) * cw, (y + 1) * ch);
        const tint = 22 + ((x * 7 + y * 13) % 5) * 3;
        g.addColorStop(0, `rgb(${tint - 8}, ${tint + 6}, ${tint + 52})`);
        g.addColorStop(1, `rgb(${tint - 14}, ${tint - 2}, ${tint + 34})`);
        ctx.fillStyle = g;
        ctx.fillRect(x * cw + gap, y * ch + gap, cw - gap * 2, ch - gap * 2);
        ctx.fillStyle = 'rgba(190, 200, 215, .35)';
        for (let b = 1; b < 4; b++) ctx.fillRect(x * cw + (cw * b) / 4, y * ch + gap, 1.5, ch - gap * 2);
      }
    }
  });
}

/** Crinkled multi-layer insulation, used as a bump and roughness map. */
function foilTexture() {
  return canvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      let seed = 7;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 260; i++) {
        const x = rand() * s, y = rand() * s, w = 8 + rand() * 46, h = 3 + rand() * 16;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rand() * Math.PI);
        const v = Math.floor(70 + rand() * 120);
        ctx.fillStyle = `rgba(${v}, ${v}, ${v}, .55)`;
        ctx.beginPath();
        ctx.moveTo(-w / 2, 0);
        ctx.lineTo(0, -h / 2);
        ctx.lineTo(w / 2, 0);
        ctx.lineTo(0, h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    },
    false,
  );
}

export function createMaterials() {
  const foil = foilTexture();
  const cells = solarCellTexture();
  return {
    gold: new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.34, bumpMap: foil, bumpScale: 1.4, roughnessMap: foil }),
    silver: new THREE.MeshStandardMaterial({ color: 0xc8ccd3, metalness: 1, roughness: 0.3, bumpMap: foil, bumpScale: 1.2, roughnessMap: foil }),
    white: new THREE.MeshStandardMaterial({ color: 0xe8ebef, metalness: 0.05, roughness: 0.55 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x23272e, metalness: 0.55, roughness: 0.45 }),
    black: new THREE.MeshStandardMaterial({ color: 0x050608, metalness: 0.2, roughness: 0.25 }),
    cells: new THREE.MeshStandardMaterial({ map: cells, color: 0xffffff, metalness: 0.55, roughness: 0.28 }),
    panelBack: new THREE.MeshStandardMaterial({ color: 0x9aa1ab, metalness: 0.4, roughness: 0.6 }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.15, roughness: 0.4 }),
    carbon: new THREE.MeshStandardMaterial({ color: 0x1c1f24, metalness: 0.3, roughness: 0.5 }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;

/* ------------------------------------------------------------- helpers -- */

function box(w: number, h: number, d: number, material: THREE.Material | THREE.Material[]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}

/** A cylinder whose axis runs along +Z. */
function tube(radius: number, length: number, material: THREE.Material, radiusTop = radius, segments = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radius, length, segments), material);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

/** A solar panel lying in the XY plane, cells on +Z. */
function solarPanel(w: number, h: number, m: Materials, repeat = [1, 1]) {
  const cells = m.cells.clone();
  cells.map = m.cells.map!.clone();
  cells.map.repeat.set(repeat[0], repeat[1]);
  cells.map.needsUpdate = true;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z
  return box(w, h, 0.025, [m.dark, m.dark, m.dark, m.dark, cells, m.panelBack]);
}

/** Parabolic dish opening toward +Z. */
function dish(radius: number, depth: number, material: THREE.Material) {
  const points: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const r = (i / 16) * radius;
    points.push(new THREE.Vector2(r, (r * r * depth) / (radius * radius)));
  }
  const geometry = new THREE.LatheGeometry(points, 40);
  geometry.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  (mesh.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  return mesh;
}

/** Invisible, generous sphere used for hover and click picking. */
export function hitArea(radius: number) {
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
}

/** Soft cone of light (instrument field of view), apex at the origin, opening toward -Y. */
export function beam(length: number, radius: number, color: THREE.ColorRepresentation, strength = 0.16) {
  const geometry = new THREE.ConeGeometry(radius, length, 48, 1, true);
  geometry.translate(0, -length / 2, 0); // apex (top of the default cone) at the origin, base at -length
  const material = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, strength: { value: strength }, time: { value: 0 }, length: { value: length } },
    vertexShader: /* glsl */ `
      varying float vAlong;
      varying vec3 vNormalV;
      varying vec3 vPosV;
      uniform float length;
      void main() {
        vAlong = -position.y / length;
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vPosV = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float strength, time;
      varying float vAlong;
      varying vec3 vNormalV;
      varying vec3 vPosV;
      void main() {
        float edge = 1.0 - abs(dot(normalize(vNormalV), normalize(-vPosV)));
        float fade = smoothstep(0.0, 0.08, vAlong) * (1.0 - smoothstep(0.75, 1.0, vAlong));
        float scan = 0.75 + 0.25 * sin(vAlong * 40.0 - time * 3.0);
        gl_FragColor = vec4(color * strength * fade * scan * (0.35 + edge), 1.0);
        #include <colorspace_fragment>
        ${GLOW_ALPHA}
      }
    `,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  glowBlending(material);
  const mesh = new THREE.Mesh(geometry, material);
  return { mesh, material };
}

/* ----------------------------------------------------------------- SDO -- */

/**
 * Solar Dynamics Observatory. Local +Z points at the Sun (instrument boresight),
 * solar arrays face the Sun, high-gain antennas hang off the bus on booms.
 */
export function createSDO(m: Materials) {
  const sdo = new THREE.Group();

  // Propulsion module / bus
  const bus = box(0.95, 0.95, 0.85, [m.gold, m.gold, m.gold, m.gold, m.silver, m.gold]);
  sdo.add(bus);
  const ring = tube(0.36, 0.12, m.silver);
  ring.position.z = -0.48;
  sdo.add(ring);

  // Instrument module with the AIA telescopes, HMI and EVE pointing at the Sun
  const deck = box(1.08, 1.08, 0.1, m.white);
  deck.position.z = 0.48;
  sdo.add(deck);
  const aia: [number, number][] = [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]];
  for (const [x, y] of aia) {
    const t = tube(0.12, 0.62, m.white);
    t.position.set(x, y, 0.84);
    sdo.add(t);
    const cap = tube(0.095, 0.02, m.black);
    cap.position.set(x, y, 1.16);
    sdo.add(cap);
  }
  const hmi = box(0.34, 0.22, 0.5, m.silver);
  hmi.position.set(0, 0, 0.78);
  sdo.add(hmi);
  const eve = box(0.22, 0.2, 0.3, m.gold);
  eve.position.set(0, 0.42, 0.68);
  sdo.add(eve);

  // Two solar-array wings, each made of two panels with a slight dihedral
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    const yoke = box(0.32, 0.04, 0.04, m.dark);
    yoke.position.x = side * 0.62;
    wing.add(yoke);
    for (const row of [-1, 1]) {
      const panel = solarPanel(1.05, 0.72, m, [1.4, 1]);
      panel.position.set(side * 1.3, row * 0.38, 0.05);
      panel.rotation.x = row * 0.12;
      wing.add(panel);
    }
    wing.rotation.y = side * -0.32;
    wing.position.z = 0.18;
    sdo.add(wing);
  }

  // High-gain antennas on booms, dishes looking back toward Earth (-Z)
  for (const side of [-1, 1]) {
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), m.dark);
    boom.position.set(side * 0.22, side * -0.7, -0.2);
    boom.rotation.z = side * 0.35;
    sdo.add(boom);
    const antenna = dish(0.3, 0.12, m.white.clone());
    antenna.position.set(side * 0.38, side * -1.14, -0.32);
    antenna.rotation.y = Math.PI;
    sdo.add(antenna);
    const feed = tube(0.02, 0.18, m.dark);
    feed.position.set(side * 0.38, side * -1.14, -0.42);
    sdo.add(feed);
  }

  sdo.add(hitArea(1.9));
  return sdo;
}

/* --------------------------------------------------------------- CHIME -- */

/**
 * Copernicus CHIME (artist's approximation): box bus wrapped in MLI, the
 * hyperspectral imager on the nadir face (local -Y) and one deployable solar wing.
 */
export function createCHIME(m: Materials) {
  const sat = new THREE.Group();

  const bus = box(0.95, 1.15, 0.95, [m.silver, m.gold, m.gold, m.silver, m.gold, m.gold]);
  sat.add(bus);
  const radiator = box(0.02, 0.9, 0.75, m.white);
  radiator.position.x = -0.49;
  sat.add(radiator);

  // Hyperspectral imager
  const instrument = box(0.72, 0.42, 0.72, m.silver);
  instrument.position.y = -0.78;
  sat.add(instrument);
  const baffle = box(0.5, 0.22, 0.24, m.black);
  baffle.position.set(0, -1.02, 0.05);
  sat.add(baffle);
  const slit = box(0.42, 0.01, 0.06, new THREE.MeshBasicMaterial({ color: 0x64ffda }));
  slit.position.set(0, -1.135, 0.05);
  sat.add(slit);

  // Star trackers and an X-band antenna
  for (const x of [-0.25, 0.05]) {
    const tracker = tube(0.07, 0.18, m.dark, 0.09);
    tracker.position.set(x, 0.62, -0.38);
    tracker.rotation.set(-0.6, 0, 0);
    sat.add(tracker);
  }
  const xband = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.2, 16), m.white);
  xband.position.set(0.3, -0.66, -0.4);
  sat.add(xband);

  // Solar wing: yoke + three hinged panels
  const wing = new THREE.Group();
  const yoke = box(0.5, 0.04, 0.04, m.dark);
  yoke.position.x = 0.72;
  wing.add(yoke);
  for (let i = 0; i < 3; i++) {
    const panel = solarPanel(0.92, 0.7, m, [1.2, 1]);
    panel.position.x = 1.45 + i * 0.95;
    wing.add(panel);
  }
  wing.position.y = 0.18;
  wing.rotation.x = -0.25;
  sat.add(wing);

  sat.add(hitArea(1.6));
  return sat;
}

/* ------------------------------------------------------------ GRACE-FO -- */

/** One GRACE-FO spacecraft: a long trapezoidal prism, flying along local +X, zenith +Y. */
function createGRACESatellite(m: Materials) {
  const sat = new THREE.Group();
  const L = 1.55, bottom = 0.95, top = 0.42, h = 0.36;

  const shape = new THREE.Shape();
  shape.moveTo(-bottom / 2, 0);
  shape.lineTo(bottom / 2, 0);
  shape.lineTo(top / 2, h);
  shape.lineTo(-top / 2, h);
  shape.closePath();

  // Ends (trapezoids), facing ±X
  const endGeometry = new THREE.ShapeGeometry(shape);
  for (const side of [-1, 1]) {
    const material = (side > 0 ? m.silver : m.gold).clone();
    material.side = THREE.DoubleSide;
    const end = new THREE.Mesh(endGeometry, material);
    end.rotation.y = side * Math.PI / 2;
    end.position.x = (side * L) / 2;
    sat.add(end);
  }

  // Bottom
  const bottomPlate = box(L, 0.02, bottom, m.silver);
  bottomPlate.position.y = 0.01;
  sat.add(bottomPlate);

  // Top and slanted sides covered in solar cells
  const topPanel = solarPanel(L, top, m, [2.4, 0.7]);
  topPanel.rotation.x = -Math.PI / 2;
  topPanel.position.y = h;
  sat.add(topPanel);
  const slant = Math.hypot((bottom - top) / 2, h);
  const angle = Math.atan2(h, (bottom - top) / 2);
  for (const side of [-1, 1]) {
    const panel = solarPanel(L, slant, m, [2.4, 1]);
    panel.position.set(0, h / 2, (side * (bottom + top)) / 4);
    panel.rotation.x = side > 0 ? -(Math.PI / 2 - angle) : Math.PI + (Math.PI / 2 - angle);
    sat.add(panel);
  }

  // Ranging horn on the leading face
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.14, 20), m.gold);
  horn.rotation.z = -Math.PI / 2;
  horn.position.set(L / 2 + 0.07, h * 0.45, 0);
  sat.add(horn);
  const boom = box(0.5, 0.02, 0.02, m.dark);
  boom.position.set(-L / 2 - 0.25, h * 0.5, 0);
  sat.add(boom);

  sat.add(hitArea(1.05));
  return sat;
}

/** The GRACE-FO pair, ~220 km apart, joined by the microwave/laser ranging link. */
export function createGRACEPair(m: Materials) {
  const leader = createGRACESatellite(m);
  const follower = createGRACESatellite(m);
  leader.rotation.y = Math.PI; // ranging horns face each other

  const linkMaterial = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float time;
      varying vec2 vUv;
      void main() {
        float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float pulses = pow(0.5 + 0.5 * sin(vUv.y * 46.0 - time * 5.0), 6.0);
        float ends = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
        vec3 col = vec3(0.39, 1.0, 0.85) * (0.18 + 0.9 * pulses) * pow(across, 2.0) * ends;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        ${GLOW_ALPHA}
      }
    `,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  glowBlending(linkMaterial);
  const link = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8, 1, true), linkMaterial);

  const group = new THREE.Group();
  group.add(leader, follower, link);

  return {
    group,
    leader,
    follower,
    /** Place both satellites and stretch the link between their horns. */
    place(a: THREE.Vector3, b: THREE.Vector3, zenith: THREE.Vector3) {
      const along = b.clone().sub(a).normalize();
      const basis = new THREE.Matrix4();
      const z = new THREE.Vector3().crossVectors(along, zenith).normalize();
      const y = new THREE.Vector3().crossVectors(z, along).normalize();
      basis.makeBasis(along, y, z);
      follower.position.copy(a);
      follower.quaternion.setFromRotationMatrix(basis);
      leader.position.copy(b);
      leader.quaternion.setFromRotationMatrix(basis).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));

      const k = follower.scale.x; // horn sits ~0.85 units ahead of each satellite's centre
      const hornOffset = y.clone().multiplyScalar(0.16 * k);
      const start = a.clone().add(along.clone().multiplyScalar(0.86 * k)).add(hornOffset);
      const end = b.clone().sub(along.clone().multiplyScalar(0.86 * k)).add(hornOffset);
      link.position.copy(start).add(end).multiplyScalar(0.5);
      link.scale.set(1, start.distanceTo(end), 1);
      link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
    },
    update(time: number) {
      linkMaterial.uniforms.time.value = time;
    },
  };
}

/* --------------------------------------------------------------- drone -- */

/** Survey quadcopter with a downward camera gimbal (local -Y). */
export function createDrone(m: Materials) {
  const drone = new THREE.Group();

  const body = box(0.42, 0.12, 0.3, m.plastic);
  drone.add(body);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m.plastic);
  shell.scale.set(1.2, 0.55, 0.9);
  shell.position.y = 0.05;
  drone.add(shell);
  const battery = box(0.22, 0.05, 0.16, m.carbon);
  battery.position.y = 0.1;
  drone.add(battery);

  const rotors: THREE.Object3D[] = [];
  const blur = new THREE.MeshBasicMaterial({ color: 0xcfe7ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const arm = box(0.42, 0.035, 0.04, m.carbon);
    arm.position.set(x * 0.2, 0.02, z * 0.15);
    arm.rotation.y = Math.atan2(-z * 0.3, x * 0.4);
    drone.add(arm);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.07, 16), m.dark);
    motor.position.set(x * 0.37, 0.05, z * 0.28);
    drone.add(motor);

    const rotor = new THREE.Group();
    rotor.position.set(x * 0.37, 0.095, z * 0.28);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), blur);
    disc.rotation.x = -Math.PI / 2;
    rotor.add(disc);
    for (const a of [0, Math.PI]) {
      const blade = box(0.16, 0.006, 0.03, m.carbon);
      blade.position.x = Math.cos(a) * 0.08;
      blade.rotation.y = a;
      rotor.add(blade);
    }
    rotors.push(rotor);
    drone.add(rotor);
  }

  // Legs
  for (const z of [-1, 1]) {
    const leg = box(0.03, 0.12, 0.02, m.carbon);
    leg.position.set(0, -0.1, z * 0.12);
    drone.add(leg);
    const skid = box(0.36, 0.015, 0.02, m.carbon);
    skid.position.set(0, -0.16, z * 0.12);
    drone.add(skid);
  }

  // Camera gimbal and lens
  const gimbal = new THREE.Mesh(new THREE.SphereGeometry(0.065, 20, 14), m.dark);
  gimbal.position.y = -0.1;
  drone.add(gimbal);
  const lens = tube(0.03, 0.04, m.black);
  lens.rotation.x = 0;
  lens.position.y = -0.16;
  drone.add(lens);

  drone.add(hitArea(0.75));
  return {
    group: drone,
    update(delta: number) {
      for (const [i, rotor] of rotors.entries()) rotor.rotation.y += delta * (i % 2 ? -38 : 38);
    },
  };
}
