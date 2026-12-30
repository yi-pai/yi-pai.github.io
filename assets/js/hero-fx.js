/**
 * Balance Star — Production-grade real-time 3D WebGL hero.
 * Renders a faceted crystal star radiating volumetric light and sparkling particles,
 * surrounded by three tilted orbital glass rings and floating crystal cubes.
 * Self-hosted Three.js (no CDN). Falls back cleanly to static hero.webp when
 * WebGL is unavailable or prefers-reduced-motion is enabled.
 */

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function webglSupported() {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/*  GLSL Shaders                                                              */
/* -------------------------------------------------------------------------- */

const CRYSTAL_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const STAR_CRYSTAL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  uniform vec3 uBaseColor;
  uniform vec3 uRimColor;
  uniform vec3 uGoldColor;
  uniform vec3 uVioletColor;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vViewDir);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.35);

    // Three moving studio/cosmic light sources for crisp jewel-cut facet glints
    vec3 L1 = normalize(vec3(-0.65, 0.85, 0.72)); // icy sapphire key
    vec3 L2 = normalize(vec3(0.78, -0.42, 0.65)); // warm gold lower-right accent
    vec3 L3 = normalize(vec3(0.25, 0.45, -0.85)); // violet back rim

    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    float diff3 = max(dot(N, L3), 0.0);

    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    vec3 H3 = normalize(L3 + V);

    float spec1 = pow(max(dot(N, H1), 0.0), 64.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 44.0);
    float spec3 = pow(max(dot(N, H3), 0.0), 28.0);

    // Animated caustic / prismatic dispersion sweeping gently across facets
    float radial = length(vLocalPos.xy);
    float angle = atan(vLocalPos.y, vLocalPos.x);
    float shimmer = 0.5 + 0.5 * sin(angle * 5.0 - uTime * 1.15 + radial * 3.4);
    float dispersion = pow(1.0 - ndotv, 1.6) * (0.5 + 0.5 * sin(dot(N, vec3(1.0, 2.0, 0.5)) * 4.5 + uTime * 0.9));

    // Deep crystal body with internal sapphire-to-violet gradient
    vec3 body = mix(uBaseColor * 0.42, uBaseColor * 1.18, 0.28 + diff1 * 0.72);
    body = mix(body, uVioletColor * 0.85, dispersion * 0.42 + diff3 * 0.28);

    // Radiating warm-gold + icy-white inner core energy
    float coreMask = exp(-radial * 1.65);
    float goldAccent = exp(-length(vLocalPos.xy - vec2(0.32, -0.18)) * 2.1);
    vec3 coreGlow = mix(uRimColor, uGoldColor, 0.72) * coreMask * (0.50 + 0.22 * uPulse);
    vec3 warmFacet = uGoldColor * (goldAccent * 0.62 + diff2 * 0.32 + spec2 * 1.55);

    // Combine glass body, internal radiance, Fresnel rim, and sharp specular highlights
    vec3 color = body;
    color += coreGlow;
    color += warmFacet;
    color += uRimColor * fresnel * (0.95 + 0.22 * shimmer);
    color += vec3(0.95, 0.98, 1.0) * spec1 * 1.45;
    color += uVioletColor * spec3 * 0.55;

    float alpha = clamp(0.62 + fresnel * 0.36 + coreMask * 0.22 + spec1 * 0.2, 0.58, 0.98);
    gl_FragColor = vec4(color, alpha);
  }
`;

const CUBE_CRYSTAL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBaseColor;
  uniform vec3 uRimColor;
  uniform vec3 uAccentColor;
  uniform float uPhase;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vViewDir);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.2);

    vec3 L1 = normalize(vec3(-0.5, 0.8, 0.7));
    vec3 L2 = normalize(vec3(0.7, -0.3, 0.5));
    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    float spec1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 48.0);
    float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 32.0);

    float glint = 0.5 + 0.5 * sin(uTime * 1.1 + uPhase + dot(vLocalPos, vec3(4.0, 3.0, 5.0)));

    vec3 color = mix(uBaseColor * 0.52, uBaseColor * 1.25, 0.25 + diff1 * 0.75);
    color += uAccentColor * (diff2 * 0.48 + fresnel * 0.62 * glint);
    color += uRimColor * fresnel * 0.85;
    color += vec3(0.95, 0.98, 1.0) * spec1 * 1.15;
    color += uAccentColor * spec2 * 0.75;

    float alpha = clamp(0.36 + fresnel * 0.56 + spec1 * 0.25, 0.34, 0.94);
    gl_FragColor = vec4(color, alpha);
  }
`;

