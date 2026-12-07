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

/* The dilemma card: the frozen decision the cover is built around. Both
   options are costed from the live numbers, and the losing option is
   named — shoot now, and the keeper is favoured; pass once more, and
   the carrier is spent with the press already on him. */
STM.showDilemma = function showDilemma(game) {
  const sb = game.scoreboard;
  if (!sb.dilemmaEl) return;
  const carrier = game.ball.owner;
  const stam = carrier ? Math.round(carrier.stamina) : 0;
  const saveNow = Math.round(STM.keeperSaveOdds(game.shape) * 100);
  const saveNext = Math.round(STM.keeperSaveOdds(Math.min(STM.SHAPE_MAX, game.shape + 1)) * 100);
  sb.dilemmaEl.innerHTML =
    '<div class="dilemma-title">THE DECISION — SHAPE ' + game.shape + ', STAMINA ' + stam + '%</div>' +
    '<div class="dilemma-opt"><b>SHOOT NOW</b> — nearly straight: the keeper saves ' + saveNow + '% of these. <span class="loser">← THE LOSER</span></div>' +
    '<div class="dilemma-opt"><b>ONE MORE PASS</b> — Shape ' + Math.min(STM.SHAPE_MAX, game.shape + 1) + ', keeper down to ' + saveNext + '% — but the carrier is spent and the press is on him.</div>';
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
  sb.resultStats.textContent =
    'Passes completed ' + game.stats.passes +
    '  ·  Attacking passes ' + game.stats.attackingPasses +
    '  ·  Tackles ' + game.stats.tackles +
    '  ·  Shots ' + game.stats.shots +
    '  ·  Saves ' + game.stats.saves +
    '  ·  Peak Shape ' + Math.round(game.stats.peakShape) + ' / ' + STM.SHAPE_MAX;
  sb.resultEl.classList.remove('hidden');
};

STM.hideResult = function hideResult(game) {
  game.scoreboard.resultEl.classList.add('hidden');
  if (game.scoreboard.lawEl) game.scoreboard.lawEl.style.display = '';
};
