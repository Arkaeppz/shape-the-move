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
  sb.shapeFill.style.width = Math.round(game.shape) + '%';
  sb.shapeValue.textContent = Math.round(game.shape);
  if (game.shape >= 60) sb.shapeFill.classList.add('shaped');
  else sb.shapeFill.classList.remove('shaped');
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
    '  ·  Peak Shape ' + Math.round(game.stats.peakShape);
  sb.resultEl.classList.remove('hidden');
};

STM.hideResult = function hideResult(game) {
  game.scoreboard.resultEl.classList.add('hidden');
};
