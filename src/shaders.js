// 深渊行会 · 程序化着色器材质库（Three.js r160 / WebGL2）
// 全部纹理由 GLSL 噪声实时生成：石砖、砖缝、水洼、熔岩、水晶、火焰、法阵、传送门、粒子。
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// ---------- 通用 GLSL 噪声（Dave Hoskins 无 sin 哈希，跨平台稳定） ----------
export const NOISE_GLSL = /* glsl */`
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.03;
      a *= 0.5;
    }
    return v;
  }
`;

const OUTPUT_TAIL = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

const basicVert = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// ---------- 1. 石材（通过 onBeforeCompile 注入标准材质，保留光照 / 阴影 / 雾） ----------
// pattern: 'brick' 石砖 | 'grass' 草地苔地 | 'cobble' 鹅卵石
export function createStoneMaterial(opts = {}) {
  const {
    color = 0x2a3550, color2 = 0x1b2438, grout = 0x0d1320,
    roughness = 0.86, metalness = 0.04, scale = 0.62, brick = 1.0,
    wet = 0.35, glowColor = 0x000000, glow = 0.0, pattern = 'brick'
  } = opts;

  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const uniforms = {
    uTime: { value: 0 },
    uColor2: { value: new THREE.Color(color2) },
    uGrout: { value: new THREE.Color(grout) },
    uGlowColor: { value: new THREE.Color(glowColor) },
    uGlow: { value: glow },
    uWet: { value: wet },
    uScale: { value: scale },
    uBrick: { value: brick },
    uPattern: { value: pattern === 'grass' ? 1 : pattern === 'cobble' ? 2 : 0 }
  };
  mat.userData.uniforms = uniforms;

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vStonePos;
        varying vec3 vStoneNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 stoneWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          stoneWp = instanceMatrix * stoneWp;
        #endif
        stoneWp = modelMatrix * stoneWp;
        vStonePos = stoneWp.xyz;
        vStoneNormal = normalize(mat3(modelMatrix) * normal);`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform vec3 uColor2; uniform vec3 uGrout; uniform vec3 uGlowColor;
        uniform float uGlow; uniform float uWet; uniform float uScale; uniform float uBrick; uniform float uPattern;
        varying vec3 vStonePos; varying vec3 vStoneNormal;
        ${NOISE_GLSL}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 sp = vStonePos;
        vec3 sn = normalize(vStoneNormal);
        vec2 suv = abs(sn.y) > 0.6 ? sp.xz : vec2(sp.x + sp.z, sp.y);
        vec2 bp = suv * uScale * uBrick;
        float stoneWet = 0.0;
        float stoneGlow = 0.0;
        float stoneHeight = 0.0;
        if (uPattern > 1.5) {
          // 鹅卵石：圆润碎石 + 深缝
          vec2 cp = bp * 0.78;
          vec2 ci = floor(cp);
          vec2 cf = fract(cp) - 0.5;
          float rnd = hash12(ci);
          float dist = length(cf + (vec2(hash12(ci + 7.1), hash12(ci + 3.7)) - 0.5) * 0.55);
          float mask = smoothstep(0.46, 0.30, dist);
          stoneHeight = mask;
          vec3 base = mix(uColor2, diffuseColor.rgb, 0.42 + 0.58 * rnd);
          base *= 0.78 + 0.44 * fbm2(suv * 3.0);
          diffuseColor.rgb = mix(uGrout, base, mask);
          stoneWet = smoothstep(0.58, 0.8, fbm2(suv * 0.6 + 4.0)) * mask;
        } else if (uPattern > 0.5) {
          // 草地 / 苔地
          float n = fbm2(suv * 2.1);
          float n2 = fbm2(suv * 7.5);
          diffuseColor.rgb = mix(uColor2, diffuseColor.rgb, 0.3 + 0.7 * n) * (0.72 + 0.55 * n2);
          stoneHeight = n * 0.5 + n2 * 0.5;
          stoneWet = smoothstep(0.6, 0.82, fbm2(suv * 0.7 + 2.0)) * 0.6;
        } else {
          // 石砖：错缝排列 + 单砖色差 + 裂纹 + 水洼
          vec2 g = bp * vec2(1.0, 1.85);
          float row = floor(g.y);
          g.x += mod(row, 2.0) * 0.5;
          vec2 f = fract(g);
          vec2 id = floor(g);
          float rnd = hash12(id + row * 0.37);
          float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y) * 1.5);
          float mortar = smoothstep(0.0, 0.055, edge);
          float n = fbm2(suv * 2.6 + rnd * 9.0);
          float n2 = fbm2(suv * 8.0);
          vec3 stone = mix(uColor2, diffuseColor.rgb, 0.5 + 0.5 * rnd);
          stone *= 0.72 + 0.44 * n + 0.14 * n2;
          float crack = smoothstep(0.018, 0.0, abs(fbm2(suv * 1.9 + rnd * 5.0) - 0.5));
          stone *= 1.0 - crack * 0.42;
          stoneHeight = mortar * (0.55 + 0.45 * n) - crack * 0.35;
          stoneWet = smoothstep(0.6, 0.78, fbm2(suv * 0.55 + 2.0)) * mortar;
          diffuseColor.rgb = mix(uGrout, stone, mortar);
          // 稀疏的发光脉络：只在局部低频区域出现，避免满屏"能量裂纹"
          float veinMask = smoothstep(0.5, 0.72, fbm2(suv * 0.22 + 7.0));
          stoneGlow = smoothstep(0.011, 0.0, abs(fbm2(suv * 0.85 + vec2(0.0, uTime * 0.045)) - 0.5)) * veinMask;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.14, clamp(stoneWet * uWet, 0.0, 1.0));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 dH = vec2(dFdx(stoneHeight), dFdy(stoneHeight));
          normal = normalize(normal - vec3(dH * 1.7, 0.0));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowColor * stoneGlow * uGlow * (0.62 + 0.38 * sin(uTime * 2.0 + sp.x * 0.7 + sp.z * 0.5));`);
  };
  mat.customProgramCacheKey = () => `stone-${pattern}-${scale}-${brick}`;
  return mat;
}

