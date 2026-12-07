/* pitch.js — the 3D pitch: mowing stripes, marked areas (boxes, centre circle,
   penalty spots), two goals with nets, floodlights and stadium stands.
   Pitch: 105 x 68 m. Home attacks +x in the first half. */
window.STM = window.STM || {};

STM.PITCH = { length: 105, width: 68, goalWidth: 7.32, goalHeight: 2.44, goalDepth: 2.2 };
STM.HALF_L = STM.PITCH.length / 2;
STM.HALF_W = STM.PITCH.width / 2;

STM.makeGrassTexture = function makeGrassTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 664;
  const g = c.getContext('2d');
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 === 0 ? '#2f9e4a' : '#2a8f42';
    g.fillRect(Math.floor(i * c.width / stripes), 0, Math.ceil(c.width / stripes), c.height);
  }
  /* Mowing speckle so the grass reads as turf, not flat paint. */
  for (let i = 0; i < 9000; i++) {
    const x = STM.rng() * c.width, y = STM.rng() * c.height;
    g.fillStyle = STM.rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,60,0,0.07)';
    g.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
};

STM.makeNetTexture = function makeNetTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 2;
  for (let i = 0; i <= 64; i += 8) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  return tex;
};

STM.lineMaterial = function lineMaterial() {
  return new THREE.MeshBasicMaterial({ color: 0xffffff });
};

STM.addLine = function addLine(group, x1, z1, x2, z2, width) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const geo = new THREE.PlaneGeometry(len, width);
  const mesh = new THREE.Mesh(geo, STM.lineMaterial());
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
  mesh.position.set((x1 + x2) / 2, 0.02, (z1 + z2) / 2);
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
};

STM.addCircleLine = function addCircleLine(group, cx, cz, radius, segments) {
  const geo = new THREE.RingGeometry(radius - 0.12, radius + 0.12, segments || 64);
  const mesh = new THREE.Mesh(geo, STM.lineMaterial());
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(cx, 0.02, cz);
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
};

STM.addSpot = function addSpot(group, x, z) {
  const geo = new THREE.CircleGeometry(0.28, 20);
  const mesh = new THREE.Mesh(geo, STM.lineMaterial());
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.02, z);
  group.add(mesh);
  return mesh;
};

STM.buildPitch = function buildPitch(scene) {
  const P = STM.PITCH;
  const group = new THREE.Group();
  group.name = 'pitch';

  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(P.length + 14, P.width + 14),
    new THREE.MeshLambertMaterial({ map: STM.makeGrassTexture() })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  group.add(grass);

  /* Marked areas: boundary, halfway line, centre circle + spot. */
  const L = STM.HALF_L, W = STM.HALF_W;
  STM.addLine(group, -L, -W, L, -W, 0.24);
  STM.addLine(group, -L, W, L, W, 0.24);
  STM.addLine(group, -L, -W, -L, W, 0.24);
  STM.addLine(group, L, -W, L, W, 0.24);
  STM.addLine(group, 0, -W, 0, W, 0.24);
  STM.addCircleLine(group, 0, 0, 9.15);
  STM.addSpot(group, 0, 0);

  /* Penalty boxes (16.5 m), six-yard boxes (5.5 m), penalty spots (11 m). */
  [-1, 1].forEach(function (s) {
    const gx = s * L;
    STM.addLine(group, gx - s * 16.5, -20.15, gx - s * 16.5, 20.15, 0.24);
    STM.addLine(group, gx - s * 16.5, -20.15, gx, -20.15, 0.24);
    STM.addLine(group, gx - s * 16.5, 20.15, gx, 20.15, 0.24);
    STM.addLine(group, gx - s * 5.5, -9.16, gx - s * 5.5, 9.16, 0.24);
    STM.addLine(group, gx - s * 5.5, -9.16, gx, -9.16, 0.24);
    STM.addLine(group, gx - s * 5.5, 9.16, gx, 9.16, 0.24);
    STM.addSpot(group, gx - s * 11, 0);
    /* Corner arcs. */
    STM.addCircleLine(group, gx, s > 0 ? W : -W, 1, 16);
    STM.addCircleLine(group, gx, s > 0 ? -W : W, 1, 16);
  });

  STM.buildGoal(group, -L, -1);
  STM.buildGoal(group, L, 1);
  STM.buildFloodlights(group);
  STM.buildStands(group);
  scene.add(group);
  return group;
};