const RING_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const RING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uPhase;
  uniform vec3 uBaseColor;
  uniform vec3 uHighlightColor;
  uniform vec3 uGoldColor;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  float arcPulse(float u, float center, float width) {
    float d = abs(fract(u - center + 0.5) - 0.5);
    return exp(-pow(d / width, 2.0));
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 1.85);

    vec3 L = normalize(vec3(-0.4, 0.8, 0.7));
    float spec = pow(max(dot(N, normalize(L + V)), 0.0), 40.0);

    // Two luminous energy arcs racing smoothly along the orbital circumference
    float u = vUv.x;
    float p1 = arcPulse(u, fract(uTime * uSpeed + uPhase), 0.11);
    float p2 = arcPulse(u, fract(uTime * uSpeed + uPhase + 0.5), 0.075);

    // Subtle glass refraction sheen along the ring tube
    float band = 0.5 + 0.5 * sin(u * 12.56637 + uTime * 0.7 + uPhase * 6.283);

    vec3 color = uBaseColor * (0.42 + 0.45 * fresnel + 0.18 * band);
    color += uHighlightColor * (fresnel * 0.75 + p1 * 1.05 + spec * 1.15);
    color += uGoldColor * (p2 * 0.95 + p1 * 0.25);

    float alpha = clamp(0.38 + fresnel * 0.48 + (p1 + p2) * 0.42 + spec * 0.25, 0.36, 0.98);
    gl_FragColor = vec4(color, alpha);
  }
`;

const GOD_RAYS_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GOD_RAYS_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  uniform float uRotation;
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uGoldColor;

  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float a = atan(p.y, p.x) + uRotation;

    // Multi-harmonic volumetric light shafts radiating outward
    float ray1 = pow(0.5 + 0.5 * sin(a * 5.0 + uTime * 0.22), 3.0);
    float ray2 = pow(0.5 + 0.5 * sin(a * 10.0 - uTime * 0.34 + 1.2), 4.0);
    float ray3 = pow(0.5 + 0.5 * sin(a * 15.0 + uTime * 0.18 + 2.6), 5.0);
    float rays = ray1 * 0.55 + ray2 * 0.35 + ray3 * 0.25;

    // Smooth radial envelope: bright near the star core, fading cleanly to 0 before edge
    float innerFade = smoothstep(0.04, 0.22, r);
    float outerFade = pow(1.0 - smoothstep(0.14, 1.0, r), 2.15);
    float coreHalo = exp(-r * 4.2) * (0.65 + 0.35 * uPulse);

    float intensity = (rays * innerFade * outerFade * (0.72 + 0.28 * uPulse)) + coreHalo * 0.55;

    vec3 rayCol = mix(uColorA, uColorB, 0.5 + 0.5 * sin(a * 3.0 - uTime * 0.25));
    rayCol = mix(rayCol, uGoldColor, exp(-r * 3.1) * 0.65 + ray3 * 0.28);

    float alpha = clamp(intensity * uOpacity, 0.0, 1.0);
    gl_FragColor = vec4(rayCol * alpha, alpha);
  }
`;

const EMIT_PARTICLE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute float aSeed;
  attribute vec3 aDir;
  attribute float aSpeed;
  attribute float aSize;
  attribute float aColorMix;

  varying float vAlpha;
  varying float vColorMix;
  varying float vTwinkle;

  void main() {
    float life = fract(aSeed + uTime * aSpeed);

    // Stream outward from the star core with gentle orbital swirl
    float radius = 0.24 + pow(life, 0.88) * 3.85;
    float swirl = life * 1.15 * (aSeed > 0.5 ? 1.0 : -1.0);
    float cs = cos(swirl);
    float sn = sin(swirl);

    vec3 dir = normalize(aDir);
    vec3 swirled = vec3(
      dir.x * cs - dir.z * sn,
      dir.y + sin(life * 6.283 + aSeed * 12.0) * 0.08,
      dir.x * sn + dir.z * cs
    );
    vec3 pos = swirled * radius;

    float fadeIn = smoothstep(0.0, 0.14, life);
    float fadeOut = 1.0 - smoothstep(0.45, 1.0, life);
    float twinkle = 0.55 + 0.45 * sin(uTime * (3.2 + aSeed * 4.0) + aSeed * 40.0);

    vAlpha = fadeIn * fadeOut * twinkle;
    vColorMix = aColorMix;
    vTwinkle = twinkle;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp((aSize * uPixelRatio * (1.15 - life * 0.45)) * (9.5 / max(-mvPos.z, 1.0)), 1.5, 42.0);
  }
`;

const EMIT_PARTICLE_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vColorMix;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float d = length(uv);
    if (d > 1.0) discard;

    // Soft core + crisp 4-point star glint
    float core = exp(-d * d * 7.5);
    float crossGlint = exp(-abs(uv.x) * 8.0) * exp(-abs(uv.y) * 2.2)
                     + exp(-abs(uv.y) * 8.0) * exp(-abs(uv.x) * 2.2);
    float shape = clamp(core + crossGlint * 0.42 * vTwinkle, 0.0, 1.0) * smoothstep(1.0, 0.2, d);

    vec3 sapphire = vec3(0.56, 0.78, 1.0);
    vec3 violet = vec3(0.74, 0.62, 1.0);
    vec3 gold = vec3(1.0, 0.87, 0.58);

    vec3 col = vColorMix < 0.5
      ? mix(sapphire, violet, vColorMix * 2.0)
      : mix(violet, gold, (vColorMix - 0.5) * 2.0);
    col = mix(col, vec3(1.0), core * 0.55);

    float alpha = shape * vAlpha;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const DUST_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSize;
  attribute float aPhase;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * 0.25 + aPhase) * 0.12;
    pos.x += cos(uTime * 0.18 + aPhase * 1.3) * 0.08;
    vAlpha = 0.25 + 0.55 * (0.5 + 0.5 * sin(uTime * 1.4 + aPhase * 5.0));
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (8.0 / max(-mvPos.z, 1.0)), 1.0, 12.0);
  }
`;

