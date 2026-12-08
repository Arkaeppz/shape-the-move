/* shots.js — the ?shot= modes with fixed seeds for deterministic screenshots.
   Every shot shows the full checklist: pitch, both goals, both teams, ball,
   scoreboard and clock — plus the law layer: the banner (EVERY GOAL
   SHRINKS THE PITCH), the ghost lines of the sizes already stolen, the
   pitch strip with the live arithmetic and the footer stats strip. The
   cover is the dilemma moment itself, frozen just after the third goal
   on the 87 x 56 the match now lives on. The simulation is frozen in
   shot mode so the frame the CDP route captures is the same every run. */
window.STM = window.STM || {};

STM.SHOT_SEEDS = { cover: 7, wide: 7, crowded: 7, end: 7 };

STM.parseShot = function parseShot() {
  const q = new URLSearchParams(window.location.search);
  return {
    shot: q.get('shot') || null,
    seed: parseInt(q.get('seed') || '7', 10) || 7,
    autotest: q.get('autotest') === '1',
  };
};

/* Stage a match state on the pitch the score has shrunk it to: set the
   score and the goal list, sync the pitch (lines, ghosts, goals), then
   re-form the teams on the CURRENT size so nobody stands on stolen
   ground. The mode branches then move the actors into their moment. */
