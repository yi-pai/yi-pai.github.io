const STAR_SPARKS = [
  { x: 0.62, y: 0.38, r: 1.6 },
  { x: 0.71, y: 0.46, r: 2.1 },
  { x: 0.78, y: 0.33, r: 1.4 },
  { x: 0.84, y: 0.52, r: 1.8 },
  { x: 0.68, y: 0.58, r: 1.3 },
  { x: 0.9, y: 0.42, r: 1.5 },
  { x: 0.74, y: 0.28, r: 1.2 },
  { x: 0.81, y: 0.64, r: 1.7 }
];

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function mountHeroFx() {
  const media = document.querySelector(".hero-media");
  const canvas = document.querySelector(".hero-fx");
  if (!media || !canvas || prefersReducedMotion()) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const compact = () => window.innerWidth < 980;
  let width = 0;
  let height = 0;
  let particles = [];
  let running = false;
  let visible = true;
  let frame = 0;
  let start = performance.now();
  let last = start;
  const pointer = { x: 0.72, y: 0.42, tx: 0.72, ty: 0.42 };

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, compact() ? 1.4 : 1.75);
    width = Math.max(1, media.clientWidth);
    height = Math.max(1, media.clientHeight);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = compact() ? 36 : 64;
    particles = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: 0.35 + Math.random() * 0.65,
      s: 0.6 + Math.random() * 1.5,
      p: Math.random() * Math.PI * 2,
      v: 0.012 + Math.random() * 0.03
    }));
  };

  const draw = (now) => {
    if (!running) return;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    const t = (now - start) / 1000;
    const intro = Math.min(1, (now - start) / 1400);
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;

    ctx.clearRect(0, 0, width, height);

    particles.forEach((particle) => {
      particle.p += dt * (0.7 + particle.z);
      particle.y -= dt * particle.v * 0.08;
      if (particle.y < -0.04) particle.y = 1.04;
      const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(particle.p));
      const px = particle.x * width + (pointer.x - 0.5) * 18 * particle.z;
      const py = particle.y * height + (pointer.y - 0.5) * 12 * particle.z;
      ctx.beginPath();
      ctx.fillStyle = `rgba(214, 228, 255, ${0.18 + twinkle * 0.55 * intro})`;
      ctx.arc(px, py, particle.s * particle.z, 0, Math.PI * 2);
      ctx.fill();
    });

    STAR_SPARKS.forEach((spark, index) => {
      const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.4 + index));
      const x = spark.x * width + (pointer.x - 0.5) * 10;
      const y = spark.y * height + (pointer.y - 0.5) * 8;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 16 + pulse * 10);
      glow.addColorStop(0, `rgba(255, 244, 214, ${0.28 * pulse * intro})`);
      glow.addColorStop(0.45, `rgba(158, 196, 255, ${0.12 * pulse * intro})`);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 18 + pulse * 8, 0, Math.PI * 2);
      ctx.fill();
    });

    const sweep = ((t * 0.12) % 1.6) - 0.3;
    const gx = sweep * width;
    const gradient = ctx.createLinearGradient(gx - 80, 0, gx + 80, height);
    gradient.addColorStop(0, "rgba(255,255,255,0)");
    gradient.addColorStop(0.5, `rgba(210, 228, 255, ${0.08 * intro})`);
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    frame = requestAnimationFrame(draw);
  };

  const setRunning = (next) => {
    if (next === running) return;
    running = next;
    if (running) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    } else if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const syncPlayback = () => {
    setRunning(visible && document.visibilityState === "visible");
  };

  window.addEventListener("pointermove", (event) => {
    pointer.tx = event.clientX / window.innerWidth;
    pointer.ty = event.clientY / window.innerHeight;
  }, { passive: true });

  resize();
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
