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
  return {
    x: 0, z: 0, y: STM.BALL_RADIUS,
    vx: 0, vy: 0, vz: 0,
    owner: null, lastTouch: null,
    mesh: mesh, shadowBlob: shadowBlob, ballRing: ballRing,
    rollAngle: 0,
  };
};

STM.resetBall = function resetBall(ball, x, z) {
  ball.x = x; ball.z = z; ball.y = STM.BALL_RADIUS;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.owner = null;
};

STM.kickBall = function kickBall(ball, tx, tz, speed, arcHeight) {
  const dx = tx - ball.x, dz = tz - ball.z;
  const d = Math.hypot(dx, dz) || 1;
  ball.vx = (dx / d) * speed;
  ball.vz = (dz / d) * speed;
  /* arcHeight: the peak of the rise; vy solves the parabola for the flight. */
  ball.vy = arcHeight > 0 ? Math.sqrt(2 * STM.GRAVITY * arcHeight) : 0;
  ball.y = Math.max(ball.y, STM.BALL_RADIUS);
  ball.owner = null;
};

/* Step the ball one tick. Returns 'goal-home' | 'goal-away' | 'out' | null.
   goal-home means the ball crossed the away goal line: home scored. */
STM.stepBall = function stepBall(ball, dt) {
  const P = STM.PITCH;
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