// ---------- 2. 地面法阵（极坐标符文环，additive） ----------
export function createRuneMaterial({ color = 0x5cd6a0, opacity = 0.46 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity }
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: basicVert,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColor; uniform float uOpacity;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x) / 6.2831853 + 0.5;
        float t = uTime;
        float mask = 0.0;
        // 同心环（细线）
        mask += smoothstep(0.012, 0.0, abs(r - 0.94)) * 0.85;
        mask += smoothstep(0.007, 0.0, abs(r - 0.87)) * 0.75;
        mask += smoothstep(0.009, 0.0, abs(r - 0.58)) * 0.7;
        mask += smoothstep(0.007, 0.0, abs(r - 0.30)) * 0.55;
        // 外圈旋转符文带
        float segs = 28.0;
        float ang = fract(a + t * 0.032);
        float seg = floor(ang * segs);
        float fs = fract(ang * segs);
        float rnd = hash12(vec2(seg, 3.0));
        float band = smoothstep(0.60, 0.63, r) * smoothstep(0.86, 0.83, r);
        float glyph = step(0.26, rnd) * smoothstep(0.18, 0.28, fs) * smoothstep(0.82, 0.72, fs)
                    * step(0.32, hash12(vec2(seg, floor(fs * 4.0 + t * 0.2))));
        mask += band * glyph * 0.95;
        // 内圈反向符文带
        float ang2 = fract(-a + t * 0.05);
        float seg2 = floor(ang2 * 18.0);
        float fs2 = fract(ang2 * 18.0);
        float rnd2 = hash12(vec2(seg2, 9.0));
        float band2 = smoothstep(0.32, 0.35, r) * smoothstep(0.57, 0.54, r);
        mask += band2 * step(0.3, rnd2) * smoothstep(0.24, 0.36, fs2) * smoothstep(0.76, 0.64, fs2) * 0.7;
        // 放射线
        float spokes = smoothstep(0.014, 0.0, abs(sin(a * 6.2831853 * 3.0 + t * 0.08)) * r - 0.02)
                     * smoothstep(0.58, 0.30, r) * smoothstep(0.14, 0.30, r);
        mask += spokes * 0.3;
        // 中心柔光
        mask += smoothstep(0.38, 0.0, r) * 0.1 * (0.7 + 0.3 * sin(t * 1.6));
        float pulse = 0.84 + 0.16 * sin(t * 1.8);
        float alpha = clamp(mask, 0.0, 1.0) * uOpacity * pulse;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor * (0.7 + mask * 0.45), alpha);
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 3. 传送门旋涡 ----------
export function createPortalMaterial({ colorA = 0x6ee7ff, colorB = 0x8b5cf6 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) }
    },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: basicVert,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float a = atan(p.y, p.x);
        float swirl = a * 2.0 + r * 7.0 - uTime * 2.2;
        float n = fbm2(vec2(cos(swirl), sin(swirl)) * 1.6 + r * 3.0 - uTime * 0.5);
        float n2 = fbm2(vec2(a * 2.2 + uTime * 0.4, r * 5.0 - uTime * 1.1));
        vec3 col = mix(uColorB, uColorA, smoothstep(0.15, 0.85, n * 0.65 + n2 * 0.35));
        col += vec3(1.0) * smoothstep(0.22, 0.0, r) * 0.7;
        float rim = smoothstep(1.0, 0.86, r) * smoothstep(0.72, 0.92, r);
        col += uColorA * rim * 1.4;
        float alpha = smoothstep(1.0, 0.9, r) * (0.55 + 0.45 * n) + rim * 0.6;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 4. 火焰（billboard 平面，双层叠加） ----------
