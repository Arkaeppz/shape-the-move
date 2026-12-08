/* shapeChain.js — the law, drawn into the scene. EVERY PASS BENDS THE
   NEXT SHOT is not only a banner: the move that built the Shape is drawn
   on the pitch as a glowing amber chain through the points where each
   pass was played and received (numbered pips 1..n), running into the
   carrier, and — while the carrier is in shooting range — the shot he
   is about to strike is projected as a dotted curve, simulated with the
   exact stepBall / shapeShot arithmetic, bending around the wall toward
   the far corner. This file only observes the match state and draws: it
   wraps STM.render and never touches a gameplay rule. In the frozen
   ?shot= states the chain history is scripted by shots.js through
   game.chainScript (an array of {x, z} points, origin first). */
window.STM = window.STM || {};

STM.CHAIN_AMBER = 0xffb52e;
STM.CHAIN_RIBBON_Y = 0.07;

STM._chainState = {
  points: [],        /* live move: pass origins + reception points */
  lastPasses: 0,     /* movePasses seen last frame (reset detection) */
  passRef: null,     /* the passInFlight object already recorded */
  group: null,       /* THREE.Group holding ribbon, glow, pips, curve */
  ribbon: null,
  glow: null,
  curve: null,
  pips: [],
};

/* A numbered pip: an amber disc with a dark numeral, drawn on canvas so
   the numbers stay crisp at screenshot size. */
STM.makePipSprite = function makePipSprite(n) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.beginPath();
  g.arc(64, 64, 52, 0, Math.PI * 2);
  g.fillStyle = '#ffb52e';
  g.fill();
  g.lineWidth = 9;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.fillStyle = '#231600';
  g.font = 'bold 64px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), 64, 68);
  const tex = new THREE.CanvasTexture(c);
  if ('colorSpace' in tex && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false,
  }));
  sprite.scale.set(1.55, 1.55, 1);
  return sprite;
};

STM.ensureChainObjects = function ensureChainObjects(game) {
  const S = STM._chainState;
  if (S.group || !game.scene) return;
  S.group = new THREE.Group();
  S.group.name = 'shape-chain';
  const ribbonMat = new THREE.MeshBasicMaterial({
    color: STM.CHAIN_AMBER, transparent: true, opacity: 0.92,
    side: THREE.DoubleSide, depthWrite: false,
  });
  S.ribbon = new THREE.Mesh(new THREE.BufferGeometry(), ribbonMat);
  S.ribbon.frustumCulled = false;
  S.ribbon.renderOrder = 3;
  const glowMat = new THREE.MeshBasicMaterial({
    color: STM.CHAIN_AMBER, transparent: true, opacity: 0.20,
    side: THREE.DoubleSide, depthWrite: false,
  });
  S.glow = new THREE.Mesh(new THREE.BufferGeometry(), glowMat);
  S.glow.frustumCulled = false;
  S.glow.renderOrder = 2;
  S.group.add(S.glow);
  S.group.add(S.ribbon);
  for (let i = 1; i <= 6; i++) {
    const pip = STM.makePipSprite(i);
    pip.visible = false;
    pip.renderOrder = 4;
    S.pips.push(pip);
    S.group.add(pip);
  }
  /* The projected bend is a dotted path, not a line: a 1px line vanishes
     in a still frame, a row of white dots reads at any size. */
  S.dots = [];
  const dotGeo = new THREE.SphereGeometry(0.26, 10, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false });
  for (let i = 0; i < 30; i++) {
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.visible = false;
    dot.renderOrder = 4;
    S.dots.push(dot);
    S.group.add(dot);
  }
  game.scene.add(S.group);
};

/* Track the live move: when a pass leaves a boot, remember where the
   move started; when a pass completes (movePasses rises), remember the
   reception point. A reset (turnover, spent shot, kickoff) zeroes
   movePasses — the chain dies with the move. */
STM.trackShapeChain = function trackShapeChain(game) {
  const S = STM._chainState;
  if (game.movePasses < S.lastPasses) {
    S.points = [];
    S.passRef = null;
  }
  if (game.passInFlight && game.passInFlight !== S.passRef) {
    S.passRef = game.passInFlight;
    if (!S.points.length) {
      S.points.push({
        x: game.passInFlight.startX, z: game.passInFlight.startZ,
      });
    }
  }
  if (game.movePasses > S.lastPasses && game.ball.owner) {
    S.points.push({ x: game.ball.owner.x, z: game.ball.owner.z });
    if (S.points.length > 8) S.points.shift();
  }
  S.lastPasses = game.movePasses;
};

/* A flat ribbon through the chain points: a Catmull-Rom smoothing of the
   polyline, fanned to the given width on the turf. */
