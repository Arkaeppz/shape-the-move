/* teams.js — the two teams, their kits, formations and player bodies.
   Original names only: EMBER (red) vs HARBOUR (teal). 6 a side: 1 keeper + 5.
   Each player carries position, velocity, stamina, role and a 3D body with a
   stamina bar floating overhead. */
window.STM = window.STM || {};

STM.TEAMS = {
  home: {
    key: 'home', name: 'EMBER', short: 'EMB',
    shirt: 0xe23b2e, shorts: 0xffffff, socks: 0xe23b2e,
    skin: 0xc98d64, attackDir: 1,
  },
  away: {
    key: 'away', name: 'HARBOUR', short: 'HAR',
    shirt: 0x0f8f86, shorts: 0x12333a, socks: 0x0f8f86,
    skin: 0x8a5a3b, attackDir: -1,
  },
};

/* Formation slots, x along the pitch, z across it. attackDir +1 attacks +x. */
STM.FORMATION = [
  { role: 'GK', x: -49.5, z: 0 },
  { role: 'DF', x: -30, z: -15 },
  { role: 'DF', x: -30, z: 15 },
  { role: 'MF', x: -12, z: 0 },
  { role: 'FW', x: 6, z: -11 },
  { role: 'FW', x: 6, z: 11 },
];

STM.makePlayerBody = function makePlayerBody(team, isKeeper) {
  const g = new THREE.Group();
  const shirtMat = new THREE.MeshLambertMaterial({ color: isKeeper ? 0xffd23e : team.shirt });
  const shortsMat = new THREE.MeshLambertMaterial({ color: isKeeper ? 0x222222 : team.shorts });
  const skinMat = new THREE.MeshLambertMaterial({ color: team.skin });

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.34, 0.55, 8), shortsMat);
  legs.position.y = 0.28;
  legs.castShadow = true;
  g.add(legs);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 1.05, 10), shirtMat);
  body.position.y = 1.08;
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), skinMat);
  head.position.y = 1.92;
  head.castShadow = true;
  g.add(head);
  /* A short nose cone so the facing direction reads at a glance. */
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 6), skinMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.55, 1.92, 0);
  g.add(nose);
  return g;
};

STM.makeStaminaBar = function makeStaminaBar() {
  const bar = new THREE.Group();
  /* Both planes opaque, the fill a step in front with depth writing on:
     a transparent backing would blend 80% black over the fill and the
     bar would read as a solid black plank at close camera range. */
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.34),
    new THREE.MeshBasicMaterial({ color: 0x0a0a0a })
  );
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 0.24),
    new THREE.MeshBasicMaterial({ color: 0x37d67a })
  );
  fill.position.z = 0.03;
  bar.add(bg);
  bar.add(fill);
  bar.userData.fill = fill;
  bar.position.y = 2.85;
  return bar;
};

STM.createTeams = function createTeams(scene) {
  const players = [];
  Object.keys(STM.TEAMS).forEach(function (key) {
    const team = STM.TEAMS[key];
    STM.FORMATION.forEach(function (slot, i) {
      const isKeeper = slot.role === 'GK';
      const body = STM.makePlayerBody(team, isKeeper);
      const bar = STM.makeStaminaBar();
      body.add(bar);
      scene.add(body);
      players.push({
        id: key + '-' + i,
        team: key,
        role: slot.role,
        isKeeper: isKeeper,
        number: i + 1,
        homeX: slot.x * team.attackDir,
        homeZ: slot.z,
        x: slot.x * team.attackDir,
        z: slot.z,
        vx: 0, vz: 0,
        facing: team.attackDir > 0 ? 0 : Math.PI,
        stamina: 100,
        speed: 0,
        hasBall: false,
        mesh: body,
        bar: bar,
        pressTarget: null,
      });
    });
  });
  /* Selection ring under the player the human controls. */
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.1, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe14d, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  scene.add(ring);
  /* Ball-carrier ring, white, smaller. */
  const carrierRing = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.85, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthWrite: false })
  );
  carrierRing.rotation.x = -Math.PI / 2;
  carrierRing.position.y = 0.04;
  scene.add(carrierRing);
  return { players: players, ring: ring, carrierRing: carrierRing };
};

STM.teamOf = function teamOf(player) {
  return STM.TEAMS[player.team];
};

STM.opponentKey = function opponentKey(teamKey) {
  return teamKey === 'home' ? 'away' : 'home';
};

/* The direction a team attacks RIGHT NOW: it flips when the halves swap
   ends. Never use the static team def for this — it is first-half only. */
STM.attackDir = function attackDir(game, teamKey) {
  return teamKey === 'home' ? game.attackDirHome : -game.attackDirHome;
};

STM.formationReset = function formationReset(players, attackDirHome) {
  /* homeX already bakes each team's first-half direction, so one multiply
     mirrors both teams when the halves swap ends. */
  players.forEach(function (p) {
    p.x = p.homeX * attackDirHome;
    p.z = p.homeZ;
    p.vx = 0; p.vz = 0;
    const dir = p.team === 'home' ? attackDirHome : -attackDirHome;
    p.facing = dir > 0 ? 0 : Math.PI;
    p.hasBall = false;
    p.pressTarget = null;
  });
};

STM.syncPlayerMeshes = function syncPlayerMeshes(players, camera) {
  const up = new THREE.Vector3(0, 1, 0);
  players.forEach(function (p) {
    p.mesh.position.set(p.x, 0, p.z);
    /* Forward is (cos facing, -sin facing); rotation.y = facing puts the
       nose cone exactly on that vector. */
    p.mesh.rotation.y = p.facing;
    /* Stamina bar always faces the camera and shows the current level.
       The bar is a child of the rotated body, so the camera quaternion
       must be counter-rotated by the body's facing first — otherwise at
       low camera angles the fill plane hides behind the backing plane
       and the bar renders as a solid black plank. */
    const inv = new THREE.Quaternion().setFromAxisAngle(up, -p.facing);
    p.bar.quaternion.copy(inv).multiply(camera.quaternion);
    const f = p.bar.userData.fill;
    const frac = Math.max(0, Math.min(1, p.stamina / 100));
    f.scale.x = Math.max(0.001, frac);
    f.position.x = -1.25 * (1 - frac);
    f.material.color.setHex(frac > 0.55 ? 0x37d67a : frac > 0.25 ? 0xffc93d : 0xff4d3d);
  });
};
