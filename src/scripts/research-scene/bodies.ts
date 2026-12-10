import * as THREE from 'three';

/**
 * Glows are drawn as premultiplied colour whose alpha is its brightest channel,
 * so on the transparent canvas they composite over the page like light (a
 * "screen"-style blend) instead of painting a dark or washed-out box.
 */
export function glowBlending(material: THREE.Material) {
  material.transparent = true;
  material.depthWrite = false;
  material.premultipliedAlpha = true;
  material.blending = THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = THREE.OneFactor;
  material.blendDst = THREE.OneMinusSrcAlphaFactor;
  material.blendSrcAlpha = THREE.OneFactor;
  material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  return material;
}

/** Append after `#include <colorspace_fragment>` in glow shaders. */
export const GLOW_ALPHA = /* glsl */ `
  gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 1.0);
  gl_FragColor.a = max(max(gl_FragColor.r, gl_FragColor.g), gl_FragColor.b);
`;

const noiseGLSL = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
    return v;
  }
`;

/* ------------------------------------------------------------------ Sun -- */

/** Where the solar disk sits inside sun-aia304.jpg (uv units, measured from the crop). */
const SUN_TEX = { center: new THREE.Vector2(0.4935, 0.5), radius: 0.4355 };

export function createSun(map: THREE.Texture) {
  const diskRadius = 1; // the group is scaled to the wanted radius
  const planeSize = 5.2;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      time: { value: 0 },
      planeSize: { value: planeSize },
      texCenter: { value: SUN_TEX.center },
      texRadius: { value: SUN_TEX.radius },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float time, planeSize, texRadius;
      uniform vec2 texCenter;
      varying vec2 vUv;
      ${noiseGLSL}
      void main() {
        vec2 p = (vUv - 0.5) * planeSize;          // in solar radii
        float r = length(p);

        // Slow boiling of the surface: warp the SDO image a little with animated noise.
        vec2 warp = vec2(fbm(p * 3.0 + time * 0.06), fbm(p * 3.0 - time * 0.05 + 7.3)) - 0.5;
        vec2 t = texCenter + p * texRadius + warp * 0.0035 * smoothstep(1.08, 0.9, r);
        vec3 disk = texture2D(map, clamp(t, 0.0, 1.0)).rgb;
        disk *= 1.0 - smoothstep(1.1, 1.26, r);    // keep the prominences, drop the square edge
        float flicker = 0.9 + 0.2 * fbm(p * 6.0 + vec2(time * 0.21, -time * 0.17));
        vec3 col = disk * 1.35 * mix(1.0, flicker, step(r, 1.0));

        // Corona: soft halo plus slowly drifting streamers.
        float a = atan(p.y, p.x);
        float streamers = fbm(vec2(a * 2.6, r * 1.2 - time * 0.05)) * fbm(vec2(a * 5.0 + 3.0, time * 0.03));
        float outside = smoothstep(0.97, 1.03, r);
        float corona = exp(-(r - 1.0) * 4.2) * (0.3 + 1.2 * streamers) * outside;
        float halo = exp(-(r - 1.0) * 3.2) * 0.045 * outside;
        col += vec3(1.0, 0.3, 0.05) * corona * 0.55 + vec3(1.0, 0.38, 0.1) * halo;

        col *= 1.0 - smoothstep(0.55, 0.95, length(vUv - 0.5) * 2.0);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        ${GLOW_ALPHA}
        gl_FragColor.a = max(gl_FragColor.a, 1.0 - smoothstep(0.985, 1.005, r)); // opaque disk
      }
    `,
    toneMapped: false,
  });
  glowBlending(material);

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(planeSize * diskRadius, planeSize * diskRadius), material);
  mesh.renderOrder = -2;
  const group = new THREE.Group();
  group.add(mesh);
  return {
    group,
    update(time: number) {
      material.uniforms.time.value = time;
    },
    /** Keep the billboard facing the camera. */
    face(camera: THREE.Camera) {
      mesh.quaternion.copy(camera.quaternion);
    },
  };
}