export function createFlameMaterial({ core = 0xfff1a8, edge = 0xff7a2f, intensity = 1.0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new THREE.Color(core) },
      uEdge: { value: new THREE.Color(edge) },
      uIntensity: { value: intensity }
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: basicVert,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uCore; uniform vec3 uEdge; uniform float uIntensity;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        vec2 p = vec2(vUv.x - 0.5, vUv.y);
        float n = fbm2(vec2(p.x * 4.0 + sin(uTime * 1.3) * 0.4, p.y * 3.2 - uTime * 2.6));
        float n2 = fbm2(vec2(p.x * 7.0, p.y * 6.0 - uTime * 4.2));
        float width = mix(0.36, 0.0, pow(vUv.y, 1.05));
        float sway = (n - 0.5) * 0.26 * vUv.y;
        float body = smoothstep(width, width * 0.3, abs(p.x + sway));
        float top = smoothstep(1.0, 0.32, vUv.y + (n - 0.5) * 0.55);
        float bottom = smoothstep(0.0, 0.14, vUv.y);
        float a = body * top * bottom;
        vec3 col = mix(uEdge, uCore, smoothstep(0.2, 0.9, a) * 0.75);
        gl_FragColor = vec4(col * (0.72 + a * 0.32) * uIntensity, a * 0.82);
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 5. 光柱（体积光近似，additive） ----------
export function createLightShaftMaterial({ color = 0x9bd4ff, opacity = 0.32 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity }
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: basicVert,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColor; uniform float uOpacity;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        float edge = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
        float fall = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        float n = 0.65 + 0.35 * fbm2(vec2(vUv.x * 3.0 + uTime * 0.12, vUv.y * 2.0 - uTime * 0.1));
        float a = edge * fall * n * uOpacity;
        gl_FragColor = vec4(uColor * (0.8 + 0.4 * n), a);
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 6. 熔岩 ----------
export function createLavaMaterial({ colorA = 0xff5a1f, colorB = 0xffd166, colorC = 0x120404 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uColorC: { value: new THREE.Color(colorC) }
    },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; uniform vec3 uColorC;
      varying vec3 vWorld;
      ${NOISE_GLSL}
      void main() {
        vec2 p = vWorld.xz * 0.42;
        float n = fbm2(p + vec2(uTime * 0.045, uTime * 0.03));
        float n2 = fbm2(p * 2.1 - vec2(uTime * 0.08, 0.0));
        float heat = smoothstep(0.34, 0.84, n * 0.62 + n2 * 0.38);
        float crust = smoothstep(0.42, 0.3, n * 0.7 + n2 * 0.3);
        vec3 col = mix(uColorC, uColorA, heat);
        col = mix(col, uColorB, smoothstep(0.74, 0.97, heat));
        col *= 0.68 + 0.32 * heat;
        col *= 1.0 - crust * 0.5;
        gl_FragColor = vec4(col, 1.0);
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 7. 水面（水洼） ----------
export function createWaterMaterial({ color = 0x3b82f6, opacity = 0.72 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity }
    },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec3 vWorld; varying vec3 vNormalW; varying vec2 vUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColor; uniform float uOpacity;
      varying vec3 vWorld; varying vec3 vNormalW;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        vec2 p = vWorld.xz;
        float ripple = fbm2(p * 2.4 + vec2(uTime * 0.18, uTime * 0.12));
        float ripple2 = fbm2(p * 5.0 - vec2(uTime * 0.22, 0.0));
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - clamp(dot(viewDir, normalize(vNormalW)), 0.0, 1.0), 2.5);
        float spec = smoothstep(0.58, 0.88, ripple * 0.6 + ripple2 * 0.4);
        vec3 col = mix(uColor * 0.12, uColor * 0.62, fres + spec * 0.45);
        col += vec3(0.6, 0.75, 0.9) * spec * 0.22;
        // 不规则水洼边缘
        float edgeR = length(vUv * 2.0 - 1.0) + (ripple - 0.5) * 0.18;
        float edge = smoothstep(0.98, 0.78, edgeR);
        float alpha = edge * (0.5 + 0.3 * fres + 0.2 * spec) * uOpacity;
        gl_FragColor = vec4(col, alpha);
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 8. 水晶 / 晶体（菲涅尔 + 内部脉动） ----------
export function createCrystalMaterial({ color = 0xa78bfa, colorDeep = 0x3b1d7a, opacity = 0.94 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uColorDeep: { value: new THREE.Color(colorDeep) },
      uOpacity: { value: opacity }
    },
    transparent: true, depthWrite: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec3 vWorld; varying vec3 vNormalW; varying vec3 vLocal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vLocal = position;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColor; uniform vec3 uColorDeep; uniform float uOpacity;
      varying vec3 vWorld; varying vec3 vNormalW; varying vec3 vLocal;
      ${NOISE_GLSL}
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - abs(dot(viewDir, normalize(vNormalW))), 2.0);
        float pulse = 0.72 + 0.28 * sin(uTime * 1.9 + vWorld.y * 1.6 + vWorld.x * 0.7);
        float vein = fbm2(vLocal.xy * 4.0 + vLocal.z * 2.0 + uTime * 0.15);
        vec3 col = mix(uColorDeep, uColor, 0.3 + 0.55 * fres);
        col += uColor * fres * 0.5 * pulse;
        col += uColor * smoothstep(0.66, 0.9, vein) * 0.18;
        gl_FragColor = vec4(col, uOpacity);
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 9. 地面雾（低雾片，FBM 流动） ----------
export function createMistMaterial({ color = 0x9db8ff, opacity = 0.22 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity }
    },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: basicVert,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColor; uniform float uOpacity;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        float n = fbm2(vUv * vec2(3.0, 2.0) + vec2(uTime * 0.05, uTime * 0.02));
        float n2 = fbm2(vUv * vec2(6.0, 4.0) - vec2(uTime * 0.04, 0.0));
        float edge = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x)
                   * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
        float a = smoothstep(0.35, 0.8, n * 0.65 + n2 * 0.35) * edge * uOpacity;
        gl_FragColor = vec4(uColor, a);
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 10. 环境尘埃粒子（GPU 内漂移 + 闪烁） ----------
export function createDustMaterial({ color = 0xa8c4ff, size = 1.0, opacity = 0.55 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uSize: { value: size },
      uOpacity: { value: opacity },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime; uniform float uSize; uniform float uPixelRatio;
      varying float vTw;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.24 + aPhase * 6.2831) * 0.9;
        p.y += sin(uTime * 0.33 + aPhase * 12.0) * 0.5;
        p.z += cos(uTime * 0.21 + aPhase * 9.0) * 0.9;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSize * uSize * uPixelRatio * (170.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
        vTw = 0.4 + 0.6 * sin(uTime * 1.4 + aPhase * 6.2831);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity;
      varying float vTw;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(uColor, a * (0.35 + 0.65 * vTw) * uOpacity);
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 11. 上升余烬 / 萤火（循环上升粒子） ----------
export function createEmberMaterial({ color = 0xff8a3d, size = 1.0, opacity = 0.9, height = 9.0, speed = 0.5 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uSize: { value: size },
      uOpacity: { value: opacity },
      uHeight: { value: height },
      uSpeed: { value: speed },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime; uniform float uSize; uniform float uHeight; uniform float uSpeed; uniform float uPixelRatio;
      varying float vLife;
      void main() {
        vec3 p = position;
        float life = mod(p.y + uTime * uSpeed * (0.55 + aPhase * 0.9), uHeight);
        p.y = life;
        p.x += sin(uTime * 0.9 + aPhase * 21.0 + life * 0.8) * 0.45;
        p.z += cos(uTime * 0.7 + aPhase * 17.0 + life * 0.6) * 0.45;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSize * uSize * uPixelRatio * (150.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
        vLife = life / uHeight;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity;
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        float fade = smoothstep(0.0, 0.12, vLife) * smoothstep(1.0, 0.72, vLife);
        vec3 col = mix(vec3(1.0, 0.92, 0.75), uColor, smoothstep(0.0, 0.45, vLife));
        gl_FragColor = vec4(col, a * fade * uOpacity);
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 12. 天空穹顶（渐变 + 洞穴纹理 / 星空） ----------
export function createSkyMaterial({ top = 0x0a1024, bottom = 0x02040a, stars = 0.0, cloud = 0.35 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uBottom: { value: new THREE.Color(bottom) },
      uStars: { value: stars },
      uCloud: { value: cloud },
      uTime: { value: 0 }
    },
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop; uniform vec3 uBottom; uniform float uStars; uniform float uCloud; uniform float uTime;
      varying vec3 vDir;
      ${NOISE_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y * 0.5 + 0.5;
        vec3 col = mix(uBottom, uTop, smoothstep(0.35, 0.85, h));
        // 洞顶/云纹
        float n = fbm2(vec2(atan(d.z, d.x) * 2.2, d.y * 4.0 + uTime * 0.004));
        col += uTop * smoothstep(0.45, 0.85, n) * uCloud * 0.6;
        // 星点
        vec2 sp = vec2(atan(d.z, d.x) * 42.0, d.y * 26.0);
        float star = step(0.985, hash12(floor(sp))) * smoothstep(0.05, 0.35, h);
        float tw = 0.6 + 0.4 * sin(uTime * 1.2 + hash12(floor(sp)) * 30.0);
        col += vec3(0.85, 0.92, 1.0) * star * uStars * tw * 1.6;
        gl_FragColor = vec4(col, 1.0);
        ${OUTPUT_TAIL}
      }`
  });
}

// ---------- 13. 旗帜 / 壁画布料（Canvas 程序化纹章 + 顶点飘动） ----------
const _bannerCache = new Map();
export function createBannerTexture({ color = '#3b82f6', accent = '#fbbf24', base = '#0f172a', emblem = 'blade' } = {}) {
  const key = `${color}-${accent}-${base}-${emblem}`;
  if (_bannerCache.has(key)) return _bannerCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 256;
  const c = cv.getContext('2d');
  // 底色
  const grad = c.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, base); grad.addColorStop(1, color);
  c.fillStyle = grad; c.fillRect(0, 0, 128, 256);
  // 破旧暗角
  c.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 40; i++) {
    c.fillRect(Math.random() * 128, Math.random() * 256, Math.random() * 16 + 4, Math.random() * 3 + 1);
  }
  // 上下镶边
  c.fillStyle = accent;
  c.fillRect(0, 12, 128, 6); c.fillRect(0, 238, 128, 6);
  // 侧边
  c.fillRect(8, 12, 3, 232); c.fillRect(117, 12, 3, 232);
  // 中心徽记
  c.save();
  c.translate(64, 128);
  c.strokeStyle = accent; c.lineWidth = 5; c.fillStyle = accent;
  if (emblem === 'blade') {
    c.beginPath(); c.moveTo(0, -52); c.lineTo(16, -12); c.lineTo(6, -12); c.lineTo(6, 44); c.lineTo(-6, 44); c.lineTo(-6, -12); c.lineTo(-16, -12); c.closePath(); c.fill();
    c.beginPath(); c.arc(0, 0, 40, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(-26, 26); c.lineTo(26, 26); c.stroke();
  } else if (emblem === 'leaf') {
    c.beginPath(); c.ellipse(0, 0, 30, 46, 0.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = base; c.lineWidth = 4;
    c.beginPath(); c.moveTo(-18, 26); c.lineTo(18, -26); c.stroke();
    c.strokeStyle = accent; c.lineWidth = 4;
    c.beginPath(); c.arc(0, 0, 52, 0, Math.PI * 2); c.stroke();
  } else if (emblem === 'coin') {
    c.beginPath(); c.arc(0, 0, 38, 0, Math.PI * 2); c.fill();
    c.fillStyle = base; c.beginPath(); c.arc(0, 0, 26, 0, Math.PI * 2); c.fill();
    c.fillStyle = accent; c.fillRect(-5, -22, 10, 44); c.fillRect(-22, -5, 44, 10);
  } else if (emblem === 'eye') {
    c.beginPath(); c.ellipse(0, 0, 46, 24, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = base; c.beginPath(); c.arc(0, 0, 15, 0, Math.PI * 2); c.fill();
    c.fillStyle = accent; c.beginPath(); c.arc(0, 0, 7, 0, Math.PI * 2); c.fill();
  } else {
    // 星
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 === 0 ? 46 : 20;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath(); c.fill();
    c.strokeStyle = accent; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 54, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  _bannerCache.set(key, tex);
  return tex;
}

export function createClothMaterial({ color = '#3b82f6', accent = '#fbbf24', base = '#0f172a', emblem = 'blade', side = THREE.DoubleSide } = {}) {
  const map = createBannerTexture({ color, accent, base, emblem });
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0.0, side });
  const uniforms = { uTime: { value: 0 } };
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wave = sin(position.y * 2.6 + position.x * 1.8 + uTime * 2.4) * 0.09
                   + sin(position.y * 5.2 - uTime * 3.1) * 0.035;
        transformed.z += wave * (0.35 + uv.y * 0.65);`);
  };
  mat.customProgramCacheKey = () => 'cloth-' + emblem;
  return mat;
}

// ---------- 14. 发光光晕贴图（假 Bloom，零后处理开销） ----------
let _glowTex = null;
export function getGlowTexture() {
  if (_glowTex) return _glowTex;
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(cv);
  return _glowTex;
}

const _spriteMatCache = new Map();
export function getGlowSpriteMaterial(color = 0xffaa55, opacity = 0.8) {
  const key = `${color}-${opacity}`;
  if (_spriteMatCache.has(key)) return _spriteMatCache.get(key);
  const m = new THREE.SpriteMaterial({
    map: getGlowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  _spriteMatCache.set(key, m);
  return m;
}

// ---------- 15. 挥砍弧光（一次性特效） ----------
export function createSlashMaterial({ color = 0xdff3ff, opacity = 0.9 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity }
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: basicVert,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        // 斜向刀光：中心线渐亮 + 两端收尖
        vec2 p = vUv - 0.5;
        float band = smoothstep(0.17, 0.0, abs(p.x * 0.8 + p.y * 0.6));
        float along = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.76, vUv.x);
        float a = band * along * uOpacity;
        gl_FragColor = vec4(uColor * (1.0 + band * 0.7), a);
        ${OUTPUT_TAIL}
      }`
  });
}

// 工具：给材质组批量设置 uTime
export function setUniformTime(mats, t) {
  for (const m of mats) {
    const u = m?.userData?.uniforms;
    if (u?.uTime) u.uTime.value = t;
  }
}
