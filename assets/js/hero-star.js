const NAVY = 0x000213;

const GLASS_VERT = `
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const GLASS_FRAG = `
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vWorld;
uniform vec3 uColor;
uniform vec3 uRim;
uniform vec3 uAccent;
uniform float uTime;
uniform float uOpacity;
uniform float uGlow;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vView);
  float ndv = max(dot(n, v), 0.0);
  float fresnel = pow(1.0 - ndv, 2.15);
  vec3 lightDir = normalize(vec3(0.45, 0.72, 0.55));
  float wrap = max(dot(n, lightDir), 0.0);
  float spec = pow(max(dot(reflect(-lightDir, n), v), 0.0), 48.0);
  float sweep = 0.5 + 0.5 * sin(uTime * 0.7 + vWorld.x * 1.8 + vWorld.y * 1.1);
  vec3 col = uColor * (0.52 + wrap * 0.62);
  col += uRim * fresnel * (1.45 + uGlow * 0.7);
  col += uAccent * sweep * fresnel * 0.42;
  col += vec3(0.95, 0.98, 1.0) * spec * 1.15;
  col += uAccent * pow(max(dot(n, normalize(vec3(0.8, -0.1, 0.4))), 0.0), 6.0) * 0.38;
  float alpha = clamp(uOpacity * (0.42 + fresnel * 0.52 + wrap * 0.16), 0.32, 0.96);
  gl_FragColor = vec4(col, alpha);
}
`;

function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch (err) {
    return false;
  }
}

function crystalStarGeometry(THREE) {
  const outer = 1.22;
  const inner = 0.48;
  const rim = 0.055;
  const peak = 0.46;
  const positions = [];

  const point = (radius, index, offset, z) => {
    const angle = -Math.PI / 2 + offset + (index * Math.PI * 2) / 5;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, z];
  };
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  const frontPeak = [0, 0, peak];
  const backPeak = [0, 0, -peak];
  const outerFront = [];
  const outerBack = [];
  const innerFront = [];
  const innerBack = [];
  for (let i = 0; i < 5; i += 1) {
    outerFront.push(point(outer, i, 0, rim));
    outerBack.push(point(outer, i, 0, -rim));
    innerFront.push(point(inner, i, Math.PI / 5, rim * 1.4));
    innerBack.push(point(inner, i, Math.PI / 5, -rim * 1.4));
  }
  for (let i = 0; i < 5; i += 1) {
    const next = (i + 1) % 5;
    pushTri(frontPeak, outerFront[i], innerFront[i]);
    pushTri(frontPeak, innerFront[i], outerFront[next]);
    pushTri(backPeak, innerBack[i], outerBack[i]);
    pushTri(backPeak, outerBack[next], innerBack[i]);
    pushTri(outerFront[i], outerBack[i], innerFront[i]);
    pushTri(innerFront[i], outerBack[i], innerBack[i]);
    pushTri(innerFront[i], innerBack[i], outerFront[next]);
    pushTri(outerFront[next], innerFront[i], outerBack[next]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function glassMaterial(THREE, options) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(options.color) },
      uRim: { value: new THREE.Color(options.rim) },
      uAccent: { value: new THREE.Color(options.accent) },
      uTime: { value: 0 },
      uOpacity: { value: options.opacity ?? 1 },
      uGlow: { value: 0.4 }
    },
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
    transparent: true,
    depthWrite: options.depthWrite !== false,
    side: THREE.FrontSide
  });
}

function glowTexture(THREE) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, "rgba(210, 228, 255, 0.95)");
  gradient.addColorStop(0.28, "rgba(110, 160, 255, 0.38)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export async function mountHeroStar() {
  const media = document.querySelector(".hero-media");
  const canvas = document.querySelector(".hero-star");
  if (!media || !canvas) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !webglAvailable()) return;

  let THREE;
  try {
    THREE = await import("../vendor/three.module.min.js");
  } catch (err) {
    return;
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
  });
  renderer.setClearColor(NAVY, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  camera.position.set(0.05, 0.06, 6.35);

  const starGroup = new THREE.Group();
  scene.add(starGroup);

  const starGeo = crystalStarGeometry(THREE);
  const starMat = glassMaterial(THREE, {
    color: 0x8fbaff,
    rim: 0xf4f8ff,
    accent: 0xe4b56a,
    opacity: 1,
    depthWrite: true
  });
  const star = new THREE.Mesh(starGeo, starMat);
  starGroup.add(star);

  const innerStar = new THREE.Mesh(
    starGeo,
    new THREE.MeshBasicMaterial({
      color: 0xb9d4ff,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  innerStar.scale.setScalar(0.78);
  starGroup.add(innerStar);

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(starGeo, 18),
    new THREE.LineBasicMaterial({
      color: 0xeaf3ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  starGroup.add(edges);

  const glowMap = glowTexture(THREE);
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowMap,
    color: 0x9ec4ff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  coreGlow.scale.set(2.6, 2.6, 1);
  starGroup.add(coreGlow);

  const goldGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowMap,
    color: 0xe4b56a,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  goldGlow.position.set(0.42, -0.08, 0.35);
  goldGlow.scale.set(1.05, 1.05, 1);
  starGroup.add(goldGlow);

  const ringMat = glassMaterial(THREE, {
    color: 0xb7d2ff,
    rim: 0xffffff,
    accent: 0x9bb8ff,
    opacity: 1,
    depthWrite: true
  });
  const rings = [
    { radius: 1.72, tube: 0.036, tilt: [1.22, 0.18, 0.12], speed: 0.22 },
    { radius: 2.0, tube: 0.028, tilt: [1.05, -0.52, 0.38], speed: -0.16 }
  ].map((spec) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, spec.tube, 20, 240), ringMat.clone());
    mesh.rotation.set(spec.tilt[0], spec.tilt[1], spec.tilt[2]);
    mesh.userData.speed = spec.speed;
    mesh.userData.base = mesh.rotation.clone();
    starGroup.add(mesh);
    return mesh;
  });

  const cubeMat = glassMaterial(THREE, {
    color: 0x9bbcff,
    rim: 0xf3f7ff,
    accent: 0xc4b0ff,
    opacity: 1,
    depthWrite: true
  });
  const cubes = [
    { size: 0.34, radius: 2.28, speed: 0.1, phase: 0.35, y: 0.22, tumble: 0.32 },
    { size: 0.2, radius: 2.05, speed: -0.15, phase: 1.65, y: 0.78, tumble: 0.5 },
    { size: 0.14, radius: 1.86, speed: 0.2, phase: 2.55, y: -0.52, tumble: 0.68 },
    { size: 0.28, radius: 2.34, speed: -0.08, phase: 3.45, y: -0.86, tumble: 0.26 },
    { size: 0.11, radius: 1.64, speed: 0.26, phase: 4.35, y: 0.4, tumble: 0.86 },
    { size: 0.16, radius: 2.14, speed: 0.13, phase: 5.15, y: 0.94, tumble: 0.42 },
    { size: 0.1, radius: 2.42, speed: -0.18, phase: 0.85, y: -0.18, tumble: 0.78 },
    { size: 0.13, radius: 1.96, speed: 0.16, phase: 3.85, y: -0.98, tumble: 0.58 }
  ].map((spec) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(spec.size, spec.size, spec.size), cubeMat.clone());
    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({
        color: 0xdce9ff,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    mesh.add(edge);
    mesh.userData = spec;
    starGroup.add(mesh);
    return mesh;
  });

  const linePairs = [[0, 1], [1, 5], [5, 2], [2, 3], [3, 7], [7, 4], [4, 6], [6, 0]];
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Array(linePairs.length * 6).fill(0), 3));
  const lines = new THREE.LineSegments(
    lineGeo,
    new THREE.LineBasicMaterial({ color: 0xa9c4ff, transparent: true, opacity: 0.3 })
  );
  starGroup.add(lines);

  const sparkleCount = window.innerWidth < 980 ? 80 : 150;
  const sparklePos = new Float32Array(sparkleCount * 3);
  for (let i = 0; i < sparkleCount; i += 1) {
    sparklePos[i * 3] = (Math.random() - 0.5) * 7.4;
    sparklePos[i * 3 + 1] = (Math.random() - 0.5) * 4.6;
    sparklePos[i * 3 + 2] = (Math.random() - 0.5) * 3.4;
  }
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute("position", new THREE.BufferAttribute(sparklePos, 3));
  const sparkles = new THREE.Points(
    sparkleGeo,
    new THREE.PointsMaterial({
      color: 0xd7e6ff,
      size: 0.03,
      map: glowMap,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  scene.add(sparkles);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (event) => {
    pointer.tx = (event.clientX / window.innerWidth - 0.5) * 0.26;
    pointer.ty = (event.clientY / window.innerHeight - 0.5) * 0.16;
  }, { passive: true });

  let running = false;
  let visible = true;
  let frame = 0;
  const start = performance.now();
  let last = start;
  let elapsed = 0;

  const materials = [starMat, ringMat, cubeMat, ...rings.map((ring) => ring.material), ...cubes.map((cube) => cube.material)];

  const resize = () => {
    const width = Math.max(1, media.clientWidth);
    const height = Math.max(1, media.clientHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 980 ? 1.5 : 1.75);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const compact = window.innerWidth < 980;
    camera.position.z = compact ? 7.15 : 6.85;
    starGroup.position.set(compact ? 0.12 : 1.18, compact ? 0.04 : 0.02, 0);
    starGroup.userData.baseScale = compact ? 0.86 : 0.86;
  };

  const setRunning = (next) => {
    if (next === running) return;
    running = next;
    if (running) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const tick = (now) => {
    if (!running) return;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    elapsed += dt;
    const intro = Math.min(1, (now - start) / 1500);
    const ease = 1 - Math.pow(1 - intro, 3);
    const breath = 0.5 + 0.5 * Math.sin(elapsed * 1.2);

    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;

    materials.forEach((mat) => {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uGlow.value = 0.28 + breath * 0.55;
    });

    star.rotation.y = Math.sin(elapsed * 0.16) * 0.1;
    star.rotation.x = Math.sin(elapsed * 0.12) * 0.05;
    innerStar.rotation.copy(star.rotation);
    innerStar.material.opacity = 0.16 + breath * 0.14;
    edges.rotation.copy(star.rotation);
    coreGlow.material.opacity = 0.55 + breath * 0.35;
    goldGlow.material.opacity = 0.28 + (0.5 + 0.5 * Math.sin(elapsed * 0.85)) * 0.28;
    goldGlow.position.x = 0.38 + Math.sin(elapsed * 0.4) * 0.06;

    rings.forEach((ring) => {
      ring.rotation.z = ring.userData.base.z + elapsed * ring.userData.speed;
      ring.rotation.x = ring.userData.base.x + Math.sin(elapsed * 0.18) * 0.025;
    });

    const lineAttr = lineGeo.getAttribute("position");
    cubes.forEach((cube) => {
      const spec = cube.userData;
      const angle = spec.phase + elapsed * spec.speed;
      cube.position.set(
        Math.cos(angle) * spec.radius,
        spec.y + Math.sin(angle * 1.25) * 0.15,
        Math.sin(angle) * spec.radius * 0.7
      );
      cube.rotation.x = elapsed * spec.tumble;
      cube.rotation.y = elapsed * spec.tumble * 0.72;
      cube.scale.setScalar(0.72 + ease * 0.28);
    });
    linePairs.forEach((pair, i) => {
      const a = cubes[pair[0]].position;
      const b = cubes[pair[1]].position;
      lineAttr.setXYZ(i * 2, a.x, a.y, a.z);
      lineAttr.setXYZ(i * 2 + 1, b.x, b.y, b.z);
    });
    lineAttr.needsUpdate = true;
    lines.material.opacity = 0.1 + ease * 0.2;

    sparkles.rotation.y = elapsed * 0.018;
    sparkles.material.opacity = 0.5 + Math.sin(elapsed * 1.6) * 0.2;

    camera.position.x = 0.05 + pointer.x;
    camera.position.y = 0.06 - pointer.y;
    camera.lookAt(starGroup.position.x * 0.4, 0.02, 0);
    starGroup.scale.setScalar((starGroup.userData.baseScale || 0.9) * (0.9 + ease * 0.1));

    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };

  const syncPlayback = () => {
    setRunning(visible && document.visibilityState === "visible");
  };

  resize();
  renderer.render(scene, camera);
  media.classList.add("is-live");

  const observer = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    syncPlayback();
  }, { threshold: 0.08 });
  observer.observe(media);
  document.addEventListener("visibilitychange", syncPlayback);
  window.addEventListener("resize", resize);
  syncPlayback();
}
