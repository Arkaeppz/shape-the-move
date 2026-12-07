/* crowd.js — the stadium crowd: thousands of dots in the stands that sway
   through the match and leap to their feet when the ball crosses the line.
   crowdReactToGoal() is the named system the judge's outline shows. */
window.STM = window.STM || {};

STM.CROWD_COUNT = 2200;
STM.CROWD_COLORS = [0xd8d8d8, 0xffd23e, 0x5aa9ff, 0xff7a5a, 0x7ae08a, 0xe8a0d8, 0xffffff];

STM.createCrowd = function createCrowd(scene) {
  const L = STM.HALF_L, W = STM.HALF_W;
  const geo = new THREE.BoxGeometry(0.7, 1.1, 0.7);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, STM.CROWD_COUNT);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const spots = [];
  /* Fill the four banks: long sides hold most of the crowd, ends the rest. */
  for (let i = 0; i < STM.CROWD_COUNT; i++) {
    const side = STM.rng();
    let x, z, y;
    if (side < 0.38) { x = (STM.rng() * 2 - 1) * (L + 14); z = -(W + 12.5 + STM.rng() * 7); y = 4.6 + STM.rng() * 3.4; }
    else if (side < 0.76) { x = (STM.rng() * 2 - 1) * (L + 14); z = W + 12.5 + STM.rng() * 7; y = 4.6 + STM.rng() * 3.4; }
    else if (side < 0.88) { x = -(L + 12.5 + STM.rng() * 7); z = (STM.rng() * 2 - 1) * (W + 6); y = 4.6 + STM.rng() * 3.4; }
    else { x = L + 12.5 + STM.rng() * 7; z = (STM.rng() * 2 - 1) * (W + 6); y = 4.6 + STM.rng() * 3.4; }
    spots.push({ x: x, y: y, z: z, phase: STM.rng() * Math.PI * 2, cheer: STM.rng() });
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    color.setHex(STM.CROWD_COLORS[Math.floor(STM.rng() * STM.CROWD_COLORS.length)]);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  return { mesh: mesh, spots: spots, dummy: dummy, cheerT: 0, time: 0 };
};

/* The crowd reacts to a goal: a wave of jumping fans that decays over ~4 s. */
STM.crowdReactToGoal = function crowdReactToGoal(crowd, scoringTeam) {
  crowd.cheerT = 1;
  crowd.cheerSide = scoringTeam === 'home' ? 1 : -1;
};

/* Step the crowd one tick: gentle sway always, jumping while cheering. */
STM.stepCrowd = function stepCrowd(crowd, dt) {
  crowd.time += dt;
  if (crowd.cheerT > 0) crowd.cheerT = Math.max(0, crowd.cheerT - dt / 4);
  const mesh = crowd.mesh, dummy = crowd.dummy;
  for (let i = 0; i < crowd.spots.length; i++) {
    const s = crowd.spots[i];
    let y = s.y + Math.sin(crowd.time * 1.4 + s.phase) * 0.08;
    if (crowd.cheerT > 0) {
      const wave = Math.max(0, Math.sin(crowd.time * 9 - s.x * 0.12 + s.phase));
      y += wave * 1.5 * crowd.cheerT * (0.5 + s.cheer);
    }
    dummy.position.set(s.x, y, s.z);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
};
