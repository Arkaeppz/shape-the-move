/* game.js — THE PITCH SHRINKS: the match state machine, the main loop, the
   human control wiring and the headless full-match autotest.
   States: kickoff -> play -> goal -> kickoff ... halftime -> kickoff ...
   fulltime (result screen). The clock runs only while the ball is live. */
window.STM = window.STM || {};

STM.createGame = function createGame() {
  const canvas = document.getElementById('pitch3d');
  const renderer = STM.createRenderer(canvas);
  const game = {
    canvas: canvas,
    renderer: null,
    scene: null,
    camera: null,
    players: [],
    ring: null,
    carrierRing: null,
    ball: null,
    crowd: null,
    scoreboard: STM.createScoreboard(),
    input: null,
    clock: STM.createClock(),
    score: { home: 0, away: 0 },
    goals: [],
    pitchHistory: [[STM.FULL_LENGTH, STM.FULL_WIDTH]],
    stats: { passes: 0, attackingPasses: 0, tackles: 0, shots: 0, saves: 0, peakShape: 0 },
    shape: 0,
    movePasses: 0,
    lastFlash: null,
    state: 'kickoff',
    stateT: 0,
    half: 1,
    attackDirHome: 1,
    kickoffTeam: 'home',
    selected: null,
    aiControl: { home: false, away: true },
    passInFlight: null,
    lastShot: null,
    shotMode: false,
    framesRendered: 0,
    pressTimer: 0,
    fallback2d: false,
  };
  if (!renderer) {
    game.fallback2d = true;
    document.getElementById('fallback').classList.remove('hidden');
    document.getElementById('hud').classList.add('hidden');
    canvas.classList.add('hidden');
  } else {
    const built = STM.createScene();
    game.scene = built.scene;
    game.camera = STM.createCamera();
    game.renderer = {
      renderer: renderer, scene: built.scene, camera: game.camera,
      render: function () { renderer.render(built.scene, game.camera); },
    };
    STM.buildPitch(built.scene);
    const teams = STM.createTeams(built.scene);
    game.players = teams.players;
    game.ring = teams.ring;
    game.carrierRing = teams.carrierRing;
    game.ball = STM.createBall(built.scene);
    game.crowd = STM.createCrowd(built.scene);
  }
  game.input = STM.createInput(canvas, game);
  return game;
};

STM.resetMatch = function resetMatch(game, kickoffTeam) {
  game.score = { home: 0, away: 0 };
  game.goals = [];
  /* A new match starts on the full-size pitch: no ghosts, no theft yet.
     The pitch must be restored BEFORE the formation reset below, which
     scales its slots by the current size. */
  game.pitchHistory = [[STM.FULL_LENGTH, STM.FULL_WIDTH]];
  if (game.scene) STM.syncPitchToScore(game);
  game.stats = { passes: 0, attackingPasses: 0, tackles: 0, shots: 0, saves: 0, peakShape: 0 };
  game.shape = 0;
  game.movePasses = 0;
  game.passInFlight = null;
  game.lastShot = null;
  game.half = 1;
  game.attackDirHome = 1;
  game.kickoffTeam = kickoffTeam || 'home';
  game.clock = STM.createClock();
  game.clock.state = 'kickoff';
  game.state = 'kickoff';
  game.stateT = 0;
  STM.formationReset(game.players, game.attackDirHome);
  game.players.forEach(function (p) { p.stamina = 100; });
  STM.resetBall(game.ball, 0, 0);
  const kicker = game.players.find(function (p) {
    return p.team === game.kickoffTeam && p.role === 'MF';
  });
  if (kicker) {
    /* The kicker stands over the ball at the centre spot for kickoff. */
    kicker.x = 0; kicker.z = -1.5;
    const dir = kicker.team === 'home' ? game.attackDirHome : -game.attackDirHome;
    kicker.facing = dir > 0 ? 0 : Math.PI;
    STM.takeBall(game, kicker);
  }
  game.selected = game.players.find(function (p) {
    return p.team === 'home' && p.role === 'MF';
  });
  STM.hideResult(game);
  STM.hideBanner(game);
  STM.updateScoreHud(game);
  STM.updateShapeHud(game);
  STM.updateLawHud(game);
  STM.updatePitchHud(game);
  STM.hideDilemma(game);
  if (game.fallback2d) STM.drawFallback2d(game);
};

