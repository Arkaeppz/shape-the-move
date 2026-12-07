/* input.js — keyboard + mouse. WASD/arrows move the selected player, Space/J
   passes, K/Enter shoots, Shift sprints, Tab switches, R restarts, click
   passes toward the clicked point. */
window.STM = window.STM || {};

STM.createInput = function createInput(canvas, game) {
  const input = {
    up: false, down: false, left: false, right: false,
    sprint: false, passQueued: false, shootQueued: false,
    switchQueued: false, restartQueued: false,
    clickX: null, clickZ: null,
  };
  const keys = {};
  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    keys[e.code] = true;
    STM.readKeys(input, keys);
    if (e.code === 'Space' || e.code === 'KeyJ') { input.passQueued = true; e.preventDefault(); }
    if (e.code === 'KeyK' || e.code === 'Enter') { input.shootQueued = true; e.preventDefault(); }
    if (e.code === 'Tab') { input.switchQueued = true; e.preventDefault(); }
    if (e.code === 'KeyR') { input.restartQueued = true; }
  });
  window.addEventListener('keyup', function (e) {
    keys[e.code] = false;
    STM.readKeys(input, keys);
  });
  canvas.addEventListener('mousedown', function (e) {
    /* Click-to-pass: convert the click to a pitch point via the camera ray. */
    if (!game || !game.renderer) return;
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    const hit = STM.screenToPitch(game, nx, ny);
    if (hit) { input.clickX = hit.x; input.clickZ = hit.z; input.passQueued = true; }
  });
  return input;
};

STM.readKeys = function readKeys(input, keys) {
  input.up = !!(keys.KeyW || keys.ArrowUp);
  input.down = !!(keys.KeyS || keys.ArrowDown);
  input.left = !!(keys.KeyA || keys.ArrowLeft);
  input.right = !!(keys.KeyD || keys.ArrowRight);
  input.sprint = !!(keys.ShiftLeft || keys.ShiftRight);
};

STM.moveVector = function moveVector(input) {
  let x = 0, z = 0;
  if (input.up) z -= 1;
  if (input.down) z += 1;
  if (input.left) x -= 1;
  if (input.right) x += 1;
  const len = Math.hypot(x, z) || 1;
  return { x: x / len, z: z / len, active: x !== 0 || z !== 0 };
};

/* Map a normalised screen point onto the pitch plane (y = 0). */
STM.screenToPitch = function screenToPitch(game, nx, ny) {
  const cam = game.renderer.camera;
  const ray = new THREE.Raycaster();
  ray.setFromCamera({ x: nx, y: ny }, cam);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  if (!ray.ray.intersectPlane(plane, hit)) return null;
  return { x: hit.x, z: hit.z };
};
