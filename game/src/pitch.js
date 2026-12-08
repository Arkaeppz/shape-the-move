/* pitch.js — the 3D pitch: mowing stripes, marked areas (boxes, centre circle,
   penalty spots), two goals with nets, floodlights and stadium stands.
   Pitch: 105 x 68 m. Home attacks +x in the first half. */
window.STM = window.STM || {};

STM.PITCH = { length: 105, width: 68, goalWidth: 7.32, goalHeight: 2.44, goalDepth: 2.2 };
STM.HALF_L = STM.PITCH.length / 2;
STM.HALF_W = STM.PITCH.width / 2;

/* THE PITCH SHRINKS — the headline law of this game. A match kicks off
   on the full 105 x 68, and EVERY GOAL steals space: the pitch loses
   6 m of length and 4 m of width per goal, down to a 75 x 48 floor
   after five goals. The goals never shrink — they stay the regulation
   7.32 m, so on the smallest pitch they are relatively far bigger
   targets. STM.PITCH / HALF_L / HALF_W always hold the CURRENT size:
   every rule in the game reads them live, so one setter moves the
   whole game — lines, goals, bounds, formations. */
STM.FULL_LENGTH = 105;
STM.FULL_WIDTH = 68;
STM.SHRINK_PER_GOAL = { length: 6, width: 4 };
STM.MIN_LENGTH = 75;
STM.MIN_WIDTH = 48;

STM.dimsForGoals = function dimsForGoals(goals) {
  return {
    length: Math.max(STM.MIN_LENGTH, STM.FULL_LENGTH - STM.SHRINK_PER_GOAL.length * goals),
    width: Math.max(STM.MIN_WIDTH, STM.FULL_WIDTH - STM.SHRINK_PER_GOAL.width * goals),
  };
};

STM.goalsForDims = function goalsForDims(length, width) {
  const byL = Math.round((STM.FULL_LENGTH - length) / STM.SHRINK_PER_GOAL.length);
  const byW = Math.round((STM.FULL_WIDTH - width) / STM.SHRINK_PER_GOAL.width);
  return Math.max(byL, byW);
};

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

/* The ghost material: the faded lines of a boundary the pitch has
   already shrunk away from. They stay on the turf for the rest of the
   match — the visible record of the space the goals have stolen. */
STM.ghostMaterial = function ghostMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0xeaf4ff, transparent: true, opacity: 0.34, depthWrite: false,
  });
};

/* The glow under the CURRENT boundary: a wide amber bed under the
   white line, so the live edge of the pitch burns against the ghosts. */
STM.glowMaterial = function glowMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0xffb52e, transparent: true, opacity: 0.30, depthWrite: false,
  });
};

STM.addLine = function addLine(group, x1, z1, x2, z2, width, mat) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const geo = new THREE.PlaneGeometry(len, width);
  const mesh = new THREE.Mesh(geo, mat || STM.lineMaterial());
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

/* The markings for ONE pitch size. ghost=true draws only the boundary
   and the halfway line, in the faded ghost material — a size the pitch
   used to be. The live size gets the full set: boundary (with the amber
   glow bed under it), halfway line, centre circle, boxes and spots. */
STM.buildMarkings = function buildMarkings(group, length, width, ghost) {
  const L = length / 2, W = width / 2;
  const mat = ghost ? STM.ghostMaterial() : null;
  if (!ghost) {
    /* The glow bed: the current boundary burns amber under its white. */
    const glow = STM.glowMaterial();
    STM.addLine(group, -L, -W, L, -W, 0.85, glow);
    STM.addLine(group, -L, W, L, W, 0.85, glow);
    STM.addLine(group, -L, -W, -L, W, 0.85, glow);
    STM.addLine(group, L, -W, L, W, 0.85, glow);
  }
  STM.addLine(group, -L, -W, L, -W, 0.24, mat);
  STM.addLine(group, -L, W, L, W, 0.24, mat);
  STM.addLine(group, -L, -W, -L, W, 0.24, mat);
  STM.addLine(group, L, -W, L, W, 0.24, mat);
  STM.addLine(group, 0, -W, 0, W, 0.24, mat);
  if (ghost) return;
  STM.addCircleLine(group, 0, 0, 9.15);
  STM.addSpot(group, 0, 0);

  /* Penalty boxes (16.5 m), six-yard boxes (5.5 m), penalty spots (11 m).
     The box widths clamp to the current width: on the smallest pitch
     the boxes nearly touch the touchlines, which is the point. */
  const boxHalf = Math.min(20.15, W - 2.5);
  const sixHalf = Math.min(9.16, W - 6);
  [-1, 1].forEach(function (s) {
    const gx = s * L;
    STM.addLine(group, gx - s * 16.5, -boxHalf, gx - s * 16.5, boxHalf, 0.24);
    STM.addLine(group, gx - s * 16.5, -boxHalf, gx, -boxHalf, 0.24);
    STM.addLine(group, gx - s * 16.5, boxHalf, gx, boxHalf, 0.24);
    STM.addLine(group, gx - s * 5.5, -sixHalf, gx - s * 5.5, sixHalf, 0.24);
    STM.addLine(group, gx - s * 5.5, -sixHalf, gx, -sixHalf, 0.24);
    STM.addLine(group, gx - s * 5.5, sixHalf, gx, sixHalf, 0.24);
    STM.addSpot(group, gx - s * 11, 0);
    /* Corner arcs. */
    STM.addCircleLine(group, gx, s > 0 ? W : -W, 1, 16);
    STM.addCircleLine(group, gx, s > 0 ? -W : W, 1, 16);
  });
};