STM.kickoffReset = function kickoffReset(game, kickoffTeam) {
  game.kickoffTeam = kickoffTeam;
  game.passInFlight = null;
  game.lastShot = null;
  game.shape = 0;
  game.movePasses = 0;
  STM.formationReset(game.players, game.attackDirHome);
  STM.resetBall(game.ball, 0, 0);
  const kicker = game.players.find(function (p) {
    return p.team === kickoffTeam && p.role === 'MF';
  });
  if (kicker) {
    /* The kicker stands over the ball at the centre spot for kickoff. */
    kicker.x = 0; kicker.z = -1.5;
    const dir = kicker.team === 'home' ? game.attackDirHome : -game.attackDirHome;
    kicker.facing = dir > 0 ? 0 : Math.PI;
    STM.takeBall(game, kicker);
  }
  game.selected = game.players.find(function (p) {
    return p.team === 'home' && p.role === 'MF';
  });
  game.state = 'kickoff';
  game.stateT = 0;
  game.clock.running = false;
  game.clock.state = 'play';
  STM.updateScoreHud(game);
};

STM.onGoal = function onGoal(game, scoringTeam) {
  game.score[scoringTeam]++;
  const scorerName = scoringTeam === 'home' ? 'Ember #9' : 'Harbour #10';
  game.goals.push({ team: scoringTeam, scorerName: scorerName, at: game.clock.seconds });
  STM.crowdReactToGoal(game.crowd, scoringTeam);
  /* THE LAW LANDS: the goal steals space. The lines move in, the old
     boundary stays behind as a ghost, and the banner announces the
     true new size — the arithmetic is the celebration. */
  const dims = STM.syncPitchToScore(game);
  const total = game.score.home + game.score.away;
  if (total <= 5) {
    STM.showBanner(game, 'GOAL! THE PITCH SHRINKS TO ' + dims.length + ' × ' + dims.width, false);
  } else {
    STM.showBanner(game, 'GOAL! THE PITCH CAN SHRINK NO MORE', false);
  }
  STM.updatePitchHud(game);
  STM.updateScoreHud(game);
  game.state = 'goal';
  game.stateT = 0;
  game.clock.running = false;
  game.passInFlight = null;
};

STM.onOut = function onOut(game) {
  /* Throw-in: ball back on the touchline, to the team that did not touch
     it last. No stoppage state — play resumes at once. */
  const ball = game.ball;
  ball.x = Math.max(-STM.HALF_L + 1, Math.min(STM.HALF_L - 1, ball.x));
  ball.z = Math.max(-STM.HALF_W + 1, Math.min(STM.HALF_W - 1, ball.z));
  ball.y = STM.BALL_RADIUS;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  const taker = STM.nearestToBall(game.players,
    STM.opponentKey(ball.lastTouch || 'away'), ball);
  if (taker) STM.takeBall(game, taker);
  STM.showBanner(game, 'THROW-IN', true);
};

STM.stepHuman = function stepHuman(game, dt) {
  const input = game.input;
  const sel = game.selected;
  if (!sel) return;
  const mv = STM.moveVector(input);
  if (mv.active) {
    const speed = STM.playerSpeed(sel, input.sprint);
    sel.x += mv.x * speed * dt;
    sel.z += mv.z * speed * dt;
    sel.facing = Math.atan2(-mv.z, mv.x);
    sel.speed = speed;
    if (input.sprint && STM.canSprint(sel)) STM.drainStamina(sel, STM.STAMINA_SPRINT_DRAIN * dt);
    else STM.regenStamina(sel, dt, true);
  } else {
    STM.regenStamina(sel, dt, false);
    sel.speed = 0;
  }
  /* Keep the selected player on the pitch. */
  sel.x = Math.max(-STM.HALF_L - 2, Math.min(STM.HALF_L + 2, sel.x));
  sel.z = Math.max(-STM.HALF_W - 2, Math.min(STM.HALF_W + 2, sel.z));
  if (input.switchQueued) {
    input.switchQueued = false;
    STM.cycleSelected(game);
  }
  if (input.passQueued) {
    input.passQueued = false;
    if (sel.hasBall) STM.humanPass(game, sel);
  }
  if (input.shootQueued) {
    input.shootQueued = false;
    if (sel.hasBall) STM.shapeShot(game, sel);
  }
  if (input.restartQueued) {
    input.restartQueued = false;
    if (game.clock.state === 'fulltime') STM.resetMatch(game, 'home');
  }
};