STM.buildGoal = function buildGoal(group, x, facing) {
  const P = STM.PITCH;
  const goal = new THREE.Group();
  goal.name = facing < 0 ? 'goal-west' : 'goal-east';
  const postMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const postGeo = new THREE.CylinderGeometry(0.12, 0.12, P.goalHeight, 12);
  [-P.goalWidth / 2, P.goalWidth / 2].forEach(function (z) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(x, P.goalHeight / 2, z);
    post.castShadow = true;
    goal.add(post);
  });
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, P.goalWidth + 0.24, 12), postMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(x, P.goalHeight, 0);
  bar.castShadow = true;
  goal.add(bar);

  /* Net: back, top and sides, translucent grid so the ball reads inside it. */
  const netMat = new THREE.MeshBasicMaterial({
    map: STM.makeNetTexture(), transparent: true, opacity: 0.55,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(P.goalWidth, P.goalHeight), netMat);
  back.position.set(x + facing * P.goalDepth, P.goalHeight / 2, 0);
  goal.add(back);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(P.goalDepth, P.goalWidth), netMat);
  top.rotation.x = -Math.PI / 2;
  top.position.set(x + facing * P.goalDepth / 2, P.goalHeight, 0);
  goal.add(top);
  [-P.goalWidth / 2, P.goalWidth / 2].forEach(function (z) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(P.goalDepth, P.goalHeight), netMat);
    side.position.set(x + facing * P.goalDepth / 2, P.goalHeight / 2, z);
    goal.add(side);
  });
  group.add(goal);
  return goal;
};

STM.buildFloodlights = function buildFloodlights(group) {
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x2c3440 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff6c9 });
  const L = STM.HALF_L + 12, W = STM.HALF_W + 12;
  [[-L, -W], [L, -W], [-L, W], [L, W]].forEach(function (p) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 26, 8), poleMat);
    pole.position.set(p[0], 13, p[1]);
    group.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.6, 0.5), lampMat);
    head.position.set(p[0], 26.4, p[1]);
    head.lookAt(0, 0, 0);
    group.add(head);
  });
};

STM.buildStands = function buildStands(group) {
  const standMat = new THREE.MeshLambertMaterial({ color: 0x27313d });
  const stepMat = new THREE.MeshLambertMaterial({ color: 0x35424f });
  const L = STM.HALF_L, W = STM.HALF_W;
  /* Four banks: two long sides, two ends. Each a dark base + stepped rows. */
  const banks = [
    { x: 0, z: -(W + 16), w: L * 2 + 40, d: 12, rot: 0 },
    { x: 0, z: W + 16, w: L * 2 + 40, d: 12, rot: 0 },
    { x: -(L + 16), z: 0, w: W * 2 + 16, d: 12, rot: Math.PI / 2 },
    { x: L + 16, z: 0, w: W * 2 + 16, d: 12, rot: Math.PI / 2 },
  ];
  banks.forEach(function (b) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(b.w, 3, b.d), standMat);
    base.position.set(b.x, 1.5, b.z);
    base.rotation.y = b.rot;
    group.add(base);
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(b.w - 2, 1.1, 2.6), stepMat);
      const off = (s - 1) * 2.7;
      step.position.set(
        b.x + (b.rot === 0 ? 0 : -off * Math.sign(b.x || 1)),
        3.4 + s * 1.1,
        b.z + (b.rot === 0 ? -off * Math.sign(b.z || 1) : 0)
      );
      step.rotation.y = b.rot;
      group.add(step);
    }
  });
};