const DUST_FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord * 2.0 - 1.0);
    if (d > 1.0) discard;
    float s = exp(-d * d * 5.5);
    vec3 col = vec3(0.78, 0.87, 1.0);
    gl_FragColor = vec4(col * s * vAlpha, s * vAlpha);
  }
`;

/* -------------------------------------------------------------------------- */
/*  Lightweight Custom Multi-Pass Bloom Shaders                               */
/* -------------------------------------------------------------------------- */

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BLOOM_EXTRACT_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uThreshold;
  varying vec2 vUv;

  void main() {
    vec4 c = texture2D(tDiffuse, vUv);
    float luma = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    float contrib = smoothstep(uThreshold, uThreshold + 0.45, luma);
    gl_FragColor = vec4(c.rgb * contrib, c.a * contrib);
  }
`;

const BLOOM_BLUR_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uDirection;
  varying vec2 vUv;

  void main() {
    vec4 sum = texture2D(tDiffuse, vUv) * 0.227027;
    sum += texture2D(tDiffuse, vUv + uDirection * 1.384615) * 0.316216;
    sum += texture2D(tDiffuse, vUv - uDirection * 1.384615) * 0.316216;
    sum += texture2D(tDiffuse, vUv + uDirection * 3.230769) * 0.070270;
    sum += texture2D(tDiffuse, vUv - uDirection * 3.230769) * 0.070270;
    gl_FragColor = sum;
  }
`;

const BLOOM_COMPOSITE_FRAG = /* glsl */ `
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform float uStrength;
  varying vec2 vUv;

  void main() {
    vec4 base = texture2D(tScene, vUv);
    vec4 glow = texture2D(tBloom, vUv) * uStrength;
    vec3 col = base.rgb + glow.rgb;
    // Soft filmic shoulder so bright highlights stay luminous without harsh clipping
    col = col / (1.0 + col * 0.28);
    float alpha = clamp(max(base.a, length(glow.rgb) * 0.85), 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

/* -------------------------------------------------------------------------- */
/*  Geometry & Procedural Texture Builders                                    */
/* -------------------------------------------------------------------------- */

function buildCrystalStarGeometry(THREE, outerR = 1.44, innerR = 0.56, peakZ = 0.52, rimZ = 0.065) {
  const positions = [];
  const pt = (r, i, offset, z) => {
    const a = Math.PI / 2 + offset + (i * Math.PI * 2) / 5;
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  };
  const tri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  const frontPeak = [0, 0, peakZ];
  const backPeak = [0, 0, -peakZ * 0.86];
  const outerF = [];
  const outerB = [];
  const innerF = [];
  const innerB = [];

  for (let i = 0; i < 5; i += 1) {
    outerF.push(pt(outerR, i, 0, rimZ));
    outerB.push(pt(outerR, i, 0, -rimZ));
    innerF.push(pt(innerR, i, Math.PI / 5, rimZ * 1.65));
    innerB.push(pt(innerR, i, Math.PI / 5, -rimZ * 1.65));
  }

  for (let i = 0; i < 5; i += 1) {
    const prev = (i + 4) % 5;
    // Front crystal facets
    tri(frontPeak, outerF[i], innerF[i]);
    tri(frontPeak, innerF[prev], outerF[i]);
    // Back crystal facets
    tri(backPeak, innerB[i], outerB[i]);
    tri(backPeak, outerB[i], innerB[prev]);
    // Beveled rim walls
    tri(outerF[i], outerB[i], innerB[i]);
    tri(outerF[i], innerB[i], innerF[i]);
    tri(innerF[prev], innerB[prev], outerB[i]);
    tri(innerF[prev], outerB[i], outerF[i]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function createRadialGlowTexture(THREE, stops) {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) {
    g.addColorStop(offset, color);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createOrbitalSparkTexture(THREE) {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const cx = size / 2;
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  g.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
  g.addColorStop(0.18, "rgba(255, 240, 200, 0.92)");
  g.addColorStop(0.45, "rgba(130, 182, 255, 0.35)");
  g.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle 4-point flare spikes
  ctx.save();
  ctx.translate(cx, cx);
  for (let i = 0; i < 2; i += 1) {
    const lg = ctx.createLinearGradient(-cx, 0, cx, 0);
    lg.addColorStop(0, "rgba(255,255,255,0)");
    lg.addColorStop(0.5, "rgba(255,250,235,0.85)");
    lg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = lg;
    ctx.fillRect(-cx, -1.6, size, 3.2);
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/* -------------------------------------------------------------------------- */
/*  Lightweight Custom Bloom Pipeline                                         */
/* -------------------------------------------------------------------------- */

function createBloomPipeline(THREE, renderer) {
  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);

  const rtOpts = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
  };
  const blurOpts = { ...rtOpts, depthBuffer: false };

  const sceneRT = new THREE.WebGLRenderTarget(1, 1, rtOpts);
  const bloomA = new THREE.WebGLRenderTarget(1, 1, blurOpts);
  const bloomB = new THREE.WebGLRenderTarget(1, 1, blurOpts);

  const extractMat = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: BLOOM_EXTRACT_FRAG,
    uniforms: {
      tDiffuse: { value: null },
      uThreshold: { value: 0.40 },
    },
    depthTest: false,
    depthWrite: false,
  });

  const blurMat = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: BLOOM_BLUR_FRAG,
    uniforms: {
      tDiffuse: { value: null },
      uDirection: { value: new THREE.Vector2(1, 0) },
    },
    depthTest: false,
    depthWrite: false,
  });

  const compositeMat = new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: BLOOM_COMPOSITE_FRAG,
    uniforms: {
      tScene: { value: null },
      tBloom: { value: null },
      uStrength: { value: 0.76 },
    },
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });

  const quad = new THREE.Mesh(quadGeo, extractMat);
  const postScene = new THREE.Scene();
  postScene.add(quad);

  let bw = 1;
  let bh = 1;

  function resize(pixelWidth, pixelHeight) {
    sceneRT.setSize(pixelWidth, pixelHeight);
    bw = Math.max(2, Math.floor(pixelWidth * 0.35));
    bh = Math.max(2, Math.floor(pixelHeight * 0.35));
    bloomA.setSize(bw, bh);
    bloomB.setSize(bw, bh);
  }

  function render(mainScene, mainCamera) {
    // 1. Render main 3D scene to offscreen target
    renderer.setRenderTarget(sceneRT);
    renderer.clear();
    renderer.render(mainScene, mainCamera);

    // 2. Extract bright highlights
    quad.material = extractMat;
    extractMat.uniforms.tDiffuse.value = sceneRT.texture;
    renderer.setRenderTarget(bloomA);
    renderer.clear();
    renderer.render(postScene, orthoCam);

    // 3. Two-pass separable Gaussian blur for wide silky bloom
    quad.material = blurMat;
    for (let pass = 0; pass < 2; pass += 1) {
      const spread = pass === 0 ? 1.25 : 2.35;
      blurMat.uniforms.tDiffuse.value = bloomA.texture;
      blurMat.uniforms.uDirection.value.set(spread / bw, 0);
      renderer.setRenderTarget(bloomB);
      renderer.render(postScene, orthoCam);

      blurMat.uniforms.tDiffuse.value = bloomB.texture;
      blurMat.uniforms.uDirection.value.set(0, spread / bh);
      renderer.setRenderTarget(bloomA);
      renderer.render(postScene, orthoCam);
    }

    // 4. Composite scene + bloom to screen
    quad.material = compositeMat;
    compositeMat.uniforms.tScene.value = sceneRT.texture;
    compositeMat.uniforms.tBloom.value = bloomA.texture;
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(postScene, orthoCam);
  }

  function dispose() {
    sceneRT.dispose();
    bloomA.dispose();
    bloomB.dispose();
    quadGeo.dispose();
    extractMat.dispose();
    blurMat.dispose();
    compositeMat.dispose();
  }

  return { resize, render, dispose };
}