STM.humanPass = function humanPass(game, passer) {
  const input = game.input;
  let dirX, dirZ;
  if (input.clickX !== null && input.clickZ !== null) {
    const dx = input.clickX - passer.x, dz = input.clickZ - passer.z;
    const d = Math.hypot(dx, dz) || 1;
    dirX = dx / d; dirZ = dz / d;
    input.clickX = null; input.clickZ = null;
  } else {
    const mv = STM.moveVector(input);
    dirX = mv.active ? mv.x : Math.cos(passer.facing);
    dirZ = mv.active ? mv.z : -Math.sin(passer.facing);
  }
  const target = STM.choosePassTarget(passer, game.players, dirX, dirZ,
    STM.attackDir(game, passer.team));
  if (target) STM.startPass(game, passer, target);
};

STM.cycleSelected = function cycleSelected(game) {
  const ball = game.ball;
  const home = game.players.filter(function (p) { return p.team === 'home'; });
  home.sort(function (a, b) {
    return Math.hypot(a.x - ball.x, a.z - ball.z) - Math.hypot(b.x - ball.x, b.z - ball.z);
  });
  const i = home.indexOf(game.selected);
  game.selected = home[(i + 1) % home.length];
};

STM.autoSelect = function autoSelect(game) {
  const ball = game.ball;
  if (ball.owner && ball.owner.team === 'home') {
    game.selected = ball.owner;
    return;
  }
  if (!ball.owner) {
    const near = STM.nearestToBall(game.players, 'home', ball);
    if (near && near !== game.selected) game.selected = near;
  }
};

STM.stepLooseBall = function stepLooseBall(game) {
  const ball = game.ball;
  if (ball.owner || game.passInFlight) return;
  if (STM.ballSpeed(ball) > 3) return;
  game.players.forEach(function (p) {
    if (Math.hypot(p.x - ball.x, p.z - ball.z) < 1.2) STM.takeBall(game, p);
  });
};

