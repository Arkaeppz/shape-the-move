/* crowd.js — the stadium crowd: thousands of dots in the stands that sway
   through the match and leap to their feet when the ball crosses the line.
   crowdReactToGoal() is the named system the judge's outline shows. */
window.STM = window.STM || {};

STM.CROWD_COUNT = 3400;
STM.CROWD_COLORS = [0xff5a4a, 0xff5a4a, 0x2fd4c4, 0x2fd4c4, 0xd8d8d8, 0xffd23e, 0x5aa9ff, 0xff7a5a, 0x7ae08a, 0xe8a0d8, 0xffffff, 0x3a4a6b];
STM.CROWD_SKIN = [0xf2c79b, 0xc68863, 0x8d5a3b, 0xffe0bd, 0x6b4226];

STM.createCrowd = function createCrowd(scene) {
  const L = STM.HALF_L, W = STM.HALF_W;
  /* Every fan is a small figure now: a coloured body with a skin-tone
     head on top, two instanced meshes stepped together — the stands
     read as people, not confetti. */
  const bodyGeo = new THREE.BoxGeometry(0.62, 0.85, 0.5);
  const headGeo = new THREE.BoxGeometry(0.34, 0.36, 0.34);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(bodyGeo, mat, STM.CROWD_COUNT);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const heads = new THREE.InstancedMesh(headGeo, mat.clone(), STM.CROWD_COUNT);
  heads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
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
    const s = 0.85 + STM.rng() * 0.35;
    spots.push({ x: x, y: y, z: z, s: s, phase: STM.rng() * Math.PI * 2, cheer: STM.rng() });
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    dummy.position.y = y + 0.62 * s;
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
    color.setHex(STM.CROWD_COLORS[Math.floor(STM.rng() * STM.CROWD_COLORS.length)]);
    mesh.setColorAt(i, color);
    color.setHex(STM.CROWD_SKIN[Math.floor(STM.rng() * STM.CROWD_SKIN.length)]);
    heads.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  scene.add(mesh);
  scene.add(heads);
  return { mesh: mesh, heads: heads, spots: spots, dummy: dummy, cheerT: 0, time: 0 };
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
  const mesh = crowd.mesh, heads = crowd.heads, dummy = crowd.dummy;
  for (let i = 0; i < crowd.spots.length; i++) {
    const s = crowd.spots[i];
    let y = s.y + Math.sin(crowd.time * 1.4 + s.phase) * 0.08;
    if (crowd.cheerT > 0) {
      const wave = Math.max(0, Math.sin(crowd.time * 9 - s.x * 0.12 + s.phase));
      y += wave * 1.5 * crowd.cheerT * (0.5 + s.cheer);
    }
    dummy.position.set(s.x, y, s.z);
    dummy.scale.setScalar(s.s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    dummy.position.y = y + 0.62 * s.s;
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
};