/* ---------------------------------------------------------------- Earth -- */

export function createEarth(day: THREE.Texture, night: THREE.Texture) {
  const sunDirection = { value: new THREE.Vector3(1, 0, 0) };

  const surface = new THREE.ShaderMaterial({
    uniforms: { dayMap: { value: day }, nightMap: { value: night }, sunDirection },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vUv = uv;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D dayMap, nightMap;
      uniform vec3 sunDirection;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vPosW);
        vec3 L = normalize(sunDirection);
        float ndl = dot(N, L);

        vec3 day = texture2D(dayMap, vUv).rgb;
        vec3 nightTex = texture2D(nightMap, vUv).rgb;

        // Black Marble land is blue-ish; city lights are warm, so keep where red beats blue.
        float lights = smoothstep(0.015, 0.3, nightTex.r - nightTex.b * 0.55);
        vec3 city = vec3(1.0, 0.7, 0.36) * lights * 2.2;

        // Oceans: blue-dominant, dark pixels of the day map.
        float water = smoothstep(0.01, 0.05, day.b - day.r) * (1.0 - smoothstep(0.08, 0.2, dot(day, vec3(0.333))));
        vec3 H = normalize(L + V);
        float glint = pow(max(dot(N, H), 0.0), 70.0) * water;

        float lit = smoothstep(-0.1, 0.25, ndl);
        vec3 dayCol = day * (max(ndl, 0.0) * 1.55 + 0.02) + vec3(1.0, 0.93, 0.8) * glint * 1.4 * lit;
        vec3 nightCol = city + day * 0.012;
        vec3 col = mix(nightCol, dayCol, lit);

        // Thin atmosphere: blue rim on the day side, warm at the terminator.
        float fres = pow(1.0 - max(dot(N, V), 0.0), 2.6);
        vec3 sky = mix(vec3(1.0, 0.42, 0.16), vec3(0.3, 0.58, 1.0), smoothstep(-0.05, 0.4, ndl));
        col += sky * fres * smoothstep(-0.3, 0.35, ndl) * 1.1;
        col += vec3(0.01, 0.025, 0.06) * lit; // faint blue haze

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  // Atmosphere glow: a camera-facing disc behind the globe that falls off away from the limb,
  // brighter on the sunlit side. The globe hides the inner part.
  const atmosphere = new THREE.ShaderMaterial({
    uniforms: { sunDirection },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 sunDirection;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 4.4;               // in Earth radii (plane is 4.4 radii wide)
        float d = length(p);
        vec3 sv = normalize((viewMatrix * vec4(sunDirection, 0.0)).xyz);
        float lit = smoothstep(-0.7, 0.6, dot(p / max(d, 1e-4), sv.xy) + sv.z * 0.5);
        float glow = exp(-(d - 1.0) * 11.0) * smoothstep(0.97, 1.0, d) * 0.8;
        glow += exp(-(d - 1.0) * 3.0) * 0.07 * step(1.0, d);
        glow *= 1.0 - smoothstep(1.45, 1.9, d);  // reach exactly zero well inside the plane edge
        vec3 col = vec3(0.36, 0.63, 1.0) * glow * (0.1 + 0.75 * lit);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        ${GLOW_ALPHA}
      }
    `,
    toneMapped: false,
  });
  glowBlending(atmosphere);

  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), surface);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), atmosphere);
  halo.renderOrder = -1;

  const tilt = new THREE.Group();
  tilt.rotation.z = THREE.MathUtils.degToRad(23.4);
  tilt.add(globe);

  const group = new THREE.Group();
  group.add(tilt, halo);
  globe.rotation.y = -0.35;

  return {
    group,
    setSunDirection(dir: THREE.Vector3) {
      sunDirection.value.copy(dir).normalize();
    },
    update(delta: number) {
      globe.rotation.y += delta * 0.045;
    },
    face(camera: THREE.Camera) {
      halo.quaternion.copy(camera.quaternion);
    },
  };
}