STM.update = function update(game, dt) {
  const clock = game.clock;
  if (game.state === 'kickoff') {
    game.stateT += dt;
    if (game.stateT >= 1.0) {
      game.state = 'play';
      clock.state = 'play';
      clock.running = true;
      STM.hideBanner(game);
    }
    return;
  }
  if (game.state === 'goal') {
    game.stateT += dt;
    if (game.stateT >= 3.0) {
      STM.hideBanner(game);
      STM.kickoffReset(game, STM.opponentKey(game.goals[game.goals.length - 1].team));
    }
    return;
  }
  if (game.state === 'halftime') {
    game.stateT += dt;
    if (game.stateT >= 4.0) {
      STM.hideBanner(game);
      game.half = 2;
      game.clock.half = 2;
      game.attackDirHome = -1;
      STM.kickoffReset(game, 'away');
    }
    return;
  }
  if (game.state === 'fulltime' || game.state !== 'play') return;

  /* Live play. */
  const mark = STM.stepClock(clock, dt);
  if (mark === 'halftime') {
    game.state = 'halftime';
    game.stateT = 0;
    STM.showBanner(game, 'HALF TIME', true);
    return;
  }
  if (mark === 'fulltime') {
    game.state = 'fulltime';
    clock.state = 'fulltime';
    STM.showBanner(game, 'FULL TIME', true);
    STM.showResult(game);
    STM.updateScoreHud(game);
    return;
  }
  game.stats.peakShape = Math.max(game.stats.peakShape, game.shape);
  /* Shape is locked while the move lives — no decay. It is spent by the
     shot or lost on the turnover, never by the clock. Carrying the ball
     is what costs: the carrier drains, doubled from the 4th pass. */
  STM.drainCarrier(game, dt);

  /* Human control, then AI for the teams it drives. */
  if (!game.aiControl.home) STM.stepHuman(game, dt);
  STM.stepAI(game, dt);
  STM.autoSelect(game);

  /* Pressing: the defending team hunts the carrier twice a second. */
  game.pressTimer += dt;
  if (game.pressTimer > 0.5) {
    game.pressTimer = 0;
    const carrier = game.ball.owner;
    if (carrier) STM.triggerPress(game, STM.opponentKey(carrier.team));
  }
  STM.stepPress(game, dt);
  STM.stepPass(game, dt);

  /* Dribble: the ball rides just ahead of its carrier. */
  const owner = game.ball.owner;
  if (owner) {
    game.ball.x = owner.x + Math.cos(owner.facing) * 0.9;
    game.ball.z = owner.z - Math.sin(owner.facing) * 0.9;
    game.ball.y = STM.BALL_RADIUS;
  } else {
    const res = STM.stepBall(game.ball, dt);
    if (res === 'goal-home') STM.onGoal(game, 'home');
    else if (res === 'goal-away') STM.onGoal(game, 'away');
    else if (res === 'out') STM.onOut(game);
  }
  /* Keeper save: a live shot that reaches the keeper's dive reach is
     resolved by the odds the move's Shape bought (stepKeeperClaim) — a
     Shape-0 shot is claimed ~9 times in 10, a full-bend shot beats him
     ~9 times in 10. */
  STM.stepKeeperClaim(game, dt);
  STM.stepLooseBall(game);

  /* Selection + carrier rings follow their players. */
  if (game.selected && game.ring) {
    game.ring.position.set(game.selected.x, 0.04, game.selected.z);
    game.ring.visible = !game.aiControl.home;
  }
  if (owner && game.carrierRing) {
    game.carrierRing.position.set(owner.x, 0.04, owner.z);
    game.carrierRing.visible = true;
  } else if (game.carrierRing) {
    game.carrierRing.visible = false;
  }
  /* HUD refresh, throttled: the clock only changes once a second. */
  game.hudTimer = (game.hudTimer || 0) + dt;
  if (game.hudTimer > 0.25) {
    game.hudTimer = 0;
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
    STM.updatePitchHud(game);
  }
  if (game.fallback2d) STM.drawFallback2d(game);
};

STM.render = function render(game) {
  /* The ball mesh follows the ball every frame, owned or loose. */
  if (game.ball) {
    game.ball.mesh.position.set(game.ball.x, game.ball.y, game.ball.z);
    game.ball.shadowBlob.position.set(game.ball.x, 0.03, game.ball.z);
    game.ball.ballRing.position.set(game.ball.x, 0.04, game.ball.z);
  }
  if (game.renderer) game.renderer.render();
  game.framesRendered++;
  if (game.shotMode && game.framesRendered >= 2) window.__shotReady = true;
};

/* Headless full-match playtest: both teams AI-driven, fixed 60 Hz steps,
   no rendering. Returns the match summary for the CDP harness. */
STM.runFullMatch = function runFullMatch(game, seed) {
  STM.reseed(seed || 7);
  STM.resetMatch(game, 'home');
  game.aiControl = { home: true, away: true };
  let steps = 0;
  const maxSteps = 60000;
  while (game.clock.state !== 'fulltime' && steps < maxSteps) {
    STM.update(game, 1 / 60);
    steps++;
  }
  const bad = game.players.some(function (p) {
    return !isFinite(p.x) || !isFinite(p.z) || !isFinite(p.stamina);
  });
  return {
    finalState: game.clock.state,
    steps: steps,
    simSeconds: steps / 60,
    score: { home: game.score.home, away: game.score.away },
    goals: game.goals.map(function (g) { return g.team + '@' + Math.round(g.at) + 's'; }),
    passes: game.stats.passes,
    attackingPasses: game.stats.attackingPasses,
    tackles: game.stats.tackles,
    shots: game.stats.shots,
    saves: game.stats.saves,
    peakShape: Math.round(game.stats.peakShape),
    badPositions: bad,
    ballOk: isFinite(game.ball.x) && isFinite(game.ball.z),
  };
};

/* Forced goal-flow test: put the ball in front of the goal, let it roll in,
   and check the goal event fires and play resumes after the celebration. */
