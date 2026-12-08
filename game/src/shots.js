/* shots.js — the ?shot= modes with fixed seeds for deterministic screenshots.
   Every shot shows the full checklist: pitch, both goals, both teams, ball,
   scoreboard and clock — plus the law layer: the banner (EVERY PASS BENDS
   THE NEXT SHOT), the Shape pips and the footer stats strip. The cover is
   the dilemma moment itself, frozen mid-decision. The simulation is frozen
   in shot mode so the frame the CDP route captures is the same every run. */
window.STM = window.STM || {};

STM.SHOT_SEEDS = { cover: 7, bend: 7, spent: 7, end: 7 };

STM.parseShot = function parseShot() {
  const q = new URLSearchParams(window.location.search);
  return {
    shot: q.get('shot') || null,
    seed: parseInt(q.get('seed') || '7', 10) || 7,
    autotest: q.get('autotest') === '1',
  };
};

STM.applyShot = function applyShot(game, mode, seed) {
  STM.reseed(seed);
  game.shotMode = true;
  game.aiControl = { home: false, away: false };
  const ball = game.ball;
  let focusX = 0, focusZ = 0;
  let frame = null;   /* [px, py, pz, tx, ty, tz] for STM.frameShot */
  game.chainScript = null;
  if (mode === 'cover') {
    /* THE COVER — the dilemma moment, frozen, staged in the final third
       and framed close: the carrier (Ember #6) is on the penalty-box
       edge at Shape 4 with 18% stamina, the wall and the keeper in front
       of him, the press on his back, and the move that built the Shape
       drawn on the turf behind him as the amber chain, pips 1–4. Shoot
       now and the keeper is favoured; one more pass buys the full bend
       with a spent carrier. The law banner rides over the frame, the
       dilemma card and the stats strip carry the arithmetic. */
    STM.resetMatch(game, 'home');
    game.clock.seconds = 104;
    game.clock.half = 1;
    game.clock.state = 'play';
    game.clock.running = false;
    game.score.home = 1;
    game.score.away = 1;
    game.goals = [
      { team: 'home', scorerName: 'Ember #9', at: 41 },
      { team: 'away', scorerName: 'Harbour #10', at: 88 },
    ];
    const carrier = game.players[5];   /* home FW — the decision maker */
    const receiver = game.players[4];  /* home FW — the one-more-pass option */
    carrier.x = 36; carrier.z = -7; carrier.facing = 0;
    receiver.x = 43; receiver.z = 7; receiver.facing = 0;
    game.players[3].x = 19; game.players[3].z = -13;   /* home MF */
    game.players[2].x = 10; game.players[2].z = 4;     /* home DF */
    game.players[1].x = -14; game.players[1].z = -10;  /* home DF */
    game.players[0].x = -51; game.players[0].z = 0;    /* home GK */
    const press1 = game.players[10];   /* away FW, tight on his back */
    const press2 = game.players[9];    /* away MF, closing the lane */
    press1.x = 34.0; press1.z = -4.6; press1.pressTarget = carrier;
    press2.x = 30.5; press2.z = -11.5; press2.pressTarget = carrier;
    game.players[7].x = 44.5; game.players[7].z = -4.5;  /* the wall */
    game.players[8].x = 44.5; game.players[8].z = -9.5;
    game.players[6].x = 51; game.players[6].z = -2;     /* away GK */
    carrier.stamina = 18;
    receiver.stamina = 82;
    STM.takeBall(game, carrier);
    game.selected = carrier;
    game.shape = 4;
    game.movePasses = 4;
    /* The move that built Shape 4, drawn into the scene: origin + the
       four reception points, the last of them the carrier's own feet.
       The chain is staged compact in the middle and final thirds so the
       whole story — 1, 2, 3, 4 — fits inside the cover frame. */
    game.chainScript = [
      { x: 6, z: 10 }, { x: 14, z: -2 }, { x: 21, z: -11 },
      { x: 28, z: -1 }, { x: 36, z: -7 },
    ];
    game.stats.passes = 17;
    game.stats.attackingPasses = 11;
    game.stats.peakShape = 4;
    STM.showDilemma(game);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
    /* Low and close from the south-west: carrier, press, wall, keeper
       and goal in one frame, the whole chain arriving from the left. */
    frame = [15.5, 10.5, 21, 38.5, 0.5, -4.5];
  } else if (mode === 'bend') {
    /* The bend travelling: a Shape-5 shot, struck for real by shapeShot(),
       frozen mid-flight as it curls around the wall toward the far corner.
       The ball started outside the wall line — the curve is the law made
       visible. */
    STM.resetMatch(game, 'home');
    game.clock.seconds = 131;
    game.clock.half = 1;
    game.clock.state = 'play';
    game.clock.running = false;
    game.score.home = 1;
    game.goals = [{ team: 'home', scorerName: 'Ember #9', at: 64 }];
    const shooter = game.players[4];   /* home FW */
    shooter.x = 30; shooter.z = 10; shooter.facing = -0.25;
    shooter.stamina = 64;
    game.players[5].x = 24; game.players[5].z = -12;
    game.players[3].x = 8; game.players[3].z = 16;
    game.players[7].x = 42; game.players[7].z = 3.5;   /* the wall */
    game.players[8].x = 42; game.players[8].z = 7.5;
    game.players[9].x = 34; game.players[9].z = 18;
    game.players[10].x = 46; game.players[10].z = -8;
    game.players[6].x = 51; game.players[6].z = -1;    /* away GK */
    game.stats.passes = 23;
    game.stats.attackingPasses = 15;
    game.stats.peakShape = 5;
    STM.takeBall(game, shooter);
    game.shape = 5;
    game.movePasses = 5;
    /* The full chain behind the shot: origin + five receptions, the
       last of them the shooter's own feet. */
    game.chainScript = [
      { x: -12, z: -14 }, { x: -2, z: 4 }, { x: 8, z: -6 },
      { x: 18, z: 12 }, { x: 25, z: 2 }, { x: 30, z: 10 },
    ];
    STM.shapeShot(game, shooter);
    for (let i = 0; i < 22; i++) STM.stepBall(ball, 1 / 60);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
    frame = [21, 7.5, 21.5, 41.5, 1.2, 3];
  } else if (mode === 'spent') {
    /* The stamina cost: a carrier at 12% tried to shoot and the game
       refused — the reason flashes, the ball goes sideways as a pass
       instead, and two pressers are already on him. Shape 4, move of 6:
       the ×2 tax is written on the strip. */
    STM.resetMatch(game, 'home');
    game.clock.seconds = 158;
    game.clock.half = 2;
    game.clock.state = 'play';
    game.clock.running = false;
    game.score.home = 1;
    game.score.away = 1;
    game.goals = [
      { team: 'home', scorerName: 'Ember #9', at: 64 },
      { team: 'away', scorerName: 'Harbour #10', at: 133 },
    ];
    const carrier = game.players[4];   /* home FW, spent */
    carrier.x = 18; carrier.z = 4; carrier.facing = 0;
    carrier.stamina = 12;
    game.players[5].x = 30; game.players[5].z = -4;    /* the pass option */
    game.players[3].x = 2; game.players[3].z = 14;
    const press1 = game.players[9];
    const press2 = game.players[10];
    press1.x = 15.5; press1.z = 2.2; press1.pressTarget = carrier;
    press2.x = 16.5; press2.z = 6.5; press2.pressTarget = carrier;
    game.players[7].x = 36; game.players[7].z = 10;
    game.players[8].x = 36; game.players[8].z = -12;
    game.players[6].x = 51; game.players[6].z = 1;     /* away GK */
    STM.takeBall(game, carrier);
    game.selected = carrier;
    game.shape = 4;
    game.movePasses = 6;
    /* A long move's chain: origin + six receptions behind the spent
       carrier — the ×2 tax made visible as distance covered. */
    game.chainScript = [
      { x: -26, z: -10 }, { x: -16, z: 6 }, { x: -7, z: -4 },
      { x: 2, z: 9 }, { x: 9, z: -2 }, { x: 14, z: 8 }, { x: 18, z: 4 },
    ];
    game.stats.passes = 29;
    game.stats.attackingPasses = 17;
    game.stats.peakShape = 5;
    STM.shapeShot(game, carrier);      /* refused: pass + reason flash */
    for (let i = 0; i < 8; i++) STM.stepBall(ball, 1 / 60);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
    frame = [3.5, 7.5, 17.5, 21.5, 0.6, 1];
  } else if (mode === 'end') {
    /* Full time: the result screen over the pitch, clock at the end. */
    STM.resetMatch(game, 'home');
    game.clock.seconds = 240;
    game.clock.half = 2;
    game.clock.state = 'fulltime';
    game.clock.running = false;
    game.score.home = 2;
    game.score.away = 1;
    game.goals = [
      { team: 'home', scorerName: 'Ember #9', at: 64 },
      { team: 'away', scorerName: 'Harbour #10', at: 133 },
      { team: 'home', scorerName: 'Ember #7', at: 211 },
    ];
    game.stats.passes = 47;
    game.stats.attackingPasses = 28;
    game.stats.tackles = 11;
    game.stats.shots = 13;
    game.stats.saves = 4;
    game.stats.peakShape = 5;
    game.shape = 0;
    game.movePasses = 0;
    STM.showResult(game);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
  }
  /* Sync every mesh once so the frozen frame is exactly the staged state. */
  STM.syncPlayerMeshes(game.players, game.renderer.camera);
  ball.mesh.position.set(ball.x, ball.y, ball.z);
  ball.shadowBlob.position.set(ball.x, 0.03, ball.z);
  STM.stepCrowd(game.crowd, 0);
  if (frame) {
    STM.frameShot(game.renderer.camera,
      frame[0], frame[1], frame[2], frame[3], frame[4], frame[5]);
    /* Re-sync so the stamina bars face the framed camera, not the old one. */
    STM.syncPlayerMeshes(game.players, game.renderer.camera);
  } else {
    STM.fitCamera(game.renderer.camera, focusX, focusZ);
  }
};