STM.stageScore = function stageScore(game, home, away, goals, seconds, half) {
  STM.resetMatch(game, 'home');
  game.score.home = home;
  game.score.away = away;
  game.goals = goals;
  game.clock.seconds = seconds;
  game.clock.half = half;
  game.clock.state = 'play';
  game.clock.running = false;
  STM.syncPitchToScore(game);
  STM.formationReset(game.players, game.attackDirHome);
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
    /* THE COVER — frozen just after the third goal. Ember lead 2-1,
       the pitch has shrunk three times (105x68 -> 99x64 -> 93x60 ->
       87x56, the ghost boundaries on the turf behind the glowing live
       lines), and the
       carrier is on the new box edge at Shape 4 with the wall, the
       keeper and the press all in frame. The dilemma is the shrink
       itself: hunt the third and steal more space, park the bus on a
       pitch with nowhere to hide, or drift — the loser. The amber
       chain of the move that built the Shape runs into his feet, and
       the projected bend dots curl toward the far corner. */
    STM.stageScore(game, 2, 1, [
      { team: 'home', scorerName: 'Ember #9', at: 41 },
      { team: 'away', scorerName: 'Harbour #10', at: 88 },
      { team: 'home', scorerName: 'Ember #7', at: 141 },
    ], 150, 2);
    const carrier = game.players[5];   /* home FW — the decision maker */
    const receiver = game.players[4];  /* home FW — the one-more-pass option */
    carrier.x = 32; carrier.z = -6; carrier.facing = 0;
    receiver.x = 38; receiver.z = 6; receiver.facing = 0;
    game.players[3].x = 20; game.players[3].z = -13;   /* home MF */
    game.players[2].x = 13; game.players[2].z = 6;     /* home DF */
    game.players[1].x = -12; game.players[1].z = -9;   /* home DF */
    game.players[0].x = -45; game.players[0].z = 0;   /* home GK */
    const press1 = game.players[10];   /* away FW, tight on his back */
    const press2 = game.players[9];    /* away MF, closing the lane */
    press1.x = 30; press1.z = -3.8; press1.pressTarget = carrier;
    press2.x = 26.5; press2.z = -10; press2.pressTarget = carrier;
    game.players[7].x = 39.5; game.players[7].z = -3.5;  /* the wall */
    game.players[8].x = 39.5; game.players[8].z = -8;
    game.players[6].x = 45; game.players[6].z = -2;     /* away GK */
    carrier.stamina = 18;
    receiver.stamina = 82;
    STM.takeBall(game, carrier);
    game.selected = carrier;
    game.shape = 4;
    game.movePasses = 4;
    /* The move that built Shape 4, drawn into the scene on the shrunken
       pitch: origin + the four reception points, the last of them the
       carrier's own feet. */
    game.chainScript = [
      { x: 5, z: 9 }, { x: 12, z: -2 }, { x: 19, z: -10 },
      { x: 25, z: -1 }, { x: 32, z: -6 },
    ];
    game.stats.passes = 31;
    game.stats.attackingPasses = 19;
    game.stats.peakShape = 4;
    STM.showDilemma(game);
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
    STM.updatePitchHud(game);
    /* Low and close from the south-west: carrier, press, wall, keeper
       and goal in one frame, the chain arriving from the left and the
       ghost of the 105x68 boundary lying beyond the goal. */
    frame = [13, 9.5, 19, 34, 0.5, -4];
  } else if (mode === 'wide') {
    /* THE THEFT, WHOLE — the broadcast frame after three goals: the
       live pitch at 87 x 56 with its amber glow, and OUTSIDE it the
       three ghost boundaries of the sizes the goals have stolen, lying
       on the full-size turf with the stands beyond. Both teams in
       their scaled shapes, the ball in midfield. No card, no staging:
       the geometry is the story. */
    STM.stageScore(game, 2, 1, [
      { team: 'home', scorerName: 'Ember #9', at: 41 },
      { team: 'away', scorerName: 'Harbour #10', at: 88 },
      { team: 'home', scorerName: 'Ember #7', at: 141 },
    ], 150, 2);
    const carrier = game.players[3];   /* home MF, on the ball */
    /* A match in full flow, spread over BOTH halves so no part of the
       frame is empty turf: Ember building through the middle, runners
       ahead on both wings, Harbour's press on the carrier and their
       outlet wide on the far side, both back lines set. */
    carrier.x = 2; carrier.z = -3; carrier.facing = 0;
    game.players[5].x = 19; game.players[5].z = -11;   /* home FW, near run */
    game.players[4].x = 13; game.players[4].z = 10;    /* home FW, far run */
    game.players[2].x = -13; game.players[2].z = -7;   /* home DF */
    game.players[1].x = -19; game.players[1].z = 7;    /* home DF */
    game.players[0].x = -41; game.players[0].z = 0;    /* home GK */
    const pressW = game.players[10];                   /* away FW, pressing */
    pressW.x = 6; pressW.z = 3; pressW.pressTarget = carrier;
    game.players[9].x = -8; game.players[9].z = 14;    /* away MF, the outlet */
    game.players[8].x = 25; game.players[8].z = 9;     /* away DF */
    game.players[7].x = 29; game.players[7].z = -5;    /* away DF */
    game.players[6].x = 40; game.players[6].z = 0;     /* away GK */
    STM.takeBall(game, carrier);
    game.selected = carrier;
    game.shape = 2;
    game.movePasses = 2;
    game.chainScript = [
      { x: -16, z: 5 }, { x: -7, z: -1 }, { x: 2, z: -3 },
    ];
    game.stats.passes = 31;
    game.stats.attackingPasses = 19;
    game.stats.peakShape = 4;
    STM.flashReason(game, 'KICKOFF WAS 105 × 68 — THREE GOALS LATER THE PITCH IS 87 × 56');
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
    STM.updatePitchHud(game);
  } else if (mode === 'crowded') {
    /* FIVE GOALS IN — the smallest pitch, 75 x 48, and a box crowd
       that would be a midfield huddle on the full size: carrier, wall,
       keeper, presser and the pass option all inside one tight frame
       around a goal that never shrank. Shape 5 is loaded; the chain
       behind him is half the pitch long. */
    STM.stageScore(game, 3, 2, [
      { team: 'home', scorerName: 'Ember #9', at: 41 },
      { team: 'away', scorerName: 'Harbour #10', at: 88 },
      { team: 'home', scorerName: 'Ember #7', at: 141 },
      { team: 'away', scorerName: 'Harbour #9', at: 172 },
      { team: 'home', scorerName: 'Ember #9', at: 198 },
    ], 205, 2);
    const carrier = game.players[5];
    const receiver = game.players[4];
    carrier.x = 24; carrier.z = -5; carrier.facing = 0;
    receiver.x = 29; receiver.z = 5; receiver.facing = 0;
    game.players[3].x = 12; game.players[3].z = -12;
    game.players[2].x = 2; game.players[2].z = 8;
    game.players[1].x = -14; game.players[1].z = -6;
    game.players[0].x = -36; game.players[0].z = 0;
    const press1 = game.players[10];
    press1.x = 21.5; press1.z = -2; press1.pressTarget = carrier;
    game.players[9].x = 16; game.players[9].z = 9;
    game.players[7].x = 30.5; game.players[7].z = -3;   /* the wall */
    game.players[8].x = 30.5; game.players[8].z = -7.5;
    game.players[6].x = 36; game.players[6].z = -1.5;   /* away GK */
    carrier.stamina = 34;
    receiver.stamina = 77;
    STM.takeBall(game, carrier);
    game.selected = carrier;
    game.shape = 5;
    game.movePasses = 5;
    game.chainScript = [
      { x: -8, z: 6 }, { x: 0, z: -4 }, { x: 8, z: 3 },
      { x: 15, z: -6 }, { x: 20, z: 2 }, { x: 24, z: -5 },
    ];
    game.stats.passes = 44;
    game.stats.attackingPasses = 27;
    game.stats.peakShape = 5;
    STM.flashReason(game, 'FIVE GOALS IN — 75 × 48: THE BOX IS THE FINAL THIRD');
    STM.updateScoreHud(game);
    STM.updateShapeHud(game);
    STM.updateLawHud(game);
    STM.updatePitchHud(game);
    frame = [11, 8, 15, 27, 0.8, -3];
  } else if (mode === 'end') {
    /* Full time on the smallest pitch the match reached: the result
       screen over a 75 x 48 pitch ringed by four ghost boundaries —
       the whole theft, visible in one frame behind the scoreline. */
    STM.stageScore(game, 3, 2, [
      { team: 'home', scorerName: 'Ember #9', at: 41 },
      { team: 'away', scorerName: 'Harbour #10', at: 88 },
      { team: 'home', scorerName: 'Ember #7', at: 141 },
      { team: 'away', scorerName: 'Harbour #9', at: 172 },
      { team: 'home', scorerName: 'Ember #9', at: 198 },
    ], 240, 2);
    game.clock.state = 'fulltime';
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
    STM.updatePitchHud(game);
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
