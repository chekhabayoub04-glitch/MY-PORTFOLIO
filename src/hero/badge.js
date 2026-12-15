// The badge: a yellow ID card on a yellow lanyard, hanging into the hero.
// You can grab it (mouse or finger) and throw it; it swings, twists to show
// its back, and settles. Scrolling the page makes it lag and sway.
//
// Physics is a small hand-written Verlet system (no engine to download):
//   - the strap: N particles, rope constraints (resist stretch, allow slack)
//   - the card: 5 particles (slot + 4 corners), every pair held at its rest
//     distance, so it moves as one rigid plate
// Fixed 120 Hz steps from a bounded accumulator; the backlog is dropped after
// a stall (tab switch, slow frame). The loop renders only while something
// moves, and sleeps when everything is still or the hero is off screen.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Vector3, Matrix4, Raycaster, Vector2, Plane,
  Group, Mesh, PlaneGeometry, ExtrudeGeometry, Shape, Path, BoxGeometry, TorusGeometry, BufferGeometry, BufferAttribute,
  MeshPhysicalMaterial, MeshStandardMaterial, TextureLoader, SRGBColorSpace, RepeatWrapping, LinearFilter, Color,
  AmbientLight, DirectionalLight, PMREMGenerator, NeutralToneMapping, DoubleSide,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const CW = 1.024, CH = 1.6, CT = .014;          // card size (texture is 1024 × 1600)