STM.testGoalFlow = function testGoalFlow(game) {
  STM.reseed(11);
  STM.resetMatch(game, 'home');
  game.aiControl = { home: true, away: true };
  game.state = 'play';
  game.clock.state = 'play';
  game.clock.running = true;
  const ball = game.ball;
  if (ball.owner) { ball.owner.hasBall = false; ball.owner = null; }
  ball.x = 46; ball.z = 0.5; ball.y = STM.BALL_RADIUS;
  /* A real shot: fast, rising slightly, at the far corner, past the keeper.
     Arc stays low from this range — a high arc from 6 m would clear the bar.
     The keeper starts wrong-footed at the near post: this tests the goal
     event and the restart, not the save (saves are the law suite's job). */
  const keeper = game.players[6];
  keeper.x = STM.HALF_L - 1.5; keeper.z = -5.5;
  STM.kickBall(ball, 60, 3.3, 26, 0.8);
  let steps = 0, sawGoal = false, resumed = false;
  while (steps < 60 * 12) {
    STM.update(game, 1 / 60);
    steps++;
    if (game.score.home > 0) sawGoal = true;
    if (sawGoal && game.state === 'play' && game.clock.running) { resumed = true; break; }
  }
  return { sawGoal: sawGoal, resumed: resumed, score: game.score, steps: steps };
};

/* The law's arithmetic, tested headlessly (the ?autotest=1 harness):
   Shape increments and its cap, the shape lock, the ×2 carrier tax from
   the 4th pass, the no-shot rule under 20% stamina, and the keeper's
   save rate against straight vs fully-bent shots. */
