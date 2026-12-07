/* matchClock.js — the match clock: two halves, half-time, full-time.
   A match is 2 x 120 seconds of play; the clock only runs while the ball is
   live, so celebrations and stoppages never eat match time. */
window.STM = window.STM || {};

STM.HALF_LENGTH = 120;
STM.HALVES = 2;

STM.createClock = function createClock() {
  return {
    seconds: 0,
    half: 1,
    running: false,
    state: 'kickoff',
    stateT: 0,
  };
};

STM.clockLabel = function clockLabel(clock) {
  const total = Math.floor(clock.seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
};

STM.halfLabel = function halfLabel(clock) {
  if (clock.state === 'fulltime') return 'FULL TIME';
  if (clock.state === 'halftime') return 'HALF TIME';
  return clock.half === 1 ? '1ST HALF' : '2ND HALF';
};

/* Advance the clock one tick. Returns 'halftime' | 'fulltime' | null. */
STM.stepClock = function stepClock(clock, dt) {
  if (!clock.running) return null;
  clock.seconds += dt;
  if (clock.seconds >= STM.HALF_LENGTH * clock.half) {
    clock.running = false;
    if (clock.half >= STM.HALVES) {
      clock.state = 'fulltime';
      return 'fulltime';
    }
    clock.state = 'halftime';
    return 'halftime';
  }
  return null;
};

STM.clockMinute = function clockMinute(clock) {
  return Math.floor(clock.seconds / 60) + 1;
};
