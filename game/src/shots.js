/* shots.js — the ?shot= modes with fixed seeds for deterministic screenshots.
   Every shot shows the full checklist: pitch, both goals, both teams, ball,
   scoreboard and clock. The simulation is frozen in shot mode so the frame
   the CDP route captures is the same every run. */
window.STM = window.STM || {};

STM.SHOT_SEEDS = { cover: 7, pass: 7, goal: 7, end: 7 };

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
  if (mode === 'cover') {
    /* Kickoff panorama: both teams in formation, ball on the spot. */
    STM.resetMatch(game, 'home');
    game.clock.seconds = 0;
    game.clock.half = 1;
    game.clock.state = 'kickoff';
    STM.updateScoreHud(game);
    STM.hideBanner(game);
  } else if (mode === 'pass') {
    /* A pass being shaped under a press: ball mid-flight, runners ahead,
       two opponents hunting the carrier, stamina bars showing the cost. */
    STM.resetMatch(game, 'home');
    game.clock.seconds = 72;
    game.clock.half = 1;
    game.clock.state = 'play';
    game.clock.running = false;
    const passer = game.players[3]; /* home MF */
    const target = game.players[5]; /* home FW */
    passer.x = -8; passer.z = 6; passer.facing = 0.3;
    target.x = 16; target.z = -8; target.facing = 0;
    game.players[4].x = 2; game.players[4].z = -14; /* runner ahead */
    const press1 = game.players[9]; /* away MF */
    const press2 = game.players[10]; /* away FW */
    press1.x = -5; press1.z = 4; press1.pressTarget = passer;
    press2.x = -11; press2.z = 9; press2.pressTarget = passer;
    passer.stamina = 55;
    target.stamina = 88;
    STM.takeBall(game, passer);
    STM.startPass(game, passer, target);
    for (let i = 0; i < 22; i++) STM.stepBall(ball, 1 / 60);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
  } else if (mode === 'goal') {
    /* The goal moment: ball in the net, crowd on its feet, score updated. */
    STM.resetMatch(game, 'home');
    game.clock.seconds = 167;
    game.clock.half = 2;
    game.clock.state = 'play';
    game.clock.running = false;
    game.score.home = 1;
    game.goals.push({ team: 'home', scorerName: 'Ember #9', at: 167 });
    ball.x = STM.HALF_L + 0.9; ball.y = 1.1; ball.z = 0.6;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.owner = null;
    game.players[5].x = STM.HALF_L - 6; game.players[5].z = 1.5; /* scorer */
    game.players[6].x = STM.HALF_L - 2; game.players[6].z = -3; /* beaten keeper */
    game.crowd.cheerT = 0.55;
    game.crowd.time = 2.0;
    STM.showBanner(game, 'GOAL!', false);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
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
    game.stats.passes = 41;
    game.stats.attackingPasses = 23;
    game.stats.tackles = 9;
    game.stats.shots = 11;
    game.stats.saves = 2;
    game.stats.peakShape = 78;
    game.shape = 64;
    STM.showResult(game);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
  }
  /* Sync every mesh once so the frozen frame is exactly the staged state. */
  STM.syncPlayerMeshes(game.players, game.renderer.camera);
  ball.mesh.position.set(ball.x, ball.y, ball.z);
  ball.shadowBlob.position.set(ball.x, 0.03, ball.z);
  STM.stepCrowd(game.crowd, 0);
  STM.fitCamera(game.renderer.camera, 0, 0);
};
