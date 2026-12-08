/* passing.js — passing that builds Shape, one point per completed pass.
   The law of the game (see the cover): EVERY PASS BENDS THE NEXT SHOT.
   game.movePasses counts the passes of the current move; shapeAttack()
   turns each completion into +1 Shape (capped at 5, the full bend), and
   STM.shapeShot() in ai.js spends the Shape as curve on the next shot.
   Shape resets on a turnover and after every shot. */
window.STM = window.STM || {};

STM.PASS_SPEED = 22;
STM.PASS_ARC = 1.2;
STM.SHAPE_MAX = 5;

/* Pick the best teammate to pass to: prefer the direction the passer faces
   or moves, weight open teammates ahead, skip the keeper for forward passes. */
STM.choosePassTarget = function choosePassTarget(passer, players, moveX, moveZ, attackDir) {
  const dirX = moveX !== 0 || moveZ !== 0 ? moveX : Math.cos(passer.facing);
  const dirZ = moveX !== 0 || moveZ !== 0 ? moveZ : -Math.sin(passer.facing);
  const atk = attackDir || STM.teamOf(passer).attackDir;
  let best = null, bestScore = -1e9;
  players.forEach(function (p) {
    if (p.team !== passer.team || p === passer) return;
    const dx = p.x - passer.x, dz = p.z - passer.z;
    const d = Math.hypot(dx, dz);
    if (d < 3 || d > 55) return;
    const align = (dx * dirX + dz * dirZ) / d;
    const forward = (p.x - passer.x) * atk;
    let score = align * 40 + forward * 0.8 - d * 0.25;
    if (p.role === 'GK') score -= 25;
    /* Open lanes score higher: count opponents within 4 m of the receiver. */
    let near = 0;
    players.forEach(function (o) {
      if (o.team !== passer.team && Math.hypot(o.x - p.x, o.z - p.z) < 4) near++;
    });
    score -= near * 8;
    if (score > bestScore) { bestScore = score; best = p; }
  });
  return best;
};

STM.startPass = function startPass(game, passer, target) {
  if (!target) return false;
  const ball = game.ball;
  const lead = 0.35;
  const tx = target.x + target.vx * lead;
  const tz = target.z + target.vz * lead;
  const shaped = game.shape >= STM.SHAPE_MAX;
  STM.kickBall(ball, tx, tz, STM.PASS_SPEED * (shaped ? 1.1 : 1), STM.PASS_ARC);
  ball.lastTouch = passer.team;
  game.passInFlight = {
    receiver: target, passer: passer, startX: ball.x, startZ: ball.z,
    targetX: tx, targetZ: tz, t: 0,
  };
  passer.hasBall = false;
  passer.kickT = 0.42;   /* the boot swings: the kick pose in teams.js */
  return true;
};

/* Called every tick while a pass is in flight: catch, intercept or run out. */
STM.stepPass = function stepPass(game, dt) {
  const pass = game.passInFlight;
  if (!pass) return;
  const ball = game.ball;
  pass.t += dt;
  const rx = ball.x - pass.targetX, rz = ball.z - pass.targetZ;
  const arrived = Math.hypot(rx, rz) < 1.6 && STM.ballSpeed(ball) < 20;
  const timedOut = pass.t > 3.5;
  if (arrived || timedOut) {
    const receiver = pass.receiver;
    const d = Math.hypot(ball.x - receiver.x, ball.z - receiver.z);
    if (d < 3.0) {
      STM.completePass(game, pass);
    } else {
      game.passInFlight = null; /* Loose ball: anyone can take it. */
    }
    return;
  }
  /* Interception: an opponent crossing the pass lane takes the ball. */
  game.players.forEach(function (o) {
    if (o.team === pass.passer.team || game.passInFlight !== pass) return;
    if (Math.hypot(o.x - ball.x, o.z - ball.z) < 1.1 && STM.ballSpeed(ball) < 24) {
      game.passInFlight = null;
      STM.takeBall(game, o);
    }
  });
};

/* A completed pass: +1 pass on the move, +1 Shape (cap 5). The move —
   and its Shape — belongs to the attacking team until a turnover or a
   shot spends it. shapeAttack() is the named depth system. */
STM.shapeAttack = function shapeAttack(game, passer, receiver) {
  const dir = STM.attackDir(game, passer.team);
  const inAttackingHalf = (receiver.x * dir) > 0;
  game.movePasses++;
  game.shape = Math.min(STM.SHAPE_MAX, game.shape + 1);
  game.stats.passes++;
  if (inAttackingHalf) game.stats.attackingPasses++;
  STM.updateShapeHud(game);
  STM.updateLawHud(game);
};

/* The move is over: an opponent took the ball, or a shot spent the Shape.
   Passes and Shape reset to zero — the next move starts straight. */
STM.resetShape = function resetShape(game) {
  game.shape = 0;
  game.movePasses = 0;
  STM.updateShapeHud(game);
  STM.updateLawHud(game);
};

STM.completePass = function completePass(game, pass) {
  STM.shapeAttack(game, pass.passer, pass.receiver);
  game.passInFlight = null;
  STM.takeBall(game, pass.receiver);
};

STM.takeBall = function takeBall(game, player) {
  const prev = game.ball.owner;
  if (prev) prev.hasBall = false;
  /* Turnover: an opponent taking the ball kills the move and its Shape.
     A keeper claiming a shot is a save, not a turnover — game.js counts
     the save first, so this branch only fires on open-play takeovers. */
  if (prev && prev.team !== player.team && !player.isKeeper &&
      game.state === 'play') {
    STM.resetShape(game);
  }
  game.ball.owner = player;
  player.hasBall = true;
  game.ball.x = player.x + Math.cos(player.facing) * 0.9;
  game.ball.z = player.z - Math.sin(player.facing) * 0.9;
  game.ball.y = STM.BALL_RADIUS;
  game.ball.vx = 0; game.ball.vy = 0; game.ball.vz = 0;
  game.ball.trail.length = 0;
  game.ball.trailLine.visible = false;
  game.ball.lastTouch = player.team;
};
