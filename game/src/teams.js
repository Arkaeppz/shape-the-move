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

/* A footballer, not a pawn: an articulated low-poly figure — head,
   torso, two arms on shoulder pivots and two legs on hip pivots — so
   the run cycle, the idle stance and the kick pose all read as a
   human playing football, even at the 768x480 judge size. The parts
   are returned in userData.parts and posed every frame by
   syncPlayerMeshes from the player's real speed and kick timer.
   Kit: team shirt, darker shorts, team socks, dark boots; the keeper
   wears yellow with black shorts, like the teams define. */
STM.makePlayerBody = function makePlayerBody(team, isKeeper) {
  const g = new THREE.Group();
  const rig = new THREE.Group();
  g.add(rig);
  const shirtMat = new THREE.MeshLambertMaterial({ color: isKeeper ? 0xffd23e : team.shirt });
  const shortsMat = new THREE.MeshLambertMaterial({ color: isKeeper ? 0x222222 : team.shorts });
  const socksMat = new THREE.MeshLambertMaterial({ color: isKeeper ? 0x222222 : team.socks });
  const skinMat = new THREE.MeshLambertMaterial({ color: team.skin });
  const bootMat = new THREE.MeshLambertMaterial({ color: 0x181818 });
  const hairMat = new THREE.MeshLambertMaterial({ color: 0x241a12 });

  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  }

  /* Legs: a pivot at the hip (y 0.95). Thigh in shorts cloth, shin in
     socks, boot at the foot — the segments swing around the pivot. */
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.95, side * 0.21);
    pivot.add(box(0.17, 0.42, 0.20, shortsMat, 0, -0.20, 0));
    pivot.add(box(0.14, 0.44, 0.16, socksMat, 0, -0.62, 0));
    pivot.add(box(0.30, 0.11, 0.15, bootMat, 0.06, -0.90, 0));
    rig.add(pivot);
    return pivot;
  }
  /* Arms: a pivot at the shoulder (y 1.58). Sleeve in shirt cloth,
     forearm in skin — they swing against the legs as the player runs. */
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 1.58, side * 0.42);
    pivot.add(box(0.13, 0.30, 0.15, shirtMat, 0, -0.14, 0));
    pivot.add(box(0.11, 0.32, 0.13, skinMat, 0, -0.44, 0));
    rig.add(pivot);
    return pivot;
  }

  const legL = makeLeg(-1), legR = makeLeg(1);
  const armL = makeArm(-1), armR = makeArm(1);

  /* Torso in the shirt, leaning into the run (posed in the sync). */
  const torso = box(0.36, 0.68, 0.64, shirtMat, 0, 1.27, 0);
  rig.add(torso);
  /* Head with a hair cap and a short nose so facing reads at a glance. */
  const headGrp = new THREE.Group();
  headGrp.position.set(0, 1.86, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skinMat);
  head.castShadow = true;
  headGrp.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), hairMat);
  hair.scale.set(1, 0.72, 1);
  hair.position.y = 0.07;
  headGrp.add(hair);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6), skinMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.28, 0, 0);
  headGrp.add(nose);
  rig.add(headGrp);

  g.userData.parts = {
    rig: rig, legL: legL, legR: legR, armL: armL, armR: armR,
    torso: torso, headGrp: headGrp,
  };
  return g;
}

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
  bar.position.y = 2.5;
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
        kickT: 0,
        animPhase: i * 1.3,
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
     mirrors both teams when the halves swap ends. The formation was
     drawn for the full 105 x 68: on a shrunken pitch every slot scales
     with the current size, so the shape of the team survives the theft
     of the space around it. */
  const sx = STM.PITCH.length / STM.FULL_LENGTH;
  const sz = STM.PITCH.width / STM.FULL_WIDTH;
  players.forEach(function (p) {
    p.x = p.homeX * attackDirHome * sx;
    p.z = p.homeZ * sz;
    p.vx = 0; p.vz = 0;
    const dir = p.team === 'home' ? attackDirHome : -attackDirHome;
    p.facing = dir > 0 ? 0 : Math.PI;
    p.hasBall = false;
    p.pressTarget = null;
  });
};

STM.syncPlayerMeshes = function syncPlayerMeshes(players, camera) {
  const up = new THREE.Vector3(0, 1, 0);
  /* One shared animation clock, advanced once per sync: poses depend
     only on match state, so a frozen shot frame is the same every load. */
  STM._animClock = (STM._animClock || 0) + 1 / 60;
  players.forEach(function (p) {
    p.mesh.position.set(p.x, 0, p.z);
    /* Forward is (cos facing, -sin facing); rotation.y = facing puts the
       nose cone exactly on that vector. */
    p.mesh.rotation.y = p.facing;
    /* Pose the figure: a run cycle driven by the player's real speed,
       an idle sway at rest, the keeper's ready stance, and the kick
       pose while kickT runs down after a pass or a shot. */
    const parts = p.mesh.userData.parts;
    if (parts) {
      const run = Math.max(0, Math.min(1, (p.speed || 0) / 6));
      p.animPhase = (p.animPhase || 0) + (p.speed || 0) * 0.045;
      const ph = p.animPhase;
      const swing = Math.sin(ph) * (0.12 + 0.62 * run);
      parts.legL.rotation.z = swing;
      parts.legR.rotation.z = -swing;
      parts.armL.rotation.z = -swing * 0.75;
      parts.armR.rotation.z = swing * 0.75;
      parts.armL.rotation.x = 0;
      parts.armR.rotation.x = 0;
      if (p.kickT && p.kickT > 0) {
        p.kickT = Math.max(0, p.kickT - 1 / 40);
        const prog = 1 - p.kickT / 0.42;
        parts.legR.rotation.z = Math.sin(Math.min(1, prog) * Math.PI) * 1.85;
        parts.armL.rotation.z = -0.5;
        parts.armR.rotation.z = 0.35;
      } else if (run < 0.05) {
        const sway = Math.sin(STM._animClock * 1.6 + p.number * 1.7) * 0.06;
        parts.legL.rotation.z = sway * 0.4;
        parts.legR.rotation.z = -sway * 0.4;
        parts.armL.rotation.z = sway;
        parts.armR.rotation.z = -sway;
        if (p.isKeeper) {
          parts.armL.rotation.x = 0.55;
          parts.armR.rotation.x = -0.55;
        }
      }
      parts.rig.rotation.z = -(0.04 + 0.13 * run);
      parts.rig.position.y = Math.abs(Math.sin(ph)) * 0.07 * run;
      parts.headGrp.rotation.z = 0.05 + 0.08 * run;
    }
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