const SLOT = CH / 2 - (77 / 1600) * CH;         // slot centre, card space
const STRAP_W = .15, STRAP_TILE = STRAP_W * 5;  // strap texture is 128 × 640
const SEG = 12;                                 // strap particles after the anchor
const SAMPLES = 72;                             // strap mesh rows
const STEP = 1 / 120, MAX_STEPS = 6, ITER = 10;
// The strap is rubber: each rope link corrects only part of its stretch per
// pass, so pulling stretches it and letting go springs it back (it can't go
// past STRETCH_MAX). Its rest length is calibrated so the card still hangs
// exactly where the picture does.
const ROPE_K = .36, STRETCH_MAX = 2.2, VMAX = .045;   // tuned offline: a pull and release bounces 3-4 times, settles in ~2.5 s
const GRAVITY = 30, DAMP = .992;

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export async function createBadge({ canvas, area, rtl = false, rest = false, onReady }) {
  const mobile = () => innerWidth < 1024;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile() ? 1.75 : 2));
  renderer.toneMapping = NeutralToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new PerspectiveCamera(20, 1, .1, 100);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .55;
  pmrem.dispose();
  scene.add(new AmbientLight(0xffffff, .35));
  const key = new DirectionalLight(0xfff1cc, 2.2); key.position.set(-3, 5, 6); scene.add(key);
  const rim = new DirectionalLight(0xffc640, 1.4); rim.position.set(4, -2, -3); scene.add(rim);

  // ── Textures ──────────────────────────────────────────────
  const loader = new TextureLoader();
  const big = !mobile() || devicePixelRatio > 2;
  const V = '?v=5';   // bump when the textures change, so no browser keeps the old card
  // The card is drawn at or below the texture's own size, so the faces skip
  // mipmaps (they blur a downscale under 2x) and keep the photo sharp
  const load = (url, crisp) => loader.loadAsync(url + V).then(t => {
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (crisp) { t.generateMipmaps = false; t.minFilter = LinearFilter; }
    return t;
  });
  const [front, back, strapTex] = await Promise.all([
    load('/hero/badge-front.webp', true),
    load(big ? '/hero/badge-back.webp' : '/hero/badge-back-512.webp', big),
    load('/hero/strap.webp'),
  ]);
  strapTex.wrapS = strapTex.wrapT = RepeatWrapping;

  // ── The card ──────────────────────────────────────────────
  const card = new Group();
  const face = (map, z, flip) => {
    const m = new Mesh(new PlaneGeometry(CW, CH), new MeshPhysicalMaterial({
      // half lit, half self-lit: the print keeps its real colours (the photo
      // reads as it is) while the light still slides over the plastic
      map, emissiveMap: map, emissive: new Color(0xffffff), emissiveIntensity: .5, color: new Color(0x8c8c8c),
      alphaTest: .5, transparent: false, roughness: .45, metalness: 0, clearcoat: .4, clearcoatRoughness: .2,
    }));
    m.position.z = z; if (flip) m.rotation.y = Math.PI;
    return m;
  };
  card.add(face(front, CT / 2 + .0006, false), face(back, -CT / 2 - .0006, true));
  // the edge: a rounded plate with the slot through it (caps hidden, faces cover them)
  const r = .064 * CW, s = new Shape();
  s.moveTo(-CW / 2 + r, -CH / 2); s.lineTo(CW / 2 - r, -CH / 2); s.quadraticCurveTo(CW / 2, -CH / 2, CW / 2, -CH / 2 + r);
  s.lineTo(CW / 2, CH / 2 - r); s.quadraticCurveTo(CW / 2, CH / 2, CW / 2 - r, CH / 2);
  s.lineTo(-CW / 2 + r, CH / 2); s.quadraticCurveTo(-CW / 2, CH / 2, -CW / 2, CH / 2 - r);
  s.lineTo(-CW / 2, -CH / 2 + r); s.quadraticCurveTo(-CW / 2, -CH / 2, -CW / 2 + r, -CH / 2);
  const hw = .09 * CW, hh = .019 * CH, hole = new Path();
  hole.absarc(-hw + hh, SLOT, hh, Math.PI / 2, Math.PI * 1.5, false); hole.absarc(hw - hh, SLOT, hh, Math.PI * 1.5, Math.PI / 2, false);
  s.holes.push(hole);
  const edgeGeo = new ExtrudeGeometry(s, { depth: CT, bevelEnabled: false, curveSegments: 6 });
  edgeGeo.translate(0, 0, -CT / 2);
  const edge = new Mesh(edgeGeo, [new MeshStandardMaterial({ visible: false }), new MeshStandardMaterial({ color: 0xE9A923, roughness: .5 })]);
  card.add(edge);
  // the clip: a dark steel jaw through the slot, a ring the strap loops through
  const steel = new MeshStandardMaterial({ color: 0x2b2b30, metalness: .9, roughness: .32 });
  const chrome = new MeshStandardMaterial({ color: 0xe8e8ec, metalness: 1, roughness: .18 });
  const jaw = new Mesh(new BoxGeometry(.13, .05, .028), steel);
  jaw.position.set(0, SLOT + .004, 0);
  const ring = new Mesh(new TorusGeometry(.03, .007, 8, 20), chrome);
  ring.position.set(0, SLOT + .05, 0);
  card.add(jaw, ring);
  card.matrixAutoUpdate = false;
  scene.add(card);

  // ── The strap mesh (rebuilt along the rope every frame) ───
  const rows = SAMPLES + 1;
  const pos = new Float32Array(rows * 2 * 3), uv = new Float32Array(rows * 2 * 2), nor = new Float32Array(rows * 2 * 3);
  const idx = [];
  for (let i = 0; i < SAMPLES; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (let i = 0; i < rows; i++) { uv[i * 4] = 0; uv[i * 4 + 2] = 1; }
  const strapGeo = new BufferGeometry();
  strapGeo.setAttribute('position', new BufferAttribute(pos, 3));
  strapGeo.setAttribute('normal', new BufferAttribute(nor, 3));
  strapGeo.setAttribute('uv', new BufferAttribute(uv, 2));
  strapGeo.setIndex(idx);
  const strap = new Mesh(strapGeo, new MeshStandardMaterial({ map: strapTex, roughness: .7, side: DoubleSide }));
  strap.frustumCulled = false;
  scene.add(strap);

  // ── Particles ─────────────────────────────────────────────
  // 0 = anchor (fixed), 1..SEG-1 strap, SEG = slot (on the card), then TL TR BL BR
  const n = SEG + 5, P = new Float32Array(n * 3), Q = new Float32Array(n * 3), W = new Float32Array(n);
  const TL = SEG + 1, TR = SEG + 2, BL = SEG + 3, BR = SEG + 4, SL = SEG;
  const local = { [SL]: [0, SLOT], [TL]: [-CW / 2, CH / 2], [TR]: [CW / 2, CH / 2], [BL]: [-CW / 2, -CH / 2], [BR]: [CW / 2, -CH / 2] };
  for (let i = 0; i < n; i++) W[i] = i === 0 ? 0 : i >= SEG ? .3 : 1;
  const rigid = [];
  const cardIds = [SL, TL, TR, BL, BR];
  for (let a = 0; a < cardIds.length; a++) for (let b = a + 1; b < cardIds.length; b++) {
    const [ax, ay] = local[cardIds[a]], [bx, by] = local[cardIds[b]];
    rigid.push(cardIds[a], cardIds[b], Math.hypot(ax - bx, ay - by));
  }
  let segLen = .1, view = { w: 1, h: 1 }, anchor = new Vector3();

  function layout() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Desktop: the card is ~52% of the hero's height, its slot 20% down.
    // Phones: the canvas covers the whole hero; the card hangs in the band
    // above the words (CSS --stage: min(56svh, 520px)), 78% of its height.
    const band = Math.min(innerHeight * .56, 520);
    const cardPx = mobile() ? band * .78 : h * .52;
    const slotPx = mobile() ? 72 + band * .09 + cardPx * .048 : h * .2;
    const vh = CH * h / cardPx;
    camera.position.set(0, 0, vh / (2 * Math.tan((camera.fov * Math.PI) / 360)));
    camera.updateProjectionMatrix();
    const vw = vh * camera.aspect;
    const old = anchor.clone();
    const ax = mobile() ? 0 : (rtl ? -.24 : .24) * vw;
    anchor.set(ax, vh / 2 + .25, 0);
    const len = anchor.y - (vh / 2 - (slotPx / h) * vh);
    const first = segLen === .1;
    view = { w: vw, h: vh, px: h };
    if (first) calibrate(len);
    segLen = len / SEG * cal;
    if (first) place(); else shift(anchor.x - old.x, anchor.y - old.y);
  }
  // Rubber sags under the card's weight: settle it a few times off screen and
  // shorten the links until the hanging card lands on the picture's spot
  let cal = 1;
  function calibrate(len) {
    for (let pass = 0; pass < 4; pass++) {
      segLen = len / SEG * cal;
      const keep = rest; rest = true; place(true); rest = keep;
      for (let s = 0; s < 720; s++) { integrate(STEP); constrain(); }
      cal *= len / (anchor.y - P[SEG * 3 + 1]);
    }
  }

  // Start: swung 70° to one side, so the first thing it does is fall into place.
  // Taking over from the picture (rest), it starts where the picture hangs,
  // with a breath of sway so it is plainly alive.
  function place(straight = false) {
    const ang = straight ? 0 : (rtl ? -1 : 1) * (rest ? .05 : 1.2);
    const c = Math.cos(ang), sn = Math.sin(ang);
    const put = (i, x, y, z = 0) => {
      // hang straight down from the anchor, then rotate the whole thing around it
      const dx = x, dy = y;
      P[i * 3] = anchor.x + dx * c - dy * sn; P[i * 3 + 1] = anchor.y + dx * sn + dy * c; P[i * 3 + 2] = z;
      Q[i * 3] = P[i * 3]; Q[i * 3 + 1] = P[i * 3 + 1]; Q[i * 3 + 2] = P[i * 3 + 2];
    };
    for (let i = 0; i <= SEG; i++) put(i, 0, -i * segLen);
    const sy = -SEG * segLen;
    for (const id of [TL, TR, BL, BR]) put(id, local[id][0], sy + local[id][1] - SLOT, rest ? 0 : (id === TR || id === BR) ? -.12 : .12);
  }
  function shift(dx, dy) {
    for (let i = 0; i < n; i++) { P[i * 3] += dx; P[i * 3 + 1] += dy; Q[i * 3] += dx; Q[i * 3 + 1] += dy; }
  }

  // ── Grabbing ──────────────────────────────────────────────
  const ray = new Raycaster(), ndc = new Vector2(), plane = new Plane(new Vector3(0, 0, 1), 0), hit = new Vector3();
  let grab = null;   // { w: [wTL, wTR, wBL, wBR], target: Vector3 }
  const toNdc = (x, y) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2);
    ray.setFromCamera(ndc, camera);
  };
  const inv = new Matrix4();
  function pick(x, y) {
    toNdc(x, y);
    const hits = ray.intersectObjects(card.children, false);
    return hits[0] || null;
  }
  function start(x, y) {
    const h = pick(x, y);
    if (!h) return false;
    inv.copy(card.matrixWorld).invert();
    const l = h.point.clone().applyMatrix4(inv);
    const s = Math.min(1, Math.max(0, l.x / CW + .5)), t = Math.min(1, Math.max(0, l.y / CH + .5));
    plane.set(new Vector3(0, 0, 1), -h.point.z);
    grab = { w: [(1 - s) * t, s * t, (1 - s) * (1 - t), s * (1 - t)], target: h.point.clone() };
    wake();
    return true;
  }
  function move(x, y) {
    if (!grab) return;
    toNdc(x, y);
    if (ray.ray.intersectPlane(plane, hit)) grab.target.copy(hit);
    wake();
  }
  function end() { grab = null; wake(); }

  // ── Simulation ────────────────────────────────────────────
  function integrate(dt) {
    const g = GRAVITY * dt * dt;
    for (let i = 1; i < n; i++) {
      const k = i * 3;
      for (let a = 0; a < 3; a++) {
        const p = P[k + a], v = (p - Q[k + a]) * DAMP;
        Q[k + a] = p;
        P[k + a] = p + Math.max(-VMAX, Math.min(VMAX, v)) - (a === 1 ? g : 0);
      }
      // keep it in front of the background and off the camera
      P[k + 2] = Math.max(-.6, Math.min(.45, P[k + 2]));
    }
  }
  function solve(a, b, rest, rope, k = 1) {
    const ia = a * 3, ib = b * 3;
    const dx = P[ib] - P[ia], dy = P[ib + 1] - P[ia + 1], dz = P[ib + 2] - P[ia + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    if (rope && d <= rest) return;
    const wa = W[a], wb = W[b], ws = wa + wb;
    if (!ws) return;
    const f = (d - rest) / d / ws * k;
    P[ia] += dx * f * wa; P[ia + 1] += dy * f * wa; P[ia + 2] += dz * f * wa;
    P[ib] -= dx * f * wb; P[ib + 1] -= dy * f * wb; P[ib + 2] -= dz * f * wb;
  }
  function constrain() {
    for (let it = 0; it < ITER; it++) {
      // the hand first, then the rubber strap, then the rigid card
      if (grab) {
        const ids = [TL, TR, BL, BR], w = grab.w;
        let gx = 0, gy = 0, gz = 0, w2 = 0;
        for (let k = 0; k < 4; k++) { gx += P[ids[k] * 3] * w[k]; gy += P[ids[k] * 3 + 1] * w[k]; gz += P[ids[k] * 3 + 2] * w[k]; w2 += w[k] * w[k]; }
        const kx = (grab.target.x - gx) * .3 / w2, ky = (grab.target.y - gy) * .3 / w2, kz = (grab.target.z - gz) * .3 / w2;
        for (let k = 0; k < 4; k++) { const b = ids[k] * 3; P[b] += kx * w[k]; P[b + 1] += ky * w[k]; P[b + 2] += kz * w[k]; }
      }
      P[0] = anchor.x; P[1] = anchor.y; P[2] = anchor.z;
      for (let i = 0; i < SEG; i++) solve(i, i + 1, segLen, true, ROPE_K);
      for (let j = 0; j < rigid.length; j += 3) solve(rigid[j], rigid[j + 1], rigid[j + 2], false);
    }
    // follow-the-leader, as a safety: past STRETCH_MAX the extra goes away
    // without adding speed (P and Q move together)
    const lim = segLen * STRETCH_MAX;
    for (let i = 1; i <= SEG; i++) {
      const a = (i - 1) * 3, b = i * 3;
      const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d <= lim) continue;
      const f = (lim - d) / d, sx = dx * f, sy = dy * f, sz = dz * f;
      const ids = i === SEG ? [SEG, TL, TR, BL, BR] : [i];
      for (const id of ids) { const k = id * 3; P[k] += sx; P[k + 1] += sy; P[k + 2] += sz; Q[k] += sx; Q[k + 1] += sy; Q[k + 2] += sz; }
    }
  }

  // ── Drawing ───────────────────────────────────────────────
  const vx = new Vector3(), vy = new Vector3(), vz = new Vector3(), c0 = new Vector3(), basis = new Matrix4();
  const at = (i, out) => out.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  const tl = new Vector3(), tr = new Vector3(), bl = new Vector3(), br = new Vector3();
  function poseCard() {
    at(TL, tl); at(TR, tr); at(BL, bl); at(BR, br);
    vx.subVectors(tr, tl).add(br).sub(bl).normalize();
    vy.addVectors(tl, tr).sub(bl).sub(br);
    vz.crossVectors(vx, vy).normalize();
    vy.crossVectors(vz, vx);
    c0.addVectors(tl, tr).add(bl).add(br).multiplyScalar(.25);
    basis.makeBasis(vx, vy, vz).setPosition(c0);
    card.matrix.copy(basis);
    card.matrixWorldNeedsUpdate = true;
  }
  // Catmull-Rom through the rope points, ribbon facing the camera, turning to
  // the card's own width over its last stretch so it meets the slot flat
  const pts = Array.from({ length: SEG + 2 }, () => new Vector3());
  const aim = new Vector3(), p = new Vector3(), t = new Vector3(), side = new Vector3(), toCam = new Vector3(), prev = new Vector3(), nrm = new Vector3();
  function cr(a, b, c, d, u, out) {
    const u2 = u * u, u3 = u2 * u;
    out.set(
      .5 * (2 * b.x + (-a.x + c.x) * u + (2 * a.x - 5 * b.x + 4 * c.x - d.x) * u2 + (-a.x + 3 * b.x - 3 * c.x + d.x) * u3),
      .5 * (2 * b.y + (-a.y + c.y) * u + (2 * a.y - 5 * b.y + 4 * c.y - d.y) * u2 + (-a.y + 3 * b.y - 3 * c.y + d.y) * u3),
      .5 * (2 * b.z + (-a.z + c.z) * u + (2 * a.z - 5 * b.z + 4 * c.z - d.z) * u2 + (-a.z + 3 * b.z - 3 * c.z + d.z) * u3),
    );
  }
  function poseStrap() {
    for (let i = 0; i <= SEG; i++) at(i, pts[i]);
    // the strap ends at the clip, just above the slot
    pts[SEG].addScaledVector(vy, .075);
    pts[SEG + 1].copy(pts[SEG]).sub(pts[SEG - 1]).add(pts[SEG]);
    let len = 0;
    for (let r = 0; r < rows; r++) {
      const f = (r / SAMPLES) * SEG, i = Math.min(SEG - 1, Math.floor(f)), u = f - i;
      cr(pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[i + 2], u, p);
      if (r > 0) { t.subVectors(p, prev); len += t.length(); t.normalize(); } else { t.subVectors(pts[1], pts[0]).normalize(); }
      toCam.subVectors(camera.position, p).normalize();
      side.crossVectors(t, toCam).normalize();
      const k = Math.max(0, (r / SAMPLES - .7) / .3);
      if (k > 0) { aim.copy(vx); if (side.dot(aim) < 0) aim.negate(); side.lerp(aim, k * k).normalize(); }
      nrm.crossVectors(side, t).normalize();
      const o = r * 6;
      pos[o] = p.x - side.x * STRAP_W / 2; pos[o + 1] = p.y - side.y * STRAP_W / 2; pos[o + 2] = p.z - side.z * STRAP_W / 2;
      pos[o + 3] = p.x + side.x * STRAP_W / 2; pos[o + 4] = p.y + side.y * STRAP_W / 2; pos[o + 5] = p.z + side.z * STRAP_W / 2;
      nor[o] = nor[o + 3] = nrm.x; nor[o + 1] = nor[o + 4] = nrm.y; nor[o + 2] = nor[o + 5] = nrm.z;
      uv[r * 4 + 1] = uv[r * 4 + 3] = -len / STRAP_TILE;
      prev.copy(p);
    }
    strapGeo.attributes.position.needsUpdate = true;
    strapGeo.attributes.normal.needsUpdate = true;
    strapGeo.attributes.uv.needsUpdate = true;
  }

  // ── Loop: runs while anything moves ───────────────────────
  let raf = 0, last = 0, acc = 0, still = 0, visible = true;
  function energy() {
    let e = 0;
    for (let i = 3; i < n * 3; i++) { const v = P[i] - Q[i]; e += v * v; }
    return e;
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.1, (now - (last || now)) / 1000);
    last = now;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < MAX_STEPS) { integrate(STEP); constrain(); acc -= STEP; steps++; }
    if (steps === MAX_STEPS) acc = 0;   // after a stall, drop the backlog
    poseCard(); poseStrap();
    renderer.render(scene, camera);
    still = !grab && energy() < 2e-9 ? still + 1 : 0;
    if (visible && still < 30) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function wake() { still = 0; if (!raf && visible) raf = requestAnimationFrame(frame); }

  // Page scroll: the card turns on its strap, in place (it never drops onto
  // the words below it)
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const dy = Math.max(-60, Math.min(60, scrollY - lastY));
    lastY = scrollY;
    if (!visible || !dy || grab) return;
    const k = dy * .0009;
    for (const [id, sgn] of [[TL, 1], [BL, 1], [TR, -1], [BR, -1]]) P[id * 3 + 2] += k * sgn;
    wake();
  }, { passive: true });

  addEventListener('resize', () => { renderer.setPixelRatio(Math.min(devicePixelRatio, mobile() ? 1.75 : 2)); layout(); wake(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { last = 0; acc = 0; if (!document.hidden) wake(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(canvas);

  // ── Input: only a touch that lands on the card is taken from the page ──
  let pointer = null;
  area.addEventListener('touchstart', e => {
    const tch = e.touches[0];
    if (e.touches.length === 1 && pick(tch.clientX, tch.clientY)) e.preventDefault();   // the page doesn't scroll
  }, { passive: false });
  area.addEventListener('pointerdown', e => {
    if (e.button > 0 || pointer !== null) return;
    if (!start(e.clientX, e.clientY)) return;
    pointer = e.pointerId;
    area.setPointerCapture?.(e.pointerId);
    area.classList.add('is-grabbing');
    e.preventDefault();
  });
  area.addEventListener('pointermove', e => {
    if (e.pointerId === pointer) { move(e.clientX, e.clientY); return; }
    if (e.pointerType === 'mouse' && pointer === null) area.classList.toggle('is-over-badge', !!pick(e.clientX, e.clientY));
  });
  const release = e => {
    if (e.pointerId !== pointer) return;
    pointer = null; end();
    area.classList.remove('is-grabbing');
  };
  area.addEventListener('pointerup', release);
  area.addEventListener('pointercancel', release);
  area.addEventListener('lostpointercapture', release);

  layout();
  poseCard(); poseStrap();
  await renderer.compileAsync?.(scene, camera);
  onReady?.();
  return { start: wake };
}
