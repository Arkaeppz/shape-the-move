/* scoreboard.js — the scoreboard HUD, the Shape meter and the banners.
   The scoreboard is DOM so it stays crisp at the 768x480 judge size. */
window.STM = window.STM || {};

STM.createScoreboard = function createScoreboard() {
  return {
    scoreEl: document.getElementById('score'),
    clockEl: document.getElementById('clock'),
    halfEl: document.getElementById('half'),
    shapeFill: document.getElementById('shapefill'),
    shapeValue: document.getElementById('shapevalue'),
    shapePips: document.getElementById('shapepips'),
    lawEl: document.getElementById('lawstats'),
    pitchEl: document.getElementById('pitchdims'),
    flashEl: document.getElementById('flash'),
    dilemmaEl: document.getElementById('dilemma'),
    bannerEl: document.getElementById('banner'),
    resultEl: document.getElementById('result'),
    resultScore: document.getElementById('resultscore'),
    resultScorers: document.getElementById('resultscorers'),
    resultStats: document.getElementById('resultstats'),
    bannerTimer: null,
  };
};

STM.updateScoreHud = function updateScoreHud(game) {
  const sb = game.scoreboard;
  sb.scoreEl.textContent = game.score.home + ' – ' + game.score.away;
  sb.clockEl.textContent = STM.clockLabel(game.clock);
  sb.halfEl.textContent = STM.halfLabel(game.clock);
};

STM.updateShapeHud = function updateShapeHud(game) {
  const sb = game.scoreboard;
  sb.shapeFill.style.width = Math.round(game.shape / STM.SHAPE_MAX * 100) + '%';
  sb.shapeValue.textContent = game.shape + ' / ' + STM.SHAPE_MAX;
  if (sb.shapePips) {
    let pips = '';
    for (let i = 0; i < STM.SHAPE_MAX; i++) pips += i < game.shape ? '●' : '○';
    sb.shapePips.textContent = pips;
  }
  if (game.shape >= STM.SHAPE_MAX) sb.shapeFill.classList.add('shaped');
  else sb.shapeFill.classList.remove('shaped');
};

/* The law strip: the move's arithmetic, live — passes, Shape, the
   carrier's stamina, the ×2 tax state and the keeper's current odds.
   This strip is the footer of the cover frame. */
STM.updateLawHud = function updateLawHud(game) {
  const sb = game.scoreboard;
  if (!sb.lawEl) return;
  /* At full time the result panel carries the stats; the strip would only
     repeat the reset state and contradict it. */
  if (game.clock.state === 'fulltime') { sb.lawEl.style.display = 'none'; return; }
  sb.lawEl.style.display = '';
  /* A shot in flight: the strip tells the shot's story — the Shape it was
     struck with and the odds it bought — until it is resolved. */
  const shot = game.lastShot;
  if (shot && !shot.resolved && !game.ball.owner) {
    sb.lawEl.textContent =
      'SHOT AWAY · STRUCK AT SHAPE ' + shot.shape + '/' + STM.SHAPE_MAX +
      ' · KEEPER SAVES ' + Math.round(shot.odds * 100) + '% ON THIS SHOT' +
      ' · STRUCK AFTER ' + shot.passes + ' PASSES';
    return;
  }
  const carrier = game.ball.owner ||
    (game.passInFlight ? game.passInFlight.passer : null) || game.selected;
  const stam = carrier ? Math.round(carrier.stamina) : '—';
  const tax = game.movePasses >= STM.SHAPE_TAX_FROM_PASS ? ' ×2' : '';
  const savePct = Math.round(STM.keeperSaveOdds(game.shape) * 100);
  sb.lawEl.textContent =
    'PASSES ' + game.movePasses +
    ' · SHAPE ' + game.shape + '/' + STM.SHAPE_MAX +
    ' · CARRIER STAMINA ' + stam + '%' + tax +
    ' · KEEPER SAVES ' + savePct + '% AT THIS SHAPE';
};

/* The pitch strip: the headline law's arithmetic, always on screen —
   the size the pitch is NOW, the size the next goal steals it to, and
   the one thing that never shrinks: the 7.32 m goals. This strip is
   the second footer of every frame, under the Shape strip. */
STM.updatePitchHud = function updatePitchHud(game) {
  const sb = game.scoreboard;
  if (!sb.pitchEl) return;
  const L = STM.PITCH.length, W = STM.PITCH.width;
  const total = game.score.home + game.score.away;
  if (total === 0) {
    sb.pitchEl.textContent =
      'PITCH 105 × 68 M · FIRST GOAL SHRINKS IT TO 99 × 64 · GOALS STAY 7.32 M';
  } else if (L === STM.MIN_LENGTH && W === STM.MIN_WIDTH) {
    sb.pitchEl.textContent =
      'PITCH NOW 75 × 48 M · SHRUNK ' + Math.min(5, total) + ' TIMES FROM 105 × 68' +
      ' · IT CAN SHRINK NO MORE · GOALS STILL 7.32 M';
  } else {
    const next = STM.dimsForGoals(total + 1);
    sb.pitchEl.textContent =
      'PITCH NOW ' + L + ' × ' + W + ' M · SHRUNK FROM 105 × 68' +
      ' · NEXT GOAL: ' + next.length + ' × ' + next.width + ' · GOALS STAY 7.32 M';
  }
};

