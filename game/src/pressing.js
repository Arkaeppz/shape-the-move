/* pressing.js — pressing that drains stamina. triggerPress() sends the two
   nearest outfielders hunting the ball carrier; a press that arrives within
   a metre can win the ball, but every second of pressing costs stamina. */
window.STM = window.STM || {};

STM.PRESS_RADIUS = 26;
STM.PRESS_STEAL_RANGE = 1.0;
STM.PRESS_STEAL_RATE = 0.55;

STM.triggerPress = function triggerPress(game, defendingTeam) {
  const ball = game.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team === defendingTeam) return;
  const hunters = game.players
    .filter(function (p) {
      return p.team === defendingTeam && !p.isKeeper &&
        Math.hypot(p.x - carrier.x, p.z - carrier.z) < STM.PRESS_RADIUS;
    })
    .sort(function (a, b) {
      return Math.hypot(a.x - carrier.x, a.z - carrier.z) -
        Math.hypot(b.x - carrier.x, b.z - carrier.z);
    })
    .slice(0, 2);
  hunters.forEach(function (h) { h.pressTarget = carrier; });
  /* Everyone else on the defending team holds shape: no press target. */
  game.players.forEach(function (p) {
    if (p.team === defendingTeam && hunters.indexOf(p) < 0) p.pressTarget = null;
  });
};

STM.stepPress = function stepPress(game, dt) {
  const ball = game.ball;
  const carrier = ball.owner;
  if (!carrier) return;
  game.players.forEach(function (p) {
    if (!p.pressTarget || p.pressTarget !== carrier) return;
    const d = Math.hypot(p.x - carrier.x, p.z - carrier.z);
    if (d > STM.PRESS_RADIUS + 8) { p.pressTarget = null; return; }
    /* Pressing is a sprint: it drains stamina every tick it runs. */
    STM.drainStamina(p, 15 * dt);
    if (d < STM.PRESS_STEAL_RANGE && STM.rng() < STM.PRESS_STEAL_RATE * dt) {
      p.pressTarget = null;
      STM.takeBall(game, p);
      game.stats.tackles++;
    }
  });
};
