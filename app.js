const video = document.getElementById("video");
const overlay = document.getElementById("overlay");
const fireworks = document.getElementById("fireworks");
const fireworksGlobal = document.getElementById("fireworksGlobal");
const ctx = overlay.getContext("2d");
const fx = fireworksGlobal.getContext("2d");

const btnStart = document.getElementById("btnStart");
const btnStop = document.getElementById("btnStop");
const stateEl = document.getElementById("state");
const handStateEl = document.getElementById("handState");
const fpsEl = document.getElementById("fps");
const music = document.getElementById("music");
const fireworkSfx = document.getElementById("fireworkSfx");

let camera = null;
let lastTs = performance.now();
let running = false;
let fireworksOn = false;
let particles = [];
let rings = [];

function resizeCanvases() {
  const rect = video.getBoundingClientRect();
  overlay.width = rect.width;
  overlay.height = rect.height;
  fireworks.width = rect.width;
  fireworks.height = rect.height;

  fireworksGlobal.width = window.innerWidth;
  fireworksGlobal.height = window.innerHeight;
}

window.addEventListener("resize", resizeCanvases);

function isFingerExtended(landmarks, tip, pip) {
  return landmarks[tip].y < landmarks[pip].y;
}

function isHandOpen(landmarks) {
  const thumbExtended = Math.abs(landmarks[4].x - landmarks[2].x) > 0.04;
  const index = isFingerExtended(landmarks, 8, 6);
  const middle = isFingerExtended(landmarks, 12, 10);
  const ring = isFingerExtended(landmarks, 16, 14);
  const pinky = isFingerExtended(landmarks, 20, 18);
  const extended = [thumbExtended, index, middle, ring, pinky].filter(Boolean).length;
  return extended >= 4;
}

function isFist(landmarks) {
  const index = !isFingerExtended(landmarks, 8, 6);
  const middle = !isFingerExtended(landmarks, 12, 10);
  const ring = !isFingerExtended(landmarks, 16, 14);
  const pinky = !isFingerExtended(landmarks, 20, 18);
  const thumb = Math.abs(landmarks[4].x - landmarks[2].x) < 0.03;
  const folded = [thumb, index, middle, ring, pinky].filter(Boolean).length;
  return folded >= 4;
}

function setFireworks(on) {
  fireworksOn = on;
  if (on) {
    music.play().catch(() => {});
    if (fireworkSfx) fireworkSfx.play().catch(() => {});
    const msg = document.getElementById("nyMessage");
    if (msg) msg.classList.add("show");
  } else {
    music.pause();
    music.currentTime = 0;
    if (fireworkSfx) {
      fireworkSfx.pause();
      fireworkSfx.currentTime = 0;
    }
    const msg = document.getElementById("nyMessage");
    if (msg) msg.classList.remove("show");
  }
}

function spawnFirework() {
  const x = Math.random() * fireworksGlobal.width;
  const y = Math.random() * fireworksGlobal.height * 0.5;
  const count = 60 + Math.floor(Math.random() * 40);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.2 + Math.random() * 4.2;
    const hue = Math.random() * 360;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 90 + Math.random() * 50,
      size: 4 + Math.random() * 4,
      color: `hsl(${hue}, 100%, 65%)`,
      glow: `hsla(${hue}, 100%, 60%, 0.9)`
    });
  }

  // Add a ring shockwave
  rings.push({
    x, y,
    r: 6,
    life: 30 + Math.random() * 20,
    color: `hsla(${Math.random() * 360}, 100%, 70%, 0.9)`
  });

  // Secondary burst
  if (Math.random() < 0.5) {
    setTimeout(() => spawnMiniBurst(x, y), 120 + Math.random() * 180);
  }
}

function spawnMiniBurst(x, y) {
  const count = 20 + Math.floor(Math.random() * 20);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.8 + Math.random() * 2.8;
    const hue = Math.random() * 360;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 50 + Math.random() * 30,
      size: 2.5 + Math.random() * 3,
      color: `hsl(${hue}, 100%, 70%)`,
      glow: `hsla(${hue}, 100%, 65%, 0.8)`
    });
  }
}

function updateFireworks() {
  // soft fade for trails
  fx.fillStyle = "rgba(0, 0, 0, 0.18)";
  fx.fillRect(0, 0, fireworksGlobal.width, fireworksGlobal.height);
  if (fireworksOn && Math.random() < 0.08) spawnFirework();
  particles = particles.filter(p => p.life > 0);
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy + 0.3;
    p.life -= 1;
    fx.globalAlpha = Math.max(0, p.life / 120);
    fx.shadowBlur = 18;
    fx.shadowColor = p.glow || p.color;
    fx.fillStyle = p.color;
    fx.beginPath();
    fx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    fx.fill();
  }
  fx.shadowBlur = 0;

  rings = rings.filter(r => r.life > 0);
  for (const r of rings) {
    r.r += 3.5;
    r.life -= 1;
    fx.globalAlpha = Math.max(0, r.life / 50);
    fx.strokeStyle = r.color;
    fx.lineWidth = 2;
    fx.beginPath();
    fx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    fx.stroke();
  }
  fx.globalAlpha = 1;
  requestAnimationFrame(updateFireworks);
}

const hands = new Hands({
  locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
});

hands.setOptions({
  maxNumHands: 1,
  modelComplexity: 1,
  minDetectionConfidence: 0.6,
  minTrackingConfidence: 0.6
});

hands.onResults((results) => {
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  const now = performance.now();
  const fps = 1000 / (now - lastTs);
  lastTs = now;
  fpsEl.textContent = fps.toFixed(1);

  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    const landmarks = results.multiHandLandmarks[0];
    drawConnectors(ctx, landmarks, HAND_CONNECTIONS, { color: "#8ecae6", lineWidth: 2 });
    drawLandmarks(ctx, landmarks, { color: "#ffb703", lineWidth: 1 });

    const open = isHandOpen(landmarks);
    const fist = isFist(landmarks);

    if (open) {
      handStateEl.textContent = "Open";
      if (!fireworksOn) setFireworks(true);
    } else if (fist) {
      handStateEl.textContent = "Fist";
      if (fireworksOn) setFireworks(false);
    } else {
      handStateEl.textContent = "Unknown";
    }
  } else {
    handStateEl.textContent = "No hand";
  }
});

async function startCamera() {
  if (running) return;
  stateEl.textContent = "Dang chay";
  if (btnStart) btnStart.disabled = true;
  if (btnStop) btnStop.disabled = false;

  const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  video.srcObject = stream;
  await video.play();
  resizeCanvases();

  camera = new Camera(video, {
    onFrame: async () => {
      await hands.send({ image: video });
    },
    width: 1280,
    height: 720
  });

  running = true;
  camera.start();
  requestAnimationFrame(updateFireworks);
}

function stopCamera() {
  if (!running) return;
  stateEl.textContent = "Dung";
  if (btnStart) btnStart.disabled = false;
  if (btnStop) btnStop.disabled = true;

  if (camera) camera.stop();
  if (video.srcObject) {
    video.srcObject.getTracks().forEach(t => t.stop());
    video.srcObject = null;
  }
  setFireworks(false);
  running = false;
}

if (btnStart) btnStart.addEventListener("click", startCamera);
if (btnStop) btnStop.addEventListener("click", stopCamera);

// Auto start on load for the UI-embedded camera
window.addEventListener("load", () => {
  startCamera().catch(() => {
    stateEl.textContent = "Can cap quyen camera";
  });
});