/* A one-line reason flash (e.g. why a shot was refused). Stays up in
   frozen shot mode; in live play it fades like a banner. */
STM.flashReason = function flashReason(game, text) {
  game.lastFlash = text;
  const sb = game.scoreboard;
  if (!sb.flashEl) return;
  sb.flashEl.textContent = text;
  sb.flashEl.classList.add('show');
  if (game.shotMode) return;
  if (sb.flashTimer) clearTimeout(sb.flashTimer);
  sb.flashTimer = setTimeout(function () {
    sb.flashEl.classList.remove('show');
  }, 2400);
};

/* The dilemma card: the frozen decision the cover is built around.
   Ember lead 2-1 on a pitch that has already shrunk three times, and the
   next goal — either way — steals more of it. Every option is costed
   from the live numbers, and the losing option is named: drifting
   between hunting and holding, on a pitch this small, is how the
   lead dies. */
STM.showDilemma = function showDilemma(game) {
  const sb = game.scoreboard;
  if (!sb.dilemmaEl) return;
  const L = STM.PITCH.length, W = STM.PITCH.width;
  const total = game.score.home + game.score.away;
  const next = STM.dimsForGoals(total + 1);
  const left = Math.max(0, 240 - game.clock.seconds);
  sb.dilemmaEl.innerHTML =
    '<div class="dilemma-title">THE DECISION — EMBER 2–1 UP · PITCH ' + L + ' × ' + W + ' · ' + left + ' SECONDS LEFT</div>' +
    '<div class="dilemma-opt"><b>HUNT THE THIRD</b> — one more goal shrinks it to ' + next.length + ' × ' + next.width + ': their long balls die in the small pitch, and the 7.32 m goals loom larger.</div>' +
    '<div class="dilemma-opt"><b>PARK THE BUS</b> — defend the 2–1: but on ' + L + ' × ' + W + ' every clearance comes straight back. There is nowhere left to hide.</div>' +
    '<div class="dilemma-opt"><b>DRIFT BETWEEN THE TWO</b> — neither hunt nor hold. <span class="loser">← THE LOSER</span></div>';
  sb.dilemmaEl.classList.remove('hidden');
};

STM.hideDilemma = function hideDilemma(game) {
  const sb = game.scoreboard;
  if (sb.dilemmaEl) sb.dilemmaEl.classList.add('hidden');
};

STM.showBanner = function showBanner(game, text, small) {
  const sb = game.scoreboard;
  sb.bannerEl.textContent = text;
  sb.bannerEl.classList.toggle('small', !!small);
  sb.bannerEl.classList.add('show');
  if (sb.bannerTimer) clearTimeout(sb.bannerTimer);
  /* In frozen shot mode the banner must stay up for the capture. */
  if (game.shotMode) return;
  sb.bannerTimer = setTimeout(function () {
    sb.bannerEl.classList.remove('show');
  }, 2200);
};

STM.hideBanner = function hideBanner(game) {
  const sb = game.scoreboard;
  sb.bannerEl.classList.remove('show');
  if (sb.bannerTimer) { clearTimeout(sb.bannerTimer); sb.bannerTimer = null; }
};

STM.showResult = function showResult(game) {
  const sb = game.scoreboard;
  if (sb.lawEl) sb.lawEl.style.display = 'none';
  const home = STM.TEAMS.home.name, away = STM.TEAMS.away.name;
  sb.resultScore.textContent = home + ' ' + game.score.home + ' – ' + game.score.away + ' ' + away;
  const lines = game.goals.map(function (g) {
    return STM.clockMinute({ seconds: g.at }) + "' " + g.scorerName + ' (' + STM.TEAMS[g.team].name + ')';
  });
  sb.resultScorers.textContent = lines.length ? 'Goals: ' + lines.join('  ·  ') : 'No goals — a goalless draw.';
  const totalGoals = game.score.home + game.score.away;
  sb.resultStats.textContent =
    'Passes completed ' + game.stats.passes +
    '  ·  Attacking passes ' + game.stats.attackingPasses +
    '  ·  Tackles ' + game.stats.tackles +
    '  ·  Shots ' + game.stats.shots +
    '  ·  Saves ' + game.stats.saves +
    '  ·  Peak Shape ' + Math.round(game.stats.peakShape) + ' / ' + STM.SHAPE_MAX +
    '  ·  Final pitch ' + STM.PITCH.length + ' × ' + STM.PITCH.width + ' m' +
    ' (shrunk ' + Math.min(5, totalGoals) + ' of 5 times from 105 × 68)';
  sb.resultEl.classList.remove('hidden');
};

STM.hideResult = function hideResult(game) {
  game.scoreboard.resultEl.classList.add('hidden');
  if (game.scoreboard.lawEl) game.scoreboard.lawEl.style.display = '';
};