STM.buildRibbonGeometry = function buildRibbonGeometry(points, width) {
  const v3 = points.map(function (p) {
    return new THREE.Vector3(p.x, STM.CHAIN_RIBBON_Y, p.z);
  });
  const curve = new THREE.CatmullRomCurve3(v3, false, 'catmullrom', 0.15);
  const n = Math.max(10, points.length * 12);
  const samples = curve.getPoints(n);
  const positions = new Float32Array((n + 1) * 2 * 3);
  const indices = [];
  for (let i = 0; i <= n; i++) {
    const p = samples[i];
    const q = samples[Math.min(n, i + 1)];
    const r = samples[Math.max(0, i - 1)];
    let tx = q.x - r.x, tz = q.z - r.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    const px = -tz * width / 2, pz = tx * width / 2;
    positions.set([p.x + px, STM.CHAIN_RIBBON_Y, p.z + pz], i * 6);
    positions.set([p.x - px, STM.CHAIN_RIBBON_Y, p.z - pz], i * 6 + 3);
    if (i < n) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
};

/* The projected bend: the shot the carrier is weighing up, simulated
   with shapeShot's own numbers — aim wide of the far post by the Shape,
   curve signed back inside, arc from the shot distance — integrated with
   stepBall's equations (curve acceleration perpendicular to the flight,
   gravity, turf bounce, rolling friction). Returns Vector3 points, or
   null when no shot is on. */
STM.projectBendCurve = function projectBendCurve(game, carrier) {
  if (!carrier || game.shape < 1 || game.passInFlight) return null;
  const dir = STM.attackDir(game, carrier.team);
  const goalX = dir * STM.HALF_L;
  const d = Math.hypot(goalX - carrier.x, carrier.z);
  if (d > 34 || carrier.x * dir < 2) return null;
  const bend = game.shape / STM.SHAPE_MAX;
  /* Aim across the goal at the far corner (shapeShot's wide aim, with
     the random side fixed to the far side and the noise at its mean). */
  const side = carrier.z <= 0 ? 1 : -1;
  const aimZ = side * (1.1 + bend * 3.6);
  const curveAccel = -side * dir * bend * bend * 15;
  const ball = game.ball;
  const tx = goalX + dir * 2, tz = aimZ;
  const dx = tx - ball.x, dz = tz - ball.z;
  const dist = Math.hypot(dx, dz) || 1;
  let vx = (dx / dist) * STM.SHOT_SPEED;
  let vz = (dz / dist) * STM.SHOT_SPEED;
  const arc = Math.min(2.3, 0.8 + d * 0.05) + 0.2;
  let vy = Math.sqrt(2 * STM.GRAVITY * arc);
  let curveT = Math.max(0.3, d / STM.SHOT_SPEED) * 0.95;
  let x = ball.x, z = ball.z, y = Math.max(ball.y, STM.BALL_RADIUS);
  const pts = [new THREE.Vector3(x, y, z)];
  const dt = 1 / 60;
  for (let i = 0; i < 110; i++) {
    if (curveT > 0 && curveAccel !== 0) {
      const sp = Math.hypot(vx, vz);
      if (sp > 0.5) {
        const px = -vz / sp, pz = vx / sp;
        vx += px * curveAccel * dt;
        vz += pz * curveAccel * dt;
      }
      curveT -= dt;
    }
    x += vx * dt;
    z += vz * dt;
    y += vy * dt;
    vy -= STM.GRAVITY * dt;
    if (y < STM.BALL_RADIUS) {
      y = STM.BALL_RADIUS;
      if (vy < 0) vy = -vy * 0.45;
      if (Math.abs(vy) < 1.2) vy = 0;
    }
    const fr = Math.max(0, 1 - 0.55 * dt);
    vx *= fr;
    vz *= fr;
    pts.push(new THREE.Vector3(x, y, z));
    if ((x - goalX) * dir > 1.2) break;
  }
  return pts;
};

STM.updateShapeChain = function updateShapeChain(game) {
  if (!game.scene || !game.ball || game.fallback2d) return;
  STM.ensureChainObjects(game);
  const S = STM._chainState;
  if (!S.group) return;

  /* Points source: the scripted history in shot mode, the tracked move
     in live play. The ribbon then runs on into the carrier's feet. */
  let pts;
  if (game.chainScript && game.chainScript.length) {
    pts = game.chainScript.slice();
  } else {
    STM.trackShapeChain(game);
    pts = S.points.slice();
  }
  const owner = game.ball.owner;
  if (owner && pts.length) {
    const last = pts[pts.length - 1];
    if (Math.hypot(owner.x - last.x, owner.z - last.z) > 0.4) {
      pts.push({ x: owner.x, z: owner.z });
    }
  }

  if (pts.length >= 2) {
    S.ribbon.geometry.dispose();
    S.ribbon.geometry = STM.buildRibbonGeometry(pts, 0.95);
    S.glow.geometry.dispose();
    S.glow.geometry = STM.buildRibbonGeometry(pts, 2.3);
    S.ribbon.visible = true;
    S.glow.visible = true;
  } else {
    S.ribbon.visible = false;
    S.glow.visible = false;
  }
  /* Pips sit on the reception points: every point after the origin.
     The pip under the carrier's own feet is skipped — the ribbon running
     into him already says he is the end of the chain. */
  for (let i = 0; i < S.pips.length; i++) {
    const p = pts[i + 1];
    const underCarrier = owner && p &&
      Math.hypot(owner.x - p.x, owner.z - p.z) < 1.2;
    if (p && !underCarrier) {
      S.pips[i].position.set(p.x, 1.35, p.z);
      S.pips[i].visible = true;
    } else {
      S.pips[i].visible = false;
    }
  }

  /* Dots along the projected bend, spaced by arc length. */
  const curvePts = owner && (game.state === 'play' || game.shotMode)
    ? STM.projectBendCurve(game, owner) : null;
  let dotCount = 0;
  if (curvePts && curvePts.length > 2) {
    let acc = 0;
    for (let i = 1; i < curvePts.length && dotCount < S.dots.length; i++) {
      acc += curvePts[i].distanceTo(curvePts[i - 1]);
      if (acc >= 1.35) {
        acc = 0;
        const dot = S.dots[dotCount++];
        dot.position.copy(curvePts[i]);
        dot.visible = true;
      }
    }
  }
  for (let i = dotCount; i < S.dots.length; i++) S.dots[i].visible = false;
};

/* Observe and draw on every render; the base render runs untouched. */
STM._baseRender = STM.render;
STM.render = function render(game) {
  STM.updateShapeChain(game);
  STM._baseRender(game);
};
