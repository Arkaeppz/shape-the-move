/* ai.js — the opponent and the off-ball teammates. Defenders press the
   carrier, midfielders hold shape and run into space, forwards shoot when
   the goal is open, and the keeper tracks the ball and dives at shots.
   The same brain drives the home team in autotest mode (no human input). */
window.STM = window.STM || {};

STM.AI_SHOOT_RANGE = 30;
STM.AI_SHOOT_PROB = 0.55;
STM.AI_PASS_WHEN_PRESSED = 3.2;

STM.nearestToBall = function nearestToBall(players, teamKey, ball) {
  let best = null, bestD = 1e9;
  players.forEach(function (p) {
    if (p.team !== teamKey) return;
    const d = Math.hypot(p.x - ball.x, p.z - ball.z);
    if (d < bestD) { bestD = d; best = p; }
  });
  return best;
};

STM.movePlayerToward = function movePlayerToward(game, p, tx, tz, dt, sprint) {
  const dx = tx - p.x, dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.15) return;
  const speed = STM.playerSpeed(p, sprint);
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.z += (dz / d) * step;
  /* Players stay on the pitch (a small margin past the lines). */
  p.x = Math.max(-STM.HALF_L - 2, Math.min(STM.HALF_L + 2, p.x));
  p.z = Math.max(-STM.HALF_W - 2, Math.min(STM.HALF_W + 2, p.z));
  p.facing = Math.atan2(-(dz / d), dx / d);
  p.speed = speed;
  if (sprinting(p, sprint)) STM.drainStamina(p, STM.STAMINA_SPRINT_DRAIN * dt);
  else STM.regenStamina(p, dt, true);
};

function sprinting(p, sprint) {
  return sprint && STM.canSprint(p);
}

/* One AI tick for a single player. game.aiControl marks teams the AI drives. */
STM.aiPlayer = function aiPlayer(game, p, dt) {
  const ball = game.ball;
  const carrier = ball.owner;
  const atk = STM.attackDir(game, p.team);
  const myGoalX = -atk * STM.HALF_L;
  const oppGoalX = atk * STM.HALF_L;

  if (p.isKeeper) {
    /* Keeper: hold the line, track the ball's z, charge a close shot. */
    const tx = myGoalX + atk * 2.5;
    const tz = Math.max(-6, Math.min(6, ball.z * 0.45));
    const charging = carrier && carrier.team !== p.team &&
      Math.hypot(ball.x - myGoalX, ball.z) < 14 && STM.ballSpeed(ball) > 12;
    STM.movePlayerToward(game, p, charging ? ball.x : tx, charging ? ball.z : tz, dt, charging);
    return;
  }

  if (carrier === p) {
    /* A keeper who claims the ball distributes at once, never dribbles. */
    if (p.isKeeper) {
      const t = STM.choosePassTarget(p, game.players, atk, 0, atk);
      if (t) { STM.startPass(game, p, t); return; }
    }
    /* With the ball: dribble at goal, pass if pressed, shoot in range. */
    const goalD = Math.hypot(oppGoalX - p.x, p.z);
    const pressed = game.players.some(function (o) {
      return o.team !== p.team && Math.hypot(o.x - p.x, o.z - p.z) < STM.AI_PASS_WHEN_PRESSED;
    });
    if (goalD < STM.AI_SHOOT_RANGE && STM.rng() < STM.AI_SHOOT_PROB * dt * 2.2) {
      STM.shoot(game, p);
      return;
    }
    if (pressed && STM.rng() < 0.8 * dt * 2) {
      const t = STM.choosePassTarget(p, game.players, oppGoalX - p.x, -p.z, atk);
      if (t && STM.startPass(game, p, t)) return;
    }
    STM.movePlayerToward(game, p, oppGoalX, p.z * 0.55, dt, goalD > 18);
    return;
  }

  if (carrier && carrier.team === p.team) {
    /* Off the ball, same team: run ahead into space for the pass.
       homeX * attackDirHome is the player's current formation x. */
    const dir = atk;
    const baseX = p.homeX * game.attackDirHome;
    const tx = Math.max(-STM.HALF_L + 4, Math.min(STM.HALF_L - 4, baseX + dir * 14));
    const tz = p.homeZ * 0.9 + (carrier.z - p.z) * 0.1;
    STM.movePlayerToward(game, p, tx, tz, dt, false);
    return;
  }

  /* Defending: the press is handled by pressing.js; others hold shape
     between the ball and their own goal. */
  if (!p.pressTarget) {
    const gx = myGoalX * 0.55 + ball.x * 0.45;
    const gz = ball.z * 0.5 + p.homeZ * 0.5;
    STM.movePlayerToward(game, p, gx, gz, dt, false);
  }
};

/* Drive every AI-controlled team one tick. */
STM.stepAI = function stepAI(game, dt) {
  /* A loose ball is chased: the nearest outfielder of each team runs to it,
     so play never stalls on a dead ball in space. */
  const ball = game.ball;
  if (!ball.owner && !game.passInFlight) {
    ['home', 'away'].forEach(function (teamKey) {
      let best = null, bestD = 1e9;
      game.players.forEach(function (p) {
        if (p.team !== teamKey || p.isKeeper) return;
        const d = Math.hypot(p.x - ball.x, p.z - ball.z);
        if (d < bestD) { bestD = d; best = p; }
      });
      if (best) best.chaseLoose = true;
    });
  }
  game.players.forEach(function (p) {
    if (!game.aiControl[p.team]) return;
    if (p.pressTarget) {
      const c = p.pressTarget;
      STM.movePlayerToward(game, p, c.x, c.z, dt, true);
    } else if (game.passInFlight && p === game.passInFlight.receiver) {
      /* The pass receiver runs to meet the ball, not to the stale lead. */
      STM.movePlayerToward(game, p, ball.x, ball.z, dt, true);
    } else if (p.chaseLoose && !ball.owner) {
      STM.movePlayerToward(game, p, ball.x, ball.z, dt, true);
      p.chaseLoose = false;
    } else {
      STM.aiPlayer(game, p, dt);
    }
  });
};

/* A shot at the opponent's goal: rises on an arc, spread by distance and
   by Shape — a shaped move shoots straighter. */
STM.shoot = function shoot(game, shooter) {
  const dir = STM.attackDir(game, shooter.team);
  const goalX = dir * STM.HALF_L;
  const d = Math.hypot(goalX - shooter.x, shooter.z);
  const shaped = game.shape >= 60;
  const spread = (shaped ? 1.4 : 2.6) + d * 0.02;
  const tz = (STM.rng() * 2 - 1) * spread;
  const speed = 24 + Math.min(8, d * 0.15);
  const arc = 2.2 + STM.rng() * 2.4;
  STM.kickBall(game.ball, goalX + dir * 2, tz, speed, arc);
  game.ball.lastTouch = shooter.team;
  shooter.hasBall = false;
  game.stats.shots++;
  game.lastShot = { team: shooter.team, at: game.clock.seconds };
};