/* -------------------------------------------------------------------------- */
/*  Main Mount Entry Point                                                    */
/* -------------------------------------------------------------------------- */

export async function mountHeroFx() {
  const media = document.querySelector(".hero-media");
  const canvas = document.querySelector(".hero-fx");
  if (!media || !canvas || prefersReducedMotion() || !webglSupported()) return;

  let THREE;
  try {
    THREE = await import("../vendor/three.module.min.js");
  } catch {
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      premultipliedAlpha: true,
    });
  } catch {
    return;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const isCompact = () => window.innerWidth < 980;
  const mobileStart = isCompact();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 60);
  camera.position.set(0, 0.06, 8.7);

  // Master rig holding star, light rays, rings, cubes, and particles
  const rig = new THREE.Group();
  scene.add(rig);

  // 1. Volumetric radiating light layers (god-rays + core halos)
  const godRayUniforms1 = {
    uTime: { value: 0 },
    uPulse: { value: 0.5 },
    uRotation: { value: 0.2 },
    uOpacity: { value: 0.86 },
    uColorA: { value: new THREE.Color(0x4f8bff) },
    uColorB: { value: new THREE.Color(0x8e6bff) },
    uGoldColor: { value: new THREE.Color(0xffd27d) },
  };
  const godRayUniforms2 = {
    uTime: { value: 0 },
    uPulse: { value: 0.5 },
    uRotation: { value: -0.6 },
    uOpacity: { value: 0.58 },
    uColorA: { value: new THREE.Color(0x7cb8ff) },
    uColorB: { value: new THREE.Color(0x6448e8) },
    uGoldColor: { value: new THREE.Color(0xffe4a8) },
  };

  const rayPlaneGeo = new THREE.PlaneGeometry(8.8, 8.8);
  const rayMesh1 = new THREE.Mesh(
    rayPlaneGeo,
    new THREE.ShaderMaterial({
      vertexShader: GOD_RAYS_VERT,
      fragmentShader: GOD_RAYS_FRAG,
      uniforms: godRayUniforms1,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  rayMesh1.position.z = -0.65;
  rig.add(rayMesh1);

  const rayMesh2 = new THREE.Mesh(
    rayPlaneGeo,
    new THREE.ShaderMaterial({
      vertexShader: GOD_RAYS_VERT,
      fragmentShader: GOD_RAYS_FRAG,
      uniforms: godRayUniforms2,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  rayMesh2.position.z = -0.35;
  rayMesh2.scale.setScalar(0.84);
  rig.add(rayMesh2);

  // Multi-layered radial core glow sprites
  const outerAuraTex = createRadialGlowTexture(THREE, [
    [0.0, "rgba(96, 158, 255, 0.58)"],
    [0.32, "rgba(72, 116, 255, 0.32)"],
    [0.62, "rgba(124, 86, 245, 0.14)"],
    [1.0, "rgba(0, 0, 0, 0.0)"],
  ]);
  const innerCoreTex = createRadialGlowTexture(THREE, [
    [0.0, "rgba(255, 250, 232, 0.72)"],
    [0.2, "rgba(255, 218, 145, 0.48)"],
    [0.48, "rgba(124, 182, 255, 0.28)"],
    [1.0, "rgba(0, 0, 0, 0.0)"],
  ]);

  const outerAura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: outerAuraTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  outerAura.scale.set(6.4, 6.4, 1);
  outerAura.position.z = -0.5;
  rig.add(outerAura);

  const coreHeart = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: innerCoreTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  coreHeart.scale.set(2.15, 2.15, 1);
  coreHeart.position.set(0.12, -0.06, 0.32);
  rig.add(coreHeart);

  // 2. Faceted Crystal 5-Point Star
  const starGroup = new THREE.Group();
  rig.add(starGroup);

  const starGeo = buildCrystalStarGeometry(THREE, 1.44, 0.56, 0.54, 0.065);
  const starMat = new THREE.ShaderMaterial({
    vertexShader: CRYSTAL_VERT,
    fragmentShader: STAR_CRYSTAL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0.5 },
      uBaseColor: { value: new THREE.Color(0x2d68ff) },
      uRimColor: { value: new THREE.Color(0xd8ecff) },
      uGoldColor: { value: new THREE.Color(0xffd27a) },
      uVioletColor: { value: new THREE.Color(0x9a7aff) },
    },
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starGroup.add(starMesh);

  // Crisp luminous crystal ridge highlights
  const starEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(starGeo, 14),
    new THREE.LineBasicMaterial({
      color: 0xe6f2ff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  starGroup.add(starEdges);

  // Inner glowing crystal nucleus for multi-layered optical depth
  const innerStarGeo = buildCrystalStarGeometry(THREE, 0.78, 0.3, 0.32, 0.03);
  const innerStarMat = new THREE.MeshBasicMaterial({
    color: 0xaad4ff,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerStar = new THREE.Mesh(innerStarGeo, innerStarMat);
  starGroup.add(innerStar);

  // 3. Three Tilted Orbital Glass Rings (each on its own tilted plane, rotating & precessing)
  const sparkTex = createOrbitalSparkTexture(THREE);
  const ringSpecs = [
    {
      radius: 1.94,
      tube: 0.044,
      tilt: [1.14, 0.26, -0.22],
      orbitSpeed: 0.46,
      precessAmp: 0.08,
      precessSpeed: 0.22,
      phase: 0.1,
      baseColor: 0x5c8cff,
      highlightColor: 0xe4f1ff,
      goldColor: 0xffd382,
      pulseSpeed: 0.16,
    },
    {
      radius: 2.3,
      tube: 0.035,
      tilt: [1.26, -0.58, 0.42],
      orbitSpeed: -0.34,
      precessAmp: 0.09,
      precessSpeed: 0.17,
      phase: 0.48,
      baseColor: 0x7a76ff,
      highlightColor: 0xd9e8ff,
      goldColor: 0xffe09c,
      pulseSpeed: -0.13,
    },
    {
      radius: 2.66,
      tube: 0.024,
      tilt: [0.82, 0.56, 0.74],
      orbitSpeed: 0.22,
      precessAmp: 0.07,
      precessSpeed: 0.14,
      phase: 0.82,
      baseColor: 0x6278f5,
      highlightColor: 0xcce3ff,
      goldColor: 0xffcc6e,
      pulseSpeed: 0.1,
    },
  ];

  const ringSystems = ringSpecs.map((spec) => {
    const plane = new THREE.Group();
    plane.rotation.set(spec.tilt[0], spec.tilt[1], spec.tilt[2]);
    rig.add(plane);

    const spinner = new THREE.Group();
    plane.add(spinner);

    const ringMat = new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uSpeed: { value: spec.pulseSpeed },
        uPhase: { value: spec.phase },
        uBaseColor: { value: new THREE.Color(spec.baseColor) },
        uHighlightColor: { value: new THREE.Color(spec.highlightColor) },
        uGoldColor: { value: new THREE.Color(spec.goldColor) },
      },
      transparent: true,
      depthWrite: false,
    });

    const torusGeo = new THREE.TorusGeometry(spec.radius, spec.tube, 20, 200);
    const torusMesh = new THREE.Mesh(torusGeo, ringMat);
    spinner.add(torusMesh);

    // Thin additive optical core filament inside each glass ring
    const filamentMesh = new THREE.Mesh(
      new THREE.TorusGeometry(spec.radius, spec.tube * 0.28, 10, 160),
      new THREE.MeshBasicMaterial({
        color: 0xdcecff,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    spinner.add(filamentMesh);

    // Two luminous orbital spark nodes riding along the ring circumference
    const nodes = [0, Math.PI].map((offset, idx) => {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sparkTex,
          color: idx === 0 ? 0xffffff : 0xffdf9e,
          transparent: true,
          opacity: idx === 0 ? 0.95 : 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const scale = idx === 0 ? 0.42 : 0.34;
      sprite.scale.set(scale, scale, 1);
      sprite.position.set(Math.cos(offset) * spec.radius, Math.sin(offset) * spec.radius, 0);
      spinner.add(sprite);
      return sprite;
    });

    return { spec, plane, spinner, ringMat, nodes };
  });

  // 4. Delicate Gossamer Energy Filaments weaving around the star
  const filamentGroup = new THREE.Group();
  rig.add(filamentGroup);
  for (let f = 0; f < 3; f += 1) {
    const pts = [];
    const segs = 48;
    const rx = 1.55 + f * 0.28;
    const ry = 1.25 + f * 0.24;
    const tiltA = 0.5 + f * 1.05;
    for (let s = 0; s <= segs; s += 1) {
      const a = (s / segs) * Math.PI * 2;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry * Math.cos(tiltA) + Math.sin(a * 2.0 + f) * 0.16;
      const z = Math.sin(a) * ry * Math.sin(tiltA);
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const tubeGeo = new THREE.TubeGeometry(curve, 96, 0.0055, 6, true);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: f === 1 ? 0xffdba0 : 0xa6c8ff,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const thread = new THREE.Mesh(tubeGeo, tubeMat);
    thread.userData.speed = (f % 2 === 0 ? 1 : -1) * (0.09 + f * 0.03);
    filamentGroup.add(thread);
  }

  // 5. Ten Floating & Orbiting Crystal Glass Cubes
  const cubeSpecs = [
    { size: 0.44, radius: 2.75, speed: 0.11, phase: -0.62, y: -1.32, yAmp: 0.18, tilt: 0.25, tumble: [0.24, 0.31, 0.18], base: 0x6b5cff, accent: 0xc2b0ff },
    { size: 0.38, radius: 2.68, speed: -0.09, phase: 0.72, y: 1.48, yAmp: 0.16, tilt: -0.32, tumble: [0.28, -0.22, 0.19], base: 0x7c5cff, accent: 0xd0b8ff },
    { size: 0.28, radius: 2.38, speed: 0.15, phase: 2.15, y: 0.85, yAmp: 0.15, tilt: 0.4, tumble: [0.38, 0.26, -0.28], base: 0x4b78ff, accent: 0x9ec6ff },
    { size: 0.25, radius: 2.52, speed: -0.14, phase: 3.35, y: -0.92, yAmp: 0.2, tilt: -0.22, tumble: [-0.32, 0.35, 0.24], base: 0x5c72ff, accent: 0xffd48a },
    { size: 0.22, radius: 2.16, speed: 0.19, phase: 1.42, y: -0.58, yAmp: 0.14, tilt: 0.18, tumble: [0.42, -0.36, 0.3], base: 0x6e68ff, accent: 0xc6dbff },
    { size: 0.2, radius: 2.92, speed: -0.12, phase: 4.55, y: 0.36, yAmp: 0.22, tilt: 0.36, tumble: [0.34, 0.4, -0.2], base: 0x5280ff, accent: 0xb8d4ff },
    { size: 0.18, radius: 2.02, speed: 0.22, phase: 5.35, y: 1.05, yAmp: 0.12, tilt: -0.45, tumble: [-0.45, 0.28, 0.36], base: 0x8466ff, accent: 0xffe0a6 },
    { size: 0.17, radius: 3.12, speed: 0.1, phase: 2.82, y: -1.12, yAmp: 0.18, tilt: 0.28, tumble: [0.3, -0.42, 0.25], base: 0x4e74ff, accent: 0xaad0ff },
    { size: 0.15, radius: 2.44, speed: -0.2, phase: 0.18, y: 0.18, yAmp: 0.16, tilt: -0.16, tumble: [0.5, 0.32, -0.38], base: 0x7664ff, accent: 0xd4c2ff },
    { size: 0.14, radius: 2.86, speed: 0.17, phase: 3.95, y: 0.62, yAmp: 0.15, tilt: 0.3, tumble: [-0.36, -0.44, 0.32], base: 0x5b86ff, accent: 0xffd78c },
  ];

  const cubes = cubeSpecs.map((spec) => {
    const geo = new THREE.BoxGeometry(spec.size, spec.size, spec.size);
    const mat = new THREE.ShaderMaterial({
      vertexShader: CRYSTAL_VERT,
      fragmentShader: CUBE_CRYSTAL_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uBaseColor: { value: new THREE.Color(spec.base) },
        uRimColor: { value: new THREE.Color(0xeaf4ff) },
        uAccentColor: { value: new THREE.Color(spec.accent) },
        uPhase: { value: spec.phase },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({
        color: 0xdcecff,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mesh.add(edge);
    mesh.userData = { spec, mat };
    rig.add(mesh);
    return mesh;
  });

  // 6. Outward Emitted Sparkling Light Particles (GPU-driven)
  const emitCount = mobileStart ? 95 : 240;
  const emitGeo = new THREE.BufferGeometry();
  const emitPos = new Float32Array(emitCount * 3);
  const emitSeed = new Float32Array(emitCount);
  const emitDir = new Float32Array(emitCount * 3);
  const emitSpeed = new Float32Array(emitCount);
  const emitSize = new Float32Array(emitCount);
  const emitColor = new Float32Array(emitCount);

  for (let i = 0; i < emitCount; i += 1) {
    emitSeed[i] = Math.random();
    const theta = Math.random() * Math.PI * 2;
    const u = Math.random() * 2 - 1;
    const rXY = Math.sqrt(Math.max(0, 1 - u * u));
    emitDir[i * 3] = rXY * Math.cos(theta);
    emitDir[i * 3 + 1] = rXY * Math.sin(theta);
    emitDir[i * 3 + 2] = u * 0.72;
    emitSpeed[i] = 0.085 + Math.random() * 0.14;
    emitSize[i] = 5.5 + Math.random() * 14.0;
    emitColor[i] = Math.random();
  }

  emitGeo.setAttribute("position", new THREE.BufferAttribute(emitPos, 3));
  emitGeo.setAttribute("aSeed", new THREE.BufferAttribute(emitSeed, 1));
  emitGeo.setAttribute("aDir", new THREE.BufferAttribute(emitDir, 3));
  emitGeo.setAttribute("aSpeed", new THREE.BufferAttribute(emitSpeed, 1));
  emitGeo.setAttribute("aSize", new THREE.BufferAttribute(emitSize, 1));
  emitGeo.setAttribute("aColorMix", new THREE.BufferAttribute(emitColor, 1));

  const emitMat = new THREE.ShaderMaterial({
    vertexShader: EMIT_PARTICLE_VERT,
    fragmentShader: EMIT_PARTICLE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emitPoints = new THREE.Points(emitGeo, emitMat);
  rig.add(emitPoints);

  // 7. Subtle Ambient Starfield / Cosmic Dust Parallax
  const dustCount = mobileStart ? 55 : 130;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustSize = new Float32Array(dustCount);
  const dustPhase = new Float32Array(dustCount);

  for (let i = 0; i < dustCount; i += 1) {
    dustPos[i * 3] = (Math.random() - 0.5) * 14.0;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 8.0;
    dustPos[i * 3 + 2] = -4.5 + Math.random() * 5.0;
    dustSize[i] = 2.0 + Math.random() * 4.5;
    dustPhase[i] = Math.random() * Math.PI * 2;
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("aSize", new THREE.BufferAttribute(dustSize, 1));
  dustGeo.setAttribute("aPhase", new THREE.BufferAttribute(dustPhase, 1));

  const dustMat = new THREE.ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // 8. Post-processing bloom (desktop)
  const bloom = mobileStart ? null : createBloomPipeline(THREE, renderer);

  // Layout & responsive sizing
  let pixelRatio = 1;
  let useBloom = Boolean(bloom);

  function resize() {
    const compact = isCompact();
    const width = Math.max(1, media.clientWidth);
    const height = Math.max(1, media.clientHeight);
    pixelRatio = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2);

    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";

    camera.aspect = width / height;
    camera.position.z = compact ? 7.6 : 8.5;
    camera.updateProjectionMatrix();

    // Align star to the right of the headline on desktop, centered on mobile card
    if (compact) {
      rig.position.set(0, 0, 0);
      rig.scale.setScalar(0.86);
    } else {
      const offsetX = Math.min(1.48, Math.max(1.08, camera.aspect * 0.76));
      rig.position.set(offsetX, 0.03, 0);
      rig.scale.setScalar(0.93);
    }

    emitMat.uniforms.uPixelRatio.value = pixelRatio;
    dustMat.uniforms.uPixelRatio.value = pixelRatio;

    useBloom = Boolean(bloom) && !compact;
    if (bloom && useBloom) {
      bloom.resize(Math.round(width * pixelRatio), Math.round(height * pixelRatio));
    }
  }

  // Smooth desktop mouse-parallax tilt
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointerMove = (event) => {
    if (isCompact()) return;
    pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (event.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener("pointermove", onPointerMove, { passive: true });

  // Playback lifecycle (IntersectionObserver + Page Visibility + Reduced Motion)
  let running = false;
  let visible = true;
  let rafId = 0;
  let elapsed = 0;
  let lastNow = performance.now();
  let revealed = false;

  function renderFrame(t) {
    // Organic radiating pulse for star core and light rays
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.45) * 0.7 + 0.5 * Math.sin(t * 2.6 + 0.8) * 0.3;

    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;

    // Gentle parallax tilt on the whole rig
    rig.rotation.y = pointer.x * 0.16;
    rig.rotation.x = pointer.y * 0.1;

    // Dignified, stately breathing and slow sway on the crystal star
    const breathe = 1.0 + Math.sin(t * 1.15) * 0.022;
    starGroup.scale.setScalar(breathe);
    starGroup.rotation.y = Math.sin(t * 0.42) * 0.22;
    starGroup.rotation.x = Math.cos(t * 0.35) * 0.1;
    starGroup.rotation.z = Math.sin(t * 0.28) * 0.06;

    starMat.uniforms.uTime.value = t;
    starMat.uniforms.uPulse.value = pulse;
    innerStarMat.opacity = 0.22 + pulse * 0.18;

    // Volumetric light rays & core halos
    godRayUniforms1.uTime.value = t;
    godRayUniforms1.uPulse.value = pulse;
    godRayUniforms1.uRotation.value = t * 0.09;

    godRayUniforms2.uTime.value = t;
    godRayUniforms2.uPulse.value = pulse;
    godRayUniforms2.uRotation.value = -t * 0.065;

    const auraScale = 6.2 + pulse * 0.75;
    outerAura.scale.set(auraScale, auraScale, 1);
    const heartScale = 1.28 + pulse * 0.32;
    coreHeart.scale.set(heartScale, heartScale, 1);

    // Three orbital rings: each orbiting on its own tilted plane + gentle precession
    for (const r of ringSystems) {
      r.spinner.rotation.z = t * r.spec.orbitSpeed;
      r.plane.rotation.x = r.spec.tilt[0] + Math.sin(t * r.spec.precessSpeed + r.spec.phase * 6.28) * r.spec.precessAmp;
      r.plane.rotation.y = r.spec.tilt[1] + Math.cos(t * r.spec.precessSpeed * 0.85 + r.spec.phase * 6.28) * r.spec.precessAmp;
      r.ringMat.uniforms.uTime.value = t;
    }

    // Gossamer energy filaments
    for (const child of filamentGroup.children) {
      child.rotation.z = t * child.userData.speed;
      child.rotation.y = t * child.userData.speed * 0.6;
    }

    // Floating crystal cubes orbiting and tumbling
    for (const cube of cubes) {
      const { spec, mat } = cube.userData;
      const a = spec.phase + t * spec.speed;
      const cx = Math.cos(a) * spec.radius;
      const cz = Math.sin(a) * spec.radius * 0.78;
      const cy = spec.y + Math.sin(a + spec.phase) * spec.yAmp + Math.cos(a) * spec.tilt * 0.55;
      cube.position.set(cx, cy, cz);
      cube.rotation.x = spec.phase + t * spec.tumble[0];
      cube.rotation.y = spec.phase * 1.3 + t * spec.tumble[1];
      cube.rotation.z = spec.phase * 0.7 + t * spec.tumble[2];
      mat.uniforms.uTime.value = t;
    }

    // Outward particles & ambient dust
    emitMat.uniforms.uTime.value = t;
    dustMat.uniforms.uTime.value = t;
    dustPoints.position.x = -pointer.x * 0.25;
    dustPoints.position.y = pointer.y * 0.18;

    if (useBloom && bloom) {
      bloom.render(scene, camera);
    } else {
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(scene, camera);
    }

    if (!revealed) {
      revealed = true;
      media.classList.add("is-live", "is-3d");
    }
  }

  function tick(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt;
    renderFrame(elapsed);
    rafId = requestAnimationFrame(tick);
  }

  function setRunning(next) {
    if (next === running) return;
    running = next;
    if (running) {
      lastNow = performance.now();
      rafId = requestAnimationFrame(tick);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function syncPlayback() {
    setRunning(visible && document.visibilityState === "visible" && !prefersReducedMotion());
  }

  function handleContextLost(event) {
    event.preventDefault();
    setRunning(false);
    media.classList.remove("is-3d");
  }

  function handleContextRestored() {
    revealed = false;
    resize();
    syncPlayback();
  }

  canvas.addEventListener("webglcontextlost", handleContextLost, false);
  canvas.addEventListener("webglcontextrestored", handleContextRestored, false);

  const reducedMql = window.matchMedia(REDUCED_MOTION_QUERY);
  const onReducedMotionChange = () => {
    if (prefersReducedMotion()) {
      setRunning(false);
      media.classList.remove("is-3d", "is-live");
    } else {
      revealed = false;
      syncPlayback();
    }
  };
  if (reducedMql.addEventListener) {
    reducedMql.addEventListener("change", onReducedMotionChange);
  }

  resize();
  const observer = new IntersectionObserver(
    (entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      syncPlayback();
    },
    { threshold: 0.05 }
  );
  observer.observe(media);
  document.addEventListener("visibilitychange", syncPlayback);
  window.addEventListener("resize", resize);

  // Paint first frame immediately so crossfade from hero.webp is seamless
  renderFrame(0.8);
  syncPlayback();
}
