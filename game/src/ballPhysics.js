/* ballPhysics.js — the ball: rolling, friction, bouncing, arcing shots,
   goal detection and throw-ins. The ball lives in x/z on the pitch plus a
   height y for shots that rise. */
window.STM = window.STM || {};

STM.BALL_RADIUS = 0.62;
STM.GRAVITY = 18;

STM.makeBallTexture = function makeBallTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f4';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#151515';
  const spots = [[20, 16], [64, 10], [108, 18], [40, 44], [88, 46], [64, 32]];
  spots.forEach(function (s) {
    g.beginPath();
    g.arc(s[0], s[1], 8, 0, Math.PI * 2);
    g.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  return tex;
};

STM.createBall = function createBall(scene) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(STM.BALL_RADIUS, 20, 14),
    new THREE.MeshLambertMaterial({ map: STM.makeBallTexture() })
  );
  mesh.castShadow = true;
  scene.add(mesh);
  const shadowBlob = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.position.y = 0.03;
  scene.add(shadowBlob);
  /* A white ring under the ball so it reads at speed at broadcast distance. */
  const ballRing = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.05, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
  );
  ballRing.rotation.x = -Math.PI / 2;
  ballRing.position.y = 0.04;
  scene.add(ballRing);
  /* The flight trail: a fading line through the ball's recent positions,
     so a bending shot's curve is visible — in play and in a still frame. */
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STM.TRAIL_POINTS * 3), 3));
  const trailLine = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false,
  }));
  trailLine.frustumCulled = false;
  scene.add(trailLine);
  return {
    x: 0, z: 0, y: STM.BALL_RADIUS,
    vx: 0, vy: 0, vz: 0,
    curve: 0, curveT: 0,
    trail: [], trailLine: trailLine,
    owner: null, lastTouch: null,
    mesh: mesh, shadowBlob: shadowBlob, ballRing: ballRing,
    rollAngle: 0,
  };
};

STM.TRAIL_POINTS = 26;

/* Record the ball's flight into the trail line (fast balls only). */
STM.recordTrail = function recordTrail(ball) {
  if (STM.ballSpeed(ball) > 12) {
    ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > STM.TRAIL_POINTS) ball.trail.length = STM.TRAIL_POINTS;
  } else if (ball.trail.length) {
    ball.trail.pop();
  }
  const attr = ball.trailLine.geometry.getAttribute('position');
  for (let i = 0; i < STM.TRAIL_POINTS; i++) {
    const p = ball.trail[Math.min(i, ball.trail.length - 1)] || ball;
    attr.setXYZ(i, p.x, p.y, p.z);
  }
  attr.needsUpdate = true;
  ball.trailLine.visible = ball.trail.length > 1;
};

STM.resetBall = function resetBall(ball, x, z) {
  ball.x = x; ball.z = z; ball.y = STM.BALL_RADIUS;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.curve = 0; ball.curveT = 0;
  ball.trail.length = 0;
  const attr = ball.trailLine.geometry.getAttribute('position');
  for (let i = 0; i < STM.TRAIL_POINTS; i++) attr.setXYZ(i, x, STM.BALL_RADIUS, z);
  attr.needsUpdate = true;
  ball.trailLine.visible = false;
  ball.owner = null;
};

/* kickBall with an optional curve: a lateral acceleration (m/s^2) that
   bends the flight sideways — this is how a shaped shot curls around a
   wall. The bend acts for curveSeconds, then the ball flies true. */
STM.kickBall = function kickBall(ball, tx, tz, speed, arcHeight, curve, curveSeconds) {
  const dx = tx - ball.x, dz = tz - ball.z;
  const d = Math.hypot(dx, dz) || 1;
  ball.vx = (dx / d) * speed;
  ball.vz = (dz / d) * speed;
  /* arcHeight: the peak of the rise; vy solves the parabola for the flight. */
  ball.vy = arcHeight > 0 ? Math.sqrt(2 * STM.GRAVITY * arcHeight) : 0;
  ball.y = Math.max(ball.y, STM.BALL_RADIUS);
  ball.curve = curve || 0;
  ball.curveT = curveSeconds || 0;
  ball.trail.length = 0;
  ball.owner = null;
};

/* Step the ball one tick. Returns 'goal-home' | 'goal-away' | 'out' | null.
   goal-home means the ball crossed the away goal line: home scored. */
STM.stepBall = function stepBall(ball, dt) {
  const P = STM.PITCH;
  /* The bend: while curveT lasts, accelerate sideways — perpendicular to
     the flight — so the path curls instead of running straight. */
  if (ball.curveT > 0 && ball.curve !== 0) {
    const sp = Math.hypot(ball.vx, ball.vz);
    if (sp > 0.5) {
      const px = -ball.vz / sp, pz = ball.vx / sp;
      ball.vx += px * ball.curve * dt;
      ball.vz += pz * ball.curve * dt;
    }
    ball.curveT -= dt;
  }
  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;
  ball.y += ball.vy * dt;
  ball.vy -= STM.GRAVITY * dt;
  if (ball.y < STM.BALL_RADIUS) {
    ball.y = STM.BALL_RADIUS;
    if (ball.vy < 0) ball.vy = -ball.vy * 0.45;
    if (Math.abs(ball.vy) < 1.2) ball.vy = 0;
  }
  /* Rolling friction on the turf. */
  const fr = Math.max(0, 1 - 0.55 * dt);
  ball.vx *= fr;
  ball.vz *= fr;
  if (Math.hypot(ball.vx, ball.vz) < 0.05) { ball.vx = 0; ball.vz = 0; }
  /* Rolling rotation so the ball reads at speed. */
  const sp = Math.hypot(ball.vx, ball.vz);
  if (sp > 0.01) {
    ball.rollAngle += (sp * dt) / STM.BALL_RADIUS;
    ball.mesh.rotation.set(0, Math.atan2(ball.vz, ball.vx), 0);
    ball.mesh.rotateZ(ball.rollAngle * 0.15);
  }
  ball.mesh.position.set(ball.x, ball.y, ball.z);
  ball.shadowBlob.position.set(ball.x, 0.03, ball.z);
  ball.ballRing.position.set(ball.x, 0.04, ball.z);
  STM.recordTrail(ball);
  const hFrac = Math.max(0, 1 - (ball.y - STM.BALL_RADIUS) / 6);
  ball.shadowBlob.material.opacity = 0.28 * hFrac;
  ball.shadowBlob.scale.setScalar(0.6 + 0.4 * hFrac);

  /* Goal mouths: |z| inside the goal, centre under the bar, past the line. */
  if (Math.abs(ball.z) < P.goalWidth / 2 - 0.1 && ball.y < P.goalHeight) {
    if (ball.x > STM.HALF_L + 0.2) return 'goal-home';
    if (ball.x < -STM.HALF_L - 0.2) return 'goal-away';
  }
  /* Out of bounds: past a line outside the goal mouth, over a touchline,
     or past the back of the net (2.2 m deep) after flying over the bar. */
  if (ball.x > STM.HALF_L + 2.5 || ball.x < -STM.HALF_L - 2.5 ||
      ball.z > STM.HALF_W + 1.5 || ball.z < -STM.HALF_W - 1.5) {
    return 'out';
  }
  /* Posts: keep the ball out of the goal frame itself. */
  return null;
};

STM.ballSpeed = function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vz);
};