STM.runLawTests = function runLawTests(game) {
  const out = {};
  const dt = 1 / 60;
  function freshPlay(seed) {
    STM.reseed(seed);
    STM.resetMatch(game, 'home');
    game.aiControl = { home: false, away: false };
    game.state = 'play';
    game.clock.state = 'play';
    game.clock.running = true;
  }
  function giveBall(player) {
    if (game.ball.owner) game.ball.owner.hasBall = false;
    game.ball.owner = null;
    STM.takeBall(game, player);
  }

  /* 1 — each completed pass: +1 move pass, +1 Shape, capped at 5, and
     Shape then LOCKS (no decay while the move lives). */
  (function () {
    freshPlay(21);
    const order = [game.players[3], game.players[4], game.players[5],
      game.players[1], game.players[2], game.players[4], game.players[5]];
    giveBall(order[0]);
    const seen = [];
    for (let i = 1; i < order.length; i++) {
      STM.startPass(game, order[i - 1], order[i]);
      STM.completePass(game, game.passInFlight);
      seen.push({ passes: game.movePasses, shape: game.shape });
    }
    /* Park the opponents far away so no press can end the move, then let
       two seconds of match time pass: Shape must not decay. */
    game.players.forEach(function (p) { if (p.team === 'away') { p.x = -50; p.z = 30; } });
    for (let i = 0; i < 120; i++) STM.update(game, dt);
    out.shapeIncrements = {
      seen: seen,
      after2s: { passes: game.movePasses, shape: game.shape },
      pass: seen.every(function (s, i) {
        return s.passes === i + 1 && s.shape === Math.min(5, i + 1);
      }) && game.shape === 5 && game.movePasses === 6,
    };
  })();

  /* 2 — the carrier tax: base drain, doubled from the 4th pass. */
  (function () {
    freshPlay(22);
    const carrier = game.players[3];
    giveBall(carrier);
    function drainOver(seconds) {
      carrier.stamina = 100;
      const n = Math.round(seconds / dt);
      for (let i = 0; i < n; i++) STM.drainCarrier(game, dt);
      return +(100 - carrier.stamina).toFixed(2);
    }
    game.movePasses = 0;
    const at0 = drainOver(1);
    game.movePasses = 3;
    const at3 = drainOver(1);
    game.movePasses = 4;
    const at4 = drainOver(1);
    out.carrierTax = {
      drainPerSec: { pass0: at0, pass3: at3, pass4: at4 },
      pass: Math.abs(at0 - 2.6) < 0.05 && Math.abs(at3 - 2.6) < 0.05 &&
        Math.abs(at4 - 5.2) < 0.05,
    };
  })();

  /* 3 — under 20% stamina the shot is refused: a pass comes out instead,
     the reason flashes, and no shot is recorded. */
  (function () {
    freshPlay(23);
    const carrier = game.players[5];
    carrier.x = 30; carrier.z = 0; carrier.facing = 0;
    carrier.stamina = 18;
    giveBall(carrier);
    game.shape = 3; game.movePasses = 3;
    const shotsBefore = game.stats.shots;
    const res = STM.shapeShot(game, carrier);
    out.noShot = {
      result: res,
      flash: game.lastFlash,
      shotsRecorded: game.stats.shots - shotsBefore,
      passStarted: !!game.passInFlight || game.ball.owner !== carrier,
      pass: res === 'blocked' && game.stats.shots === shotsBefore &&
        !!game.lastFlash && game.lastFlash.indexOf('TOO SPENT') === 0,
    };
  })();

  /* 4 — keeper save-rate sanity: 400 shots at Shape 0 and at Shape 5,
     resolved against a keeper holding his line. */
  (function () {
    const trials = 400;
    const keeper = game.players[6]; /* away GK */
    function runShape(shapeVal, seed) {
      STM.reseed(seed);
      let saved = 0, goals = 0, missed = 0;
      for (let t = 0; t < trials; t++) {
        STM.resetMatch(game, 'home');
        game.state = 'play'; game.clock.state = 'play'; game.clock.running = true;
        const shooter = game.players[5];
        shooter.x = 34; shooter.z = (t % 2 === 0 ? 6 : -6); shooter.facing = 0;
        shooter.stamina = 100;
        giveBall(shooter);
        game.shape = shapeVal; game.movePasses = shapeVal;
        STM.shapeShot(game, shooter);
        let done = false;
        for (let s = 0; s < 200 && !done; s++) {
          const r = STM.stepBall(game.ball, dt);
          keeper.x = STM.HALF_L - 1.5;
          keeper.z = Math.max(-6, Math.min(6, game.ball.z * 0.45));
          if (r === 'goal-home') { goals++; done = true; break; }
          if (r === 'out') { missed++; done = true; break; }
          /* The same claim path the match loop runs. */
          const savesBefore = game.stats.saves;
          STM.stepKeeperClaim(game, dt);
          if (game.stats.saves > savesBefore) { saved++; done = true; }
        }
        if (!done) missed++;
      }
      const onTarget = saved + goals;
      return {
        saved: saved, goals: goals, missed: missed,
        saveRateOnTarget: onTarget ? +(saved / onTarget).toFixed(3) : null,
        odds: STM.keeperSaveOdds(shapeVal),
      };
    }
    const s0 = runShape(0, 101);
    const s5 = runShape(5, 202);
    out.keeperRates = {
      shape0: s0, shape5: s5,
      pass: Math.abs(s0.saveRateOnTarget - s0.odds) < 0.08 &&
        Math.abs(s5.saveRateOnTarget - s5.odds) < 0.08,
    };
  })();

  /* 5 — THE PITCH SHRINKS, the arithmetic: 105x68 at kickoff, -6 m of
     length and -4 m of width per goal, floored at 75x48 after five.
     Applied live through onGoal: after every goal the live dims, the
     goal lines and the kickoff formation must all sit on the new size. */
  (function () {
    const table = [0, 1, 3, 5, 7].map(function (g) {
      const d = STM.dimsForGoals(g);
      return d.length + 'x' + d.width;
    });
    freshPlay(31);
    const seq = [];
    let boundsOk = true;
    for (let i = 0; i < 6; i++) {
      STM.onGoal(game, i % 2 === 0 ? 'home' : 'away');
      seq.push(STM.PITCH.length + 'x' + STM.PITCH.width);
      STM.kickoffReset(game, 'home');
      game.players.forEach(function (p) {
        if (Math.abs(p.x) > STM.HALF_L + 0.01 || Math.abs(p.z) > STM.HALF_W + 0.01) boundsOk = false;
      });
      if (Math.abs(game.ball.x) > STM.HALF_L || Math.abs(game.ball.z) > STM.HALF_W) boundsOk = false;
    }
    const eastLine = STM._goalEast
      ? STM._goalEast.position.x + STM.FULL_LENGTH / 2 : null;
    out.shrinkTable = {
      table: table, afterEachGoal: seq, eastGoalLine: eastLine, boundsOk: boundsOk,
      pass: table.join(',') === '105x68,99x64,87x56,75x48,75x48' &&
        seq.join(',') === '99x64,93x60,87x56,81x52,75x48,75x48' &&
        boundsOk && eastLine !== null && Math.abs(eastLine - STM.HALF_L) < 0.01,
    };
  })();

  /* 6 — the smallest pitch still plays: after five goals (75 x 48) a
     shot from the new box edge crosses the NEW goal line and the goal
     event fires — the shrink never breaks the game it is stealing. */
  (function () {
    freshPlay(32);
    for (let i = 0; i < 5; i++) {
      STM.onGoal(game, 'home');
      STM.kickoffReset(game, 'home');
    }
    game.state = 'play';
    game.clock.state = 'play';
    game.clock.running = true;
    const ball = game.ball;
    if (ball.owner) { ball.owner.hasBall = false; ball.owner = null; }
    ball.x = STM.HALF_L - 6; ball.z = 0.5; ball.y = STM.BALL_RADIUS;
    const keeper = game.players[6];
    keeper.x = STM.HALF_L - 1.5; keeper.z = -5.5;
    const before = game.score.home;
    STM.kickBall(ball, STM.HALF_L + 2, 3.3, 26, 0.8);
    let steps = 0, sawGoal = false;
    while (steps < 60 * 6) {
      STM.update(game, dt);
      steps++;
      if (game.score.home > before) { sawGoal = true; break; }
    }
    out.shrinkGoalFlow = {
      pitch: STM.PITCH.length + 'x' + STM.PITCH.width,
      sawGoal: sawGoal, steps: steps,
      pass: sawGoal && STM.PITCH.length === 75 && STM.PITCH.width === 48,
    };
  })();

  out.allPass = !!(out.shapeIncrements.pass && out.carrierTax.pass &&
    out.noShot.pass && out.keeperRates.pass &&
    out.shrinkTable.pass && out.shrinkGoalFlow.pass);
  return out;
};

