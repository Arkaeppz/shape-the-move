/* Seeded RNG for SHAPE THE MOVE: every random draw in the match goes through
   this module, so a fixed seed replays the same match. mulberry32. */
window.STM = window.STM || {};

STM.createRng = function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

STM.hashSeed = function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/* The match-wide RNG. game.js reseeds it per match / per shot. */
STM.rng = STM.createRng(7);
STM.reseed = function reseed(seed) {
  STM.rng = STM.createRng(seed >>> 0);
};
