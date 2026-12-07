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
  if (mode === 'cover') {
    /* THE COVER — the dilemma moment, frozen. The carrier (Ember #6) is at
       Shape 4 with 18% stamina and the press on him: shoot now and the
       keeper is favoured; one more pass buys the full bend with a spent
       carrier. The law banner rides over the frame, the dilemma card and
       the stats strip carry the arithmetic. */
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
    carrier.x = 26; carrier.z = -6; carrier.facing = 0;
    receiver.x = 38; receiver.z = 6; receiver.facing = 0;
    game.players[3].x = 14; game.players[3].z = -16;   /* home MF */
    game.players[2].x = -6; game.players[2].z = 18;    /* home DF */
    game.players[1].x = -20; game.players[1].z = -14;  /* home DF */
    game.players[0].x = -51; game.players[0].z = 0;    /* home GK */
    const press1 = game.players[10];   /* away FW, already on the carrier */
    const press2 = game.players[9];    /* away MF, closing from behind */
    press1.x = 22.5; press1.z = -2.5; press1.pressTarget = carrier;
    press2.x = 20; press2.z = -10; press2.pressTarget = carrier;
    game.players[7].x = 44; game.players[7].z = -2.5;  /* the wall */
    game.players[8].x = 44; game.players[8].z = 2.5;
    game.players[6].x = 51; game.players[6].z = 0;     /* away GK */
    carrier.stamina = 18;
    receiver.stamina = 82;
    STM.takeBall(game, carrier);
    game.selected = carrier;
    game.shape = 4;
    game.movePasses = 4;
    game.stats.passes = 17;
    game.stats.attackingPasses = 11;
    game.stats.peakShape = 4;
    STM.showDilemma(game);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
    focusX = 20; focusZ = -3;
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
    STM.shapeShot(game, shooter);
    for (let i = 0; i < 22; i++) STM.stepBall(ball, 1 / 60);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
    focusX = 30; focusZ = 4;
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
    game.stats.passes = 29;
    game.stats.attackingPasses = 17;
    game.stats.peakShape = 5;
    STM.shapeShot(game, carrier);      /* refused: pass + reason flash */
    for (let i = 0; i < 8; i++) STM.stepBall(ball, 1 / 60);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
    focusX = 18; focusZ = 2;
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
  STM.fitCamera(game.renderer.camera, focusX, focusZ);
};
