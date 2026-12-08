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
      STM.shapeShot(game, p);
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

/* shapeShot() — the shot, and where the law lands: EVERY PASS BENDS THE
   NEXT SHOT. The shot's curve is the move's Shape spent as bend: Shape 0
   flies straight at the middle of the goal, where the keeper saves ~9 of
   10; each Shape point bends the ball further toward the far corner and
   drags the keeper's save odds down, until at Shape 5 the bend beats him
   ~9 of 10. A carrier under 20% stamina cannot shoot at all: the attempt
   becomes a pass (or a clearance) and the reason flashes on screen. */
STM.SHOT_SPEED = 27;
STM.KEEPER_SAVE_BASE = 0.90;
STM.KEEPER_SAVE_PER_SHAPE = 0.16;

STM.keeperSaveOdds = function keeperSaveOdds(shape) {
  return Math.max(0.08, STM.KEEPER_SAVE_BASE - STM.KEEPER_SAVE_PER_SHAPE * shape);
};

STM.shapeShot = function shapeShot(game, shooter) {
  const dir = STM.attackDir(game, shooter.team);
  const goalX = dir * STM.HALF_L;
  const shape = game.shape;

  /* Spent legs cannot shoot: the attempt becomes a pass to the best
     teammate, or a clearance upfield when nobody shows for it. */
  if (shooter.stamina < STM.NO_SHOOT_STAMINA) {
    STM.flashReason(game, 'TOO SPENT TO SHOOT — ' + Math.round(shooter.stamina) + '% STAMINA');
    const t = STM.choosePassTarget(shooter, game.players, dir, 0, dir);
    if (t) STM.startPass(game, shooter, t);
    else {
      STM.kickBall(game.ball, shooter.x + dir * 22, shooter.z * 0.4, 20, 2.5);
      game.ball.lastTouch = shooter.team;
      shooter.hasBall = false;
    }
    return 'blocked';
  }

  const d = Math.hypot(goalX - shooter.x, shooter.z);
  const bend = shape / STM.SHAPE_MAX;              /* 0 straight → 1 full bend */
  const side = STM.rng() < 0.5 ? -1 : 1;
  /* Aim: at Shape 0, straight at the keeper's corner (±1.1). As Shape
     grows the aim starts wider and wider of the far post, and the curve
     — signed toward the goal centre — curls it back inside. At Shape 5
     it starts 4.7 wide and bends ~3.6 m back in. */
  const aimZ = side * (1.1 + bend * 3.6) + (STM.rng() * 2 - 1) * 0.3;
  const curve = -side * dir * bend * bend * 15;
  const flight = Math.max(0.3, d / STM.SHOT_SPEED);
  const arc = Math.min(2.3, 0.8 + d * 0.05) + STM.rng() * 0.4;
  STM.kickBall(game.ball, goalX + dir * 2, aimZ, STM.SHOT_SPEED,
    arc, curve, flight * 0.95);
  game.ball.lastTouch = shooter.team;
  shooter.hasBall = false;
  shooter.kickT = 0.42;   /* the boot swings: the kick pose in teams.js */
  game.stats.shots++;
  game.lastShot = {
    team: shooter.team, at: game.clock.seconds,
    shape: shape, odds: STM.keeperSaveOdds(shape),
    passes: game.movePasses,
    resolved: false, outcome: null,
  };
  /* The Shape is spent: win or lose, the next move starts straight. */
  STM.resetShape(game);
  return 'shot';
};

/* The keeper's claim on a live shot, resolved by the odds the move's
   Shape bought: roll once per shot as the ball reaches him. A ball that
   never threatens the goal mouth is still claimed as a loose ball. */
STM.resolveKeeperSave = function resolveKeeperSave(game, keeper) {
  const shot = game.lastShot;
  if (shot && shot.team !== keeper.team) {
    if (!shot.resolved) {
      shot.resolved = true;
      if (STM.rng() < shot.odds) {
        shot.outcome = 'saved';
        STM.takeBall(game, keeper);
        game.stats.saves++;
        return true;
      }
      shot.outcome = 'beaten';
      return false; /* The bend beat him: the ball flies on to the goal. */
    }
    return false; /* Already resolved: a beaten shot is never re-claimed. */
  }
  STM.takeBall(game, keeper);
  game.stats.saves++;
  return true;
};

/* One tick of the keeper's claim: a fast loose ball inside his dive
   reach (2.6 m) is resolved — by the Shape odds when it is a live shot.
   Shared by the match loop and the law tests, so both measure the same
   code path. */
STM.stepKeeperClaim = function stepKeeperClaim(game, dt) {
  const ball = game.ball;
  if (ball.owner || STM.ballSpeed(ball) <= 10) return false;
  const defTeam = STM.opponentKey(ball.lastTouch || 'home');
  const keeper = game.players.find(function (p) {
    return p.team === defTeam && p.isKeeper;
  });
  if (!keeper) return false;
  if (Math.hypot(keeper.x - ball.x, keeper.z - ball.z) < 2.6) {
    return STM.resolveKeeperSave(game, keeper);
  }
  return false;
};
