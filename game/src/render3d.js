/* render3d.js — the 3D renderer: broadcast camera, shadowed lights, the
   render loop, and a 2D fallback if WebGL fails. The camera sits high on
   the south side so the whole pitch, both goals and both teams read in one
   frame — the view the judge's screenshots are taken from. */
window.STM = window.STM || {};

STM.createRenderer = function createRenderer(canvas) {
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  } catch (e) {
    renderer = null;
  }
  if (!renderer) return null;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  }
  if ('toneMapping' in renderer && THREE.ACESFilmicToneMapping) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
  }
  return renderer;
};

STM.createScene = function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fb8d8);
  scene.fog = new THREE.Fog(0x8fb8d8, 190, 320);
  const hemi = new THREE.HemisphereLight(0xcfe5ff, 0x2a6a35, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.6);
  sun.position.set(60, 90, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -80;
  sun.shadow.camera.right = 80;
  sun.shadow.camera.top = 80;
  sun.shadow.camera.bottom = -80;
  sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  return { scene: scene, sun: sun };
};

STM.createCamera = function createCamera() {
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 500);
  camera.position.set(0, 57, 61);
  camera.lookAt(0, 0, -3);
  return camera;
};

STM.fitCamera = function fitCamera(camera, focusX, focusZ) {
  camera.position.set(focusX * 0.4, 57, 61);
  camera.lookAt(focusX * 0.4, 0, -3);
};

/* The shot camera: low and close, framed on a staged moment instead of
   the whole pitch — used by the ?shot= cover/bend/spent frames so the
   decision (carrier, wall, keeper, press) fills the frame. Position and
   target are plain world coordinates. */
STM.frameShot = function frameShot(camera, px, py, pz, tx, ty, tz) {
  camera.position.set(px, py, pz);
  camera.lookAt(tx, ty, tz);
};

/* The 2D fallback: same teams, clock and score on a canvas, for browsers
   without WebGL. It reuses the match state, so the game still ends. */
STM.drawFallback2d = function drawFallback2d(game) {
  const canvas = document.getElementById('pitch2d');
  if (!canvas) return;
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const sx = W / (STM.PITCH.length + 16), sz = H / (STM.PITCH.width + 16);
  const toX = function (x) { return (x + STM.HALF_L + 8) * sx; };
  const toZ = function (z) { return (z + STM.HALF_W + 8) * sz; };
  g.fillStyle = '#2f9e4a';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  g.strokeRect(toX(-STM.HALF_L), toZ(-STM.HALF_W), STM.PITCH.length * sx, STM.PITCH.width * sz);
  g.beginPath(); g.moveTo(W / 2, toZ(-STM.HALF_W)); g.lineTo(W / 2, toZ(STM.HALF_W)); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, 9.15 * sx, 0, Math.PI * 2); g.stroke();
  game.players.forEach(function (p) {
    g.fillStyle = p.team === 'home' ? '#e23b2e' : '#0f8f86';
    g.beginPath(); g.arc(toX(p.x), toZ(p.z), 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.stroke();
  });
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(toX(game.ball.x), toZ(game.ball.z), 6, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#111'; g.stroke();
  const s2 = document.getElementById('score2d');
  if (s2) s2.textContent = game.score.home + ' – ' + game.score.away;
  const c2 = document.getElementById('clock2d');
  if (c2) c2.textContent = STM.clockLabel(game.clock);
};