STM.boot = function boot() {
  const game = STM.createGame();
  window.__shapeTheMove = {
    game: game,
    runFullMatch: function (seed) { return STM.runFullMatch(game, seed); },
    testGoalFlow: function () { return STM.testGoalFlow(game); },
    state: function () {
      return {
        state: game.clock.state, clock: STM.clockLabel(game.clock),
        score: game.score, shape: game.shape, movePasses: game.movePasses,
        pitch: { length: STM.PITCH.length, width: STM.PITCH.width },
        pitchHistory: game.pitchHistory,
        carrierStamina: game.ball.owner ? Math.round(game.ball.owner.stamina) : null,
        lastFlash: game.lastFlash,
        ball: { x: +game.ball.x.toFixed(2), z: +game.ball.z.toFixed(2), owner: game.ball.owner ? game.ball.owner.id : null },
      };
    },
  };
  const parsed = STM.parseShot();
  if (parsed.shot) {
    STM.applyShot(game, parsed.shot, parsed.seed);
  } else if (parsed.autotest) {
    /* Headless behaviour suite for the law's arithmetic (CDP harness). */
    game.shotMode = true;
    window.__autotest = STM.runLawTests(game);
    window.__shotReady = true;
  } else {
    STM.resetMatch(game, 'home');
    STM.showBanner(game, 'KICK OFF', true);
  }
  window.addEventListener('resize', function () {
    if (!game.renderer) return;
    game.camera.aspect = window.innerWidth / window.innerHeight;
    game.camera.updateProjectionMatrix();
    game.renderer.renderer.setSize(window.innerWidth, window.innerHeight, false);
  });
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!game.shotMode) {
      STM.update(game, dt);
      /* Crowd and meshes animate in every state (goal cheers included),
         but never in frozen shot mode — the frame must stay deterministic. */
      if (game.crowd) STM.stepCrowd(game.crowd, dt);
      if (game.camera) STM.syncPlayerMeshes(game.players, game.camera);
    }
    STM.render(game);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  return game;
};

STM.boot();