/* (Re)build every pitch line for the game's size history: a ghost for
   each size the pitch has shrunk away from, then the live markings. */
STM.rebuildPitchLines = function rebuildPitchLines(game) {
  if (!STM._pitchGroup) return;
  if (STM._linesGroup) {
    STM._pitchGroup.remove(STM._linesGroup);
    STM._linesGroup = null;
  }
  const group = new THREE.Group();
  group.name = 'pitch-lines';
  const history = (game && game.pitchHistory && game.pitchHistory.length)
    ? game.pitchHistory : [[STM.FULL_LENGTH, STM.FULL_WIDTH]];
  for (let i = 0; i < history.length - 1; i++) {
    STM.buildMarkings(group, history[i][0], history[i][1], true);
  }
  const cur = history[history.length - 1];
  STM.buildMarkings(group, cur[0], cur[1], false);
  STM._pitchGroup.add(group);
  STM._linesGroup = group;
};

/* Move the whole game to a new pitch size: the live dims every rule
   reads, the lines (with ghosts), the goals on their new lines, and
   every player and the ball clamped inside the new boundary. */
STM.setPitchSize = function setPitchSize(game, length, width) {
  const histLen = game && game.pitchHistory ? game.pitchHistory.length : 1;
  const changed = STM.PITCH.length !== length || STM.PITCH.width !== width ||
    histLen !== (STM._lastHistoryLen || 1);
  STM.PITCH.length = length;
  STM.PITCH.width = width;
  STM.HALF_L = length / 2;
  STM.HALF_W = width / 2;
  /* Rebuilding the lines allocates fresh geometry: only do it when the
     size or the ghost history actually changed (a plain match reset on
     an already-full pitch must stay free). */
  if (changed) {
    STM.rebuildPitchLines(game);
    STM._lastHistoryLen = histLen;
  }
  if (STM._goalWest) STM._goalWest.position.x = -STM.HALF_L - (-STM.FULL_LENGTH / 2);
  if (STM._goalEast) STM._goalEast.position.x = STM.HALF_L - STM.FULL_LENGTH / 2;
  if (game && game.players) {
    game.players.forEach(function (p) {
      p.x = Math.max(-STM.HALF_L + 0.5, Math.min(STM.HALF_L - 0.5, p.x));
      p.z = Math.max(-STM.HALF_W + 0.5, Math.min(STM.HALF_W - 0.5, p.z));
    });
  }
  if (game && game.ball) {
    game.ball.x = Math.max(-STM.HALF_L, Math.min(STM.HALF_L, game.ball.x));
    game.ball.z = Math.max(-STM.HALF_W, Math.min(STM.HALF_W, game.ball.z));
  }
};

/* Sync the pitch to the score: total goals -> size, with the full
   ghost history rebuilt. Returns the dims now in force. */
STM.syncPitchToScore = function syncPitchToScore(game) {
  const total = game.score.home + game.score.away;
  const history = [];
  for (let g = 0; g <= total; g++) {
    const d = STM.dimsForGoals(g);
    const last = history[history.length - 1];
    if (!last || last[0] !== d.length || last[1] !== d.width) {
      history.push([d.length, d.width]);
    }
    if (d.length === STM.MIN_LENGTH && d.width === STM.MIN_WIDTH) break;
  }
  game.pitchHistory = history;
  const cur = STM.dimsForGoals(total);
  STM.setPitchSize(game, cur.length, cur.width);
  return cur;
};

STM.buildPitch = function buildPitch(scene) {
  const group = new THREE.Group();
  group.name = 'pitch';
  STM._pitchGroup = group;

  /* The turf is always the FULL size: when the pitch shrinks, the
     stolen space stays visible as grass outside the new lines, with
     the ghost boundaries lying on it. */
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(STM.FULL_LENGTH + 14, STM.FULL_WIDTH + 14),
    new THREE.MeshLambertMaterial({ map: STM.makeGrassTexture() })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  group.add(grass);

  STM._linesGroup = null;
  STM.rebuildPitchLines(null);

  /* Goals are built once at the full-size lines and MOVED inward by
     setPitchSize as the pitch shrinks — same posts, same 7.32 m. */
  STM._goalWest = STM.buildGoal(group, -STM.FULL_LENGTH / 2, -1);
  STM._goalEast = STM.buildGoal(group, STM.FULL_LENGTH / 2, 1);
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
