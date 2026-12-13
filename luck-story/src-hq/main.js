import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
await Promise.all(['900 64px Mont','800 28px Mont','700 54px Mont','500 46px Mont'].map(f=>document.fonts.load(f)));

// ───────────────────────── timeline (from the generated voiceover: start, duration per line) ─────────────────────────
const LINES = [
  [0.000, 5.146, 'Everyone here is born with a luck level: lucky, normal, or unlucky.'],
  [5.146, 4.754, 'You can see it glowing above their heads. Mine was grey. Unlucky.'],
  [9.900, 5.721, "Only Mia ever stood next to me. Every morning at the gate, she'd high-five me and say, good luck!"],
  [15.621, 6.844, 'Then one Monday, our high-five lasted a little too long, and I aced a test I never studied for.'],
  [22.465, 3.553, 'I figured it out. Her luck was rubbing off on me.'],
  [26.018, 7.628, 'So I held on longer. Every day. I won raffles. I found money. And Mia started tripping.'],
  [33.646, 5.407, 'Her umbrella snapped. Her lunch hit the floor. Her glow turned grey.'],
  [39.053, 7.079, 'Then came the Golden Draw, the prize that picks your whole future. I held her hand. My number came up.'],
  [46.132, 3.709, 'Mia looked at me. You knew, she whispered.'],
  [49.842, 4.833, 'I walked up, tore my ticket in half, and held her hand until her glow came back.'],
  [54.674, 4.206, "She smiled. I didn't say good luck. She didn't need it anymore."],
];
const DUR = 59.6;

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const seg = (t, a, b) => clamp((t - a) / (b - a));
const sm = (t, a, b) => ease(seg(t, a, b));
const kf = (t, p) => { if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t <= p[i][0]) return lerp(p[i - 1][1], p[i][1], ease((t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]))); return p[p.length - 1][1]; };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PI = Math.PI;

// luck of the two leads over time (0 unlucky … 1 lucky)
const LUCK_N = [[0, .08], [17.0, .08], [19.2, .55], [22.4, .6], [25.6, .8], [29.6, .85], [31.6, .98], [49.8, .98], [53.6, .08], [59.6, .08]];
const LUCK_M = [[0, .97], [17.0, .97], [19.2, .8], [22.4, .76], [25.6, .6], [29.6, .55], [31.6, .35], [36.5, .12], [51.2, .1], [53.6, .97], [59.6, .97]];
const WINDOWS = [[17.2, 19.6, 'M', 'N'], [22.6, 25.6, 'M', 'N'], [29.9, 31.6, 'M', 'N'], [51.4, 53.6, 'N', 'M']];

// ───────────────────────── renderer / scene ─────────────────────────
const W = 1080, H = 1920;
const renderer = new T.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false); renderer.setPixelRatio(1);
renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
{ const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.22; }
const camera = new T.PerspectiveCamera(50, W / H, 0.1, 400);
const hemi = new T.HemisphereLight(0xffffff, 0x778899, 1.25); scene.add(hemi);
const sun = new T.DirectionalLight(0xfff2d6, 2.2); sun.position.set(-8, 14, 10); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 }); scene.add(sun); scene.add(sun.target);
const MAT = {}; const mat = (c, o = {}) => { const k = c + JSON.stringify(o); return MAT[k] || (MAT[k] = new T.MeshStandardMaterial({ color: c, roughness: .6, metalness: 0, ...o })); };
const GEO = {}; const rgeo = (w, h, d) => { const k = [w, h, d].join(','); return GEO[k] || (GEO[k] = new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.2)); };
const box = (w, h, d, c, o) => { const m = new T.Mesh(rgeo(w, h, d), mat(c, { roughness: .42, ...(o || {}) })); m.castShadow = m.receiveShadow = true; return m; };
const addTo = (g, m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); g.add(m); return m; };

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// ───────────────────────── characters (blocky "R6" rigs) ─────────────────────────
const FACES = {};
function faceTex(kind, skin) {
  const k = kind + skin; if (FACES[k]) return FACES[k];
  return FACES[k] = canvasTex(256, 256, (c) => {
    c.fillStyle = '#' + skin.toString(16).padStart(6, '0'); c.fillRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(240,110,110,.28)'; c.beginPath(); c.ellipse(52, 160, 22, 13, 0, 0, 7); c.ellipse(204, 160, 22, 13, 0, 0, 7); c.fill();
    c.fillStyle = '#1a1a1f'; c.strokeStyle = '#1a1a1f'; c.lineWidth = 10; c.lineCap = 'round';
    const eye = (x, y, w, h) => { c.beginPath(); c.ellipse(x, y, w, h, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + w * .32, y - h * .38, Math.max(3, w * .3), 0, 7); c.fill(); c.fillStyle = '#1a1a1f'; };
    if (kind === 'sad' || kind === 'worry') { eye(84, 112, 14, 22); eye(172, 112, 14, 22); c.beginPath(); c.arc(128, 206, 34, PI * 1.15, PI * 1.85); c.stroke(); c.beginPath(); c.moveTo(60, 76); c.lineTo(100, 90); c.moveTo(196, 76); c.lineTo(156, 90); c.stroke(); }
    else if (kind === 'grin') { eye(84, 104, 15, 24); eye(172, 104, 15, 24); c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 150, 62, 0, PI); c.closePath(); c.fill(); c.stroke(); }
    else if (kind === 'smile') { eye(84, 108, 14, 22); eye(172, 108, 14, 22); c.beginPath(); c.arc(128, 150, 50, 0.15 * PI, 0.85 * PI); c.stroke(); }
    else if (kind === 'shock') { eye(84, 104, 20, 28); eye(172, 104, 20, 28); c.fillStyle = '#3a1418'; c.beginPath(); c.ellipse(128, 194, 26, 34, 0, 0, 7); c.fill(); }
    else if (kind === 'angry') { eye(84, 120, 13, 18); eye(172, 120, 13, 18); c.beginPath(); c.moveTo(54, 82); c.lineTo(108, 106); c.moveTo(202, 82); c.lineTo(148, 106); c.stroke(); c.beginPath(); c.moveTo(94, 204); c.lineTo(162, 204); c.stroke(); }
    else if (kind === 'smug') { eye(84, 112, 14, 18); eye(172, 112, 14, 18); c.beginPath(); c.moveTo(90, 176); c.quadraticCurveTo(140, 214, 190, 160); c.stroke(); c.beginPath(); c.moveTo(60, 92); c.lineTo(104, 98); c.stroke(); }
    else { eye(84, 112, 14, 22); eye(172, 112, 14, 22); c.beginPath(); c.moveTo(98, 196); c.lineTo(158, 196); c.stroke(); }
  });
}

function makeChar(o) {
  const root = new T.Group(); const body = new T.Group(); root.add(body);
  const skin = o.skin || 0xf2c9a0;
  const torso = addTo(body, box(1.05, 1.15, .55, o.shirt), 0, 1.1 + .575);
  addTo(body, box(1.07, .3, .57, o.shirt2 || o.shirt), 0, 1.1 + .15 + 0.0).scale.set(1, .6, 1);
  const hd = new T.Group(); hd.position.set(0, 2.25 + .05, 0); body.add(hd);
  const sideM = mat(skin);
  const head = new T.Mesh(new RoundedBoxGeometry(.95, .95, .95, 4, .17), [sideM, sideM, sideM, sideM, null, sideM]); head.position.y = .475; head.castShadow = true; hd.add(head);
  const faceMat = new T.MeshStandardMaterial({ map: faceTex('smile', skin), roughness: .5 }); head.material[4] = faceMat;
  if (o.hair === 'long') { addTo(hd, box(1.04, .32, 1.04, o.hairC), 0, .95 - .1); addTo(hd, box(1.04, 1.0, .3, o.hairC), 0, .42, -.4); addTo(hd, box(.3, .85, .3, o.hairC), -.55, .5, -.05); addTo(hd, box(.3, .85, .3, o.hairC), .55, .5, -.05); addTo(hd, box(.3, 1.0, .3, o.hairC), .0, -.1, -.62).rotation.x = .2; }
  else if (o.hair === 'spiky') { addTo(hd, box(1.0, .3, 1.0, o.hairC), 0, .98); for (let i = 0; i < 4; i++) addTo(hd, box(.22, .32, .22, o.hairC), -.36 + i * .24, 1.2, (i % 2) * .15); addTo(hd, box(1.0, .5, .25, o.hairC), 0, .72, -.4); }
  else { addTo(hd, box(1.02, .3, 1.02, o.hairC || 0x553322), 0, .98); addTo(hd, box(1.02, .5, .3, o.hairC || 0x553322), 0, .7, -.36); }
  if (o.glasses) { const g = box(.8, .16, .05, 0x222222); addTo(hd, g, 0, .55, .49); }
  const mkArm = (sx) => { const p = new T.Group(); p.position.set(sx * .76, 2.25 - .08, 0); body.add(p); addTo(p, box(.46, .5, .48, o.shirt), 0, -.25); addTo(p, box(.44, .65, .46, skin), 0, -.82); return p; };
  const aL = mkArm(-1), aR = mkArm(1);
  const mkLeg = (sx) => { const p = new T.Group(); p.position.set(sx * .27, 1.1, 0); root.add(p); addTo(p, box(.5, 1.1, .5, o.pants), 0, -.55); addTo(p, box(.52, .22, .54, o.shoe || 0x2a2a32), 0, -1.0); return p; };
  const lL = mkLeg(-1), lR = mkLeg(1);
  // aura: ring + column + sparkles
  const aura = new T.Group(); root.add(aura);
  const ringM = new T.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: .95 });
  const ring = new T.Mesh(new T.TorusGeometry(1.05, .07, 8, 40), ringM); ring.rotation.x = PI / 2; ring.position.y = .06; aura.add(ring);
  const ring2M = ringM.clone(); const ring2 = new T.Mesh(new T.TorusGeometry(1.35, .035, 8, 40), ring2M); ring2.rotation.x = PI / 2; ring2.position.y = .05; aura.add(ring2);
  const colTex = canvasTex(8, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.55, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const colM = new T.MeshBasicMaterial({ map: colTex, color: 0xffc83d, transparent: true, opacity: .2, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
  const col = new T.Mesh(new T.CylinderGeometry(1.0, 1.1, 3.7, 28, 1, true), colM); col.position.y = 1.85; aura.add(col);
  const sparks = []; const spM = new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: .9 });
  for (let i = 0; i < 12; i++) { const s = new T.Mesh(new T.OctahedronGeometry(.07), spM); aura.add(s); sparks.push(s); }
  const blob = new T.Mesh(new T.CircleGeometry(.9, 24), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 })); blob.visible = false; root.add(blob);
  const glowTex = canvasTex(128, 128, (c, w, h) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const gfM = new T.MeshBasicMaterial({ map: glowTex, color: 0xffc83d, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false }); const gf = new T.Mesh(new T.PlaneGeometry(4.2, 4.2), gfM); gf.rotation.x = -PI / 2; gf.position.y = .04; aura.add(gf);
  // pills
  const pills = {};
  const mkPill = (label, col, icon) => {
    const tx = canvasTex(512, 160, (c, w, h) => { rr(c, 8, 8, w - 16, h - 16, 70); c.fillStyle = col; c.fill(); c.lineWidth = 10; c.strokeStyle = '#111'; c.stroke(); c.fillStyle = '#fff'; c.font = '900 64px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 9; c.strokeStyle = 'rgba(0,0,0,.55)'; c.strokeText(icon + ' ' + label, w / 2, h / 2 + 4); c.fillText(icon + ' ' + label, w / 2, h / 2 + 4); });
    const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false, transparent: true })); s.scale.set(2.2, .69, 1); s.position.y = 4.05; s.renderOrder = 10; s.visible = false; root.add(s); return s;
  };
  pills.lucky = mkPill('LUCKY', '#e8a317', '★'); pills.normal = mkPill('NORMAL', '#2f8fd6', '●'); pills.unlucky = mkPill('UNLUCKY', '#6b7078', '▼');
  const c = { gfM, root, body, hd, aL, aR, lL, lR, faceMat, skin, aura, ring, ring2, ringM, ring2M, col, colM, sparks, spM, pills, torso, face: 'smile', cat: null, catT: -9 };
  return c;
}
const setFace = (c, k) => { if (c.face !== k) { c.face = k; c.faceMat.map = faceTex(k, c.skin); c.faceMat.needsUpdate = true; } };
function pose(c, p = {}) {
  const al = p.al || [0, 0], ar = p.ar || [0, 0];
  c.aL.rotation.set(al[0], 0, al[1]); c.aR.rotation.set(ar[0], 0, ar[1]);
  c.lL.rotation.x = p.ll || 0; c.lR.rotation.x = p.lr || 0;
  c.hd.rotation.set(p.hx || 0, p.hy || 0, p.hz || 0);
  c.body.rotation.set(p.lean || 0, 0, p.roll || 0); c.body.position.y = p.y || 0;
  if (p.face) setFace(c, p.face);
}
function place(c, ox, x, z, ry, vis = true) { c.root.visible = vis; c.root.position.set(ox + x, 0, z); c.root.rotation.y = ry; }
const LUCKY_C = new T.Color(0xffc83d), GREY_C = new T.Color(0x7d838d), NORM_C = new T.Color(0x39a0ff);
function setLuck(c, l, t, showPill = true) {
  const col = l > .7 ? LUCKY_C : l > .35 ? NORM_C : GREY_C;
  const mix = new T.Color().copy(GREY_C).lerp(l > .35 ? LUCKY_C : GREY_C, clamp((l - .08) / .9));
  mix.copy(l < .35 ? GREY_C : l < .7 ? NORM_C : LUCKY_C);
  const cc = new T.Color().copy(GREY_C).lerp(LUCKY_C, clamp((l - .1) / .85));
  c.ringM.color.copy(cc).multiplyScalar(1.45); c.ring2M.color.copy(cc).multiplyScalar(1.3); c.colM.color.copy(cc).multiplyScalar(1.15); c.spM.color.copy(cc).lerp(new T.Color(0xffffff), .4).multiplyScalar(1.8); c.gfM.color.copy(cc).multiplyScalar(1.0); c.gfM.opacity = .08 + .4 * l;
  c.colM.opacity = .05 + .22 * l; c.ringM.opacity = .6 + .4 * l; c.ring2M.opacity = .25 + .55 * l;
  const cat = l > .7 ? 'lucky' : l > .35 ? 'normal' : 'unlucky';
  if (cat !== c.cat) { c.cat = cat; c.catT = t; }
  for (const k in c.pills) c.pills[k].visible = showPill && k === cat;
  const age = t - c.catT; const pop = 1 + (age < .5 ? .35 * Math.sin(clamp(age / .5) * PI) * Math.exp(-age * 2) : 0);
  const p = c.pills[cat]; p.scale.set(2.2 * pop, .69 * pop, 1);
  c.sparks.forEach((s, i) => { const k = (t * (.25 + .1 * l) + i / c.sparks.length) % 1; const a = i * 2.4 + t * 1.2; const r = .95 + .25 * Math.sin(i * 3.1 + t * 2); s.position.set(Math.cos(a) * r, k * 3.6, Math.sin(a) * r); s.scale.setScalar((0.5 + l * 1.5) * Math.sin(k * PI) + .01); s.visible = l > .12; });
}

// ───────────────────────── sets ─────────────────────────
const SETS = { street: 0, class: 60, stage: 120 };
const grid = (c1, c2, n) => { const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = c1; c.fillRect(0, 0, w, h); c.fillStyle = c2; c.fillRect(0, 0, w, 6); c.fillRect(0, 0, 6, h); const g = c.createRadialGradient(128, 128, 10, 128, 128, 140); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(n, n); return t; };
function tree(g, x, z, s = 1) { addTo(g, box(.5 * s, 2 * s, .5 * s, 0x7a4b2a), x, s); const cn = addTo(g, new T.Mesh(new T.ConeGeometry(1.6 * s, 3.2 * s, 8), mat(0x2f9e4f)), x, 3.3 * s, z); cn.position.z = z; g.children[g.children.length - 2].position.z = z; }
function house(g, x, z, w, h, d, c, roof) { addTo(g, box(w, h, d, c), x, h / 2, z); addTo(g, box(w + .4, .5, d + .4, roof), x, h + .25, z); for (let i = 0; i < Math.floor(w / 2.4); i++) addTo(g, box(1, 1.1, .1, 0xcfeaff, { emissive: 0x335566 }), x - w / 2 + 1.4 + i * 2.4, h * .6, z + d / 2 + .05); }
const street = new T.Group(); scene.add(street);
{
  const g = street; const gt = grid('#6fbf5a', '#63b04f', 60); addTo(g, new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ map: gt, roughness: .95 })), 0, 0, 0).rotation.x = -PI / 2; g.children[g.children.length - 1].receiveShadow = true;
  addTo(g, new T.Mesh(new T.PlaneGeometry(60, 7), mat(0xd9cfb4)), 0, .01, 1).rotation.x = -PI / 2; g.children[g.children.length - 1].receiveShadow = true;
  // school gate
  addTo(g, box(1.2, 6, 1.2, 0xf2a6c4), -5, 3, -3); addTo(g, box(1.2, 6, 1.2, 0xf2a6c4), 5, 3, -3); addTo(g, box(12, 1.3, 1.3, 0xe58bb0), 0, 6.4, -3);
  for (let i = -4; i <= 4; i++) if (Math.abs(i) > 0) addTo(g, box(.18, 3.4, .18, 0x555a66), i * 1.1, 1.7, -3);
  house(g, 0, -14, 26, 9, 8, 0xffd7e6, 0xe86f9d); house(g, -24, -10, 12, 6, 7, 0xffe4a8, 0xd9822b); house(g, 24, -12, 14, 7.5, 8, 0xb8e0ff, 0x3a82c4);
  house(g, -36, -4, 9, 5, 7, 0xc9f0c3, 0x4aa05a);
  [-18, -12, 14, 20, 32, -30].forEach((x, i) => tree(g, x, -4 - (i % 3) * 2, .9 + (i % 2) * .3));
  [-9, 12, 24].forEach(x => { addTo(g, box(.25, 4, .25, 0x444955), x, 2, -1.5); addTo(g, new T.Mesh(new T.SphereGeometry(.45, 12, 12), mat(0xfff2b0, { emissive: 0xffe28a, emissiveIntensity: .6 })), x, 4.2, -1.5); });
  // raffle table
  addTo(g, box(4.4, 1.4, 1.8, 0x7b4a8e), 9, .7, 1.5); addTo(g, box(5, .15, 2.3, 0xffd34d), 9, 1.45, 1.5);
  const bn = canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#ffd34d'; c.fillRect(0, 0, w, h); c.fillStyle = '#7b2d8e'; c.font = '900 84px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('RAFFLE', w / 2, h / 2 + 4); });
  addTo(g, new T.Mesh(new T.PlaneGeometry(5, 1.5), new T.MeshStandardMaterial({ map: bn })), 9, 4.4, .6); addTo(g, box(.2, 3, .2, 0x444), 6.6, 2.4, .6); addTo(g, box(.2, 3, .2, 0x444), 11.4, 2.4, .6);
  var rock = addTo(g, new T.Mesh(new T.DodecahedronGeometry(.55), mat(0x8a8f99)), -4.4, .3, 2.2); rock.scale.set(1, .8, 1);
  var coin = addTo(g, new T.Mesh(new T.CylinderGeometry(.42, .42, .1, 24), mat(0xffcf3a, { metalness: .6, roughness: .3, emissive: 0x6a4a00 })), -8.2, .5, 3);
  var coinGlow = addTo(g, new T.Mesh(new T.TorusGeometry(.7, .04, 8, 30), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: .8 })), -8.2, .08, 3); coinGlow.rotation.x = PI / 2;
  var ticketR = addTo(g, box(1.1, .6, .06, 0xff5a7a), 0, 0, 0); ticketR.visible = false;
}
const clsr = new T.Group(); scene.add(clsr);
{
  const g = clsr, ox = SETS.class; g.position.x = ox;
  addTo(g, new T.Mesh(new T.PlaneGeometry(40, 30), new T.MeshStandardMaterial({ map: grid('#d9a46a', '#c08a52', 12), roughness: .55 })), 0, 0, -2).rotation.x = -PI / 2; g.children[g.children.length - 1].receiveShadow = true;
  addTo(g, box(40, 12, .4, 0xffe9b3), 0, 6, -7); addTo(g, box(.4, 12, 18, 0xffe0a0), -12, 6, 2); addTo(g, box(.4, 12, 18, 0xffe0a0), 12, 6, 2);
  const bd = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#1f4d3a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a86a'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14); c.fillStyle = '#e8f6ea'; c.font = '700 54px Mont'; c.textAlign = 'center'; c.fillText('MATH TEST', w / 2, 96); c.font = '500 46px Mont'; c.fillText('12 + 8 = ?', w / 2, 170); });
  addTo(g, new T.Mesh(new T.PlaneGeometry(9, 4.5), new T.MeshStandardMaterial({ map: bd })), 0, 6, -6.75);
  addTo(g, box(5, 3.4, .1, 0xcfeaff, { emissive: 0x4a6f88 }), -8, 6.5, -6.75);
  [[-6, -3], [6, -3], [-6, 3], [6, 3], [-9, 0], [9, 0]].forEach(([x, z]) => { addTo(g, box(2.4, .2, 1.6, 0xb4753a), x, 1.5, z); addTo(g, box(.2, 1.5, .2, 0x666), x - 1, .75, z); addTo(g, box(.2, 1.5, .2, 0x666), x + 1, .75, z); });
  addTo(g, box(3, .2, 1.7, 0xb4753a), 0, 1.5, 0.9);
  var paper = addTo(g, new T.Mesh(new T.PlaneGeometry(1.7, 2.2), new T.MeshStandardMaterial({ map: canvasTex(256, 330, (c, w, h) => { c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, h); c.fillStyle = '#9aa'; for (let i = 0; i < 7; i++) c.fillRect(24, 40 + i * 20, w - 48, 6); c.fillStyle = '#e02a2a'; c.font = '900 120px Mont'; c.textAlign = 'center'; c.fillText('A+', w / 2, 270); }), side: T.DoubleSide })), 0, 3, 0);
}
const stg = new T.Group(); scene.add(stg);
{
  const g = stg, ox = SETS.stage; g.position.x = ox;
  addTo(g, new T.Mesh(new T.PlaneGeometry(80, 60), mat(0x1a1c3a, { roughness: .25, metalness: .25 })), 0, 0, 0).rotation.x = -PI / 2; g.children[g.children.length - 1].receiveShadow = true;
  addTo(g, box(30, 1.0, 10, 0x2a2e63), 0, .5, -4); addTo(g, box(34, 16, .4, 0x7a1630), 0, 8, -12);
  for (let i = -6; i <= 6; i++) addTo(g, box(.5, 16, .6, 0x95203d), i * 2.6, 8, -11.7);
  const sg = canvasTex(1024, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffe27a'); gr.addColorStop(1, '#e89a14'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = '#6b3d00'; c.lineWidth = 18; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = '#5c2a00'; c.font = '900 120px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GOLDEN DRAW', w / 2, h / 2 + 6); });
  addTo(g, new T.Mesh(new T.PlaneGeometry(16, 4), new T.MeshStandardMaterial({ map: sg, emissive: 0x553300, emissiveMap: sg, emissiveIntensity: .5 })), 0, 12.5, -11.4);
  // drum
  var drum = new T.Group(); drum.position.set(0, 3.9, -3); g.add(drum);
  addTo(drum, new T.Mesh(new T.CylinderGeometry(1.2, 1.5, 1.8, 20), mat(0xc2860b, { metalness: .5, roughness: .4 })), 0, -2.2 + 0.4, 0);
  var cage = addTo(drum, new T.Mesh(new T.SphereGeometry(1.9, 24, 18), new T.MeshPhysicalMaterial({ color: 0xcfe8ff, transparent: true, opacity: .22, roughness: .1, side: T.DoubleSide })), 0, 0, 0);
  var balls = []; for (let i = 0; i < 14; i++) { const b = new T.Mesh(new T.SphereGeometry(.38, 14, 12), mat([0xff5a7a, 0x3a9bff, 0xffd34d, 0x5ee08a][i % 4])); cage.add(b); balls.push(b); }
  addTo(drum, box(.3, 3.4, .3, 0x666), -2.3, 0, 0); addTo(drum, box(.3, 3.4, .3, 0x666), 2.3, 0, 0);
  var winBall = new T.Mesh(new T.SphereGeometry(.7, 20, 16), new T.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffd34d'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a2d00'; c.font = '900 120px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('07', w / 2, h / 2 + 8); }), emissive: 0x805000, emissiveIntensity: .5, roughness: .3 })); winBall.visible = false; g.add(winBall);
  for (let i = -3; i <= 3; i++) { const m = new T.Mesh(new T.ConeGeometry(2.6, 14, 16, 1, true), new T.MeshBasicMaterial({ color: [0xffe9a8, 0xa8d8ff, 0xffa8d0][(i + 3) % 3], transparent: true, opacity: .1, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); m.position.set(i * 5, 9, -1); m.rotation.z = i * .04; g.add(m); }
}
// sky dome + clouds (HQ)
const skyU = { top: { value: new T.Color(0x5aa8ff) }, bot: { value: new T.Color(0xcfeaff) } };
const skyDome = new T.Mesh(new T.SphereGeometry(300, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: ['uniform vec3 top;', 'uniform vec3 bot;', 'varying vec3 vP;', 'void main(){', ' float h = clamp(normalize(vP).y*1.6, 0., 1.);', ' gl_FragColor = vec4(mix(bot, top, pow(h,.7)), 1.);', ' #include <colorspace_fragment>', '}'].join('\n') }));
skyDome.renderOrder = -10; scene.add(skyDome);
const clouds = new T.Group(); scene.add(clouds);
for (let i = 0; i < 14; i++) { const cl = new T.Group(); const n = 3 + (i % 3); for (let k = 0; k < n; k++) { const b = new T.Mesh(new T.SphereGeometry(2 + hash(i * 7 + k) * 2.2, 14, 10), new T.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: .92 })); b.position.set(k * 3.2 - n * 1.6, hash(i + k) * .8, hash(k + i * 3) * 1.4); b.scale.y = .62; cl.add(b); }
  cl.position.set((hash(i) - .5) * 260 + (i % 2 ? 60 : -60), 34 + hash(i + 5) * 22, -90 - hash(i + 9) * 80); clouds.add(cl); }
// shared props (world space)
const ticket = new T.Group(); scene.add(ticket);
const tkTex = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#ffd34d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a05a00'; c.lineWidth = 12; c.setLineDash([22, 14]); c.strokeRect(14, 14, w - 28, h - 28); c.setLineDash([]); c.fillStyle = '#5c2a00'; c.font = '900 64px Mont'; c.textAlign = 'center'; c.fillText('GOLDEN', w / 2, 100); c.fillText('TICKET 07', w / 2, 180); });
const tkA = new T.Mesh(new T.PlaneGeometry(1.4, .7), new T.MeshStandardMaterial({ map: tkTex, side: T.DoubleSide })); tkA.geometry.translate(0, 0, 0);
const tkB = new T.Mesh(new T.PlaneGeometry(1.4, .7), new T.MeshStandardMaterial({ map: tkTex, side: T.DoubleSide }));
{ // left half / right half via uv trick
  const ga = new T.PlaneGeometry(.7, .7), gb = new T.PlaneGeometry(.7, .7);
  const ua = ga.attributes.uv, ub = gb.attributes.uv; for (let i = 0; i < ua.count; i++) { ua.setX(i, ua.getX(i) * .5); ub.setX(i, ub.getX(i) * .5 + .5); }
  tkA.geometry = ga; tkB.geometry = gb; tkA.position.x = -.35; tkB.position.x = .35; ticket.add(tkA, tkB);
}
const umb = new T.Group(); scene.add(umb);
const canopy = new T.Mesh(new T.ConeGeometry(1.7, .9, 14), mat(0xff4f6d, { side: T.DoubleSide })); canopy.position.y = 1.1; umb.add(canopy); const handle = addTo(umb, box(.07, 2.2, .07, 0x333), 0, 0); const sparkBall = 0;
const tray = new T.Group(); scene.add(tray); addTo(tray, box(1.9, .12, 1.2, 0xc9ccd4)); const food = [0xff6a3d, 0xffd34d, 0x6fcf5a, 0xff5a7a, 0x8a5a3a].map((c, i) => { const f = box(.35, .3, .35, c); f.position.set(-.6 + i * .3, .24, (i % 2) * .2 - .1); tray.add(f); return f; });
const rain = []; { const rm = new T.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: .55 }); for (let i = 0; i < 160; i++) { const r = new T.Mesh(new T.BoxGeometry(.04, .7, .04), rm); scene.add(r); rain.push(r); } }
const conf = []; { for (let i = 0; i < 90; i++) { const m = new T.Mesh(new T.BoxGeometry(.18, .02, .12), new T.MeshBasicMaterial({ color: [0xff5a7a, 0xffd34d, 0x3a9bff, 0x5ee08a, 0xffffff][i % 5] })); scene.add(m); conf.push(m); } }
const flows = []; { const fm = new T.MeshBasicMaterial({ color: new T.Color(0xffb800).multiplyScalar(2.0), fog: false }); for (let i = 0; i < 26; i++) { const m = new T.Mesh(new T.OctahedronGeometry(.07), fm); scene.add(m); flows.push(m); } }
const bubble = (txt, col = '#fff') => { const tx = canvasTex(512, 220, (c, w, h) => { rr(c, 10, 10, w - 20, h - 50, 40); c.fillStyle = col; c.fill(); c.lineWidth = 10; c.strokeStyle = '#111'; c.stroke(); c.beginPath(); c.moveTo(210, h - 42); c.lineTo(250, h - 8); c.lineTo(280, h - 42); c.closePath(); c.fillStyle = col; c.fill(); c.stroke(); c.fillStyle = '#111'; c.font = '900 70px Mont'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, h / 2 - 22); }); const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false, transparent: true })); s.scale.set(3.3, 1.42, 1); s.renderOrder = 11; s.visible = false; scene.add(s); return s; };
const bGood = bubble('GOOD LUCK!', '#fff7d0'), bKnew = bubble('YOU KNEW.', '#ffd6d6');
const flash = new T.Mesh(new T.RingGeometry(.2, .5, 32), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, side: T.DoubleSide, depthTest: false })); flash.renderOrder = 9; scene.add(flash);

// cast
const N = makeChar({ shirt: 0x3a6bd8, pants: 0x2b2f45, hair: 'spiky', hairC: 0x5a3a22, glasses: false });
const M = makeChar({ shirt: 0xf27ba8, shirt2: 0xf27ba8, pants: 0xffffff, hair: 'long', hairC: 0xffa0c8, skin: 0xf6d3b0, shoe: 0xffffff });
const E = [
  makeChar({ shirt: 0xf2c230, pants: 0x3b3b50, hair: 'short', hairC: 0x222222, skin: 0xd9a77a }),
  makeChar({ shirt: 0x38b36a, pants: 0x2a4a3a, hair: 'spiky', hairC: 0xb0602a, skin: 0xf2c9a0 }),
  makeChar({ shirt: 0x9a5bd8, pants: 0x30305a, hair: 'long', hairC: 0x2b1a12, skin: 0x8d5a3a }),
  makeChar({ shirt: 0xe8554a, pants: 0x2a2a2a, hair: 'short', hairC: 0xe0b050, skin: 0xf2c9a0 }),
  makeChar({ shirt: 0x39a0d6, pants: 0x444455, hair: 'short', hairC: 0x333333, skin: 0xf0c090 }),
  makeChar({ shirt: 0xd86fb0, pants: 0x303040, hair: 'long', hairC: 0x6a3a22, skin: 0xe0b088 }),
];
const CAST = [N, M, ...E]; CAST.forEach(c => scene.add(c.root));

// ───────────────────────── camera shots ─────────────────────────
// [t0, t1, set, pos0, pos1, look0, look1, fov]
const SH = [
  [0, 2.0, 0, [-2, 2.8, 13], [-2, 2.5, 10], [-1.8, 2.6, 0], [-1.8, 2.6, 0], 50],
  [2.0, 3.6, 0, [-6, 2.6, 7], [0, 2.4, 7], [-6, 2.8, 0], [0.5, 2.8, 0], 46],
  [3.6, 5.146, 0, [-0.5, 2.3, 8], [2.6, 2.4, 5.6], [0.8, 2.6, 0], [3.0, 2.7, 0], 42],
  [5.146, 7.4, 0, [3.6, 2.6, 5.2], [1.6, 2.8, 4.4], [1.9, 2.8, 0], [1.9, 2.9, 0], 40],
  [7.4, 9.9, 0, [5.5, 2.2, 6.5], [4.4, 2.5, 7.5], [-1, 2.6, 0], [-2.5, 2.6, 0], 52],
  [9.9, 11.6, 0, [-2, 2.8, 12], [1, 2.8, 10], [1.5, 2.6, 0], [1.2, 2.6, 0], 50],
  [11.6, 13.4, 0, [-3.5, 2.6, 7.5], [0.6, 2.5, 6.2], [-1, 2.7, 0], [1.2, 2.9, 0], 45],
  [13.4, 15.0, 0, [1.2, 3.1, 5.2], [1.2, 3.2, 4.4], [1.2, 3.0, 0], [1.2, 3.1, 0], 38],
  [15.0, 15.621, 0, [3.2, 3.5, 7.5], [2.8, 3.5, 7], [0.8, 3.2, 0], [0.6, 3.2, 0], 40],
  [15.621, 17.2, 1, [0, 4.0, 12], [0, 3.6, 8.5], [0, 3.3, 0], [0, 3.3, 0], 52],
  [17.2, 19.6, 1, [0.2, 3.7, 5.6], [0.0, 3.6, 4.6], [0.1, 3.3, 0], [0.1, 3.4, 0], 42],
  [19.6, 22.465, 1, [-2.8, 3.4, 4.2], [-1.6, 3.5, 3.4], [0.9, 3.5, 0], [1.2, 3.7, 0], 46],
  [22.465, 24.2, 1, [4.2, 3.2, 5.4], [3.0, 3.4, 4.6], [0.1, 3.3, 0], [0.1, 3.4, 0], 44],
  [24.2, 26.018, 1, [-0.5, 4.3, 4.6], [0.1, 4.0, 3.8], [0.9, 3.6, 0], [1.0, 3.6, 0], 44],
  [26.018, 28.0, 0, [4.5, 3.4, 11], [8.0, 3.2, 8.4], [8.0, 3.2, 0], [9.2, 3.2, 0], 48],
  [28.0, 29.7, 0, [-5.5, 2.0, 9.5], [-6.2, 1.8, 8.0], [-6.9, 1.6, 3.4], [-6.9, 1.8, 3.4], 42],
  [29.7, 31.6, 0, [3.5, 3.2, 7.2], [2.4, 3.3, 6.3], [0.4, 3.4, 0], [0.4, 3.4, 0], 42],
  [31.6, 33.646, 0, [-3.5, 1.0, 9.0], [-3.0, 1.2, 7.6], [-4.0, 1.2, 1.5], [-4.0, 1.0, 1.5], 42],
  [33.646, 35.3, 0, [-0.5, 2.4, 9.5], [0.5, 2.8, 7.8], [0, 3.2, 0], [0, 3.2, 0], 46],
  [35.3, 37.2, 0, [3.2, 2.2, 8], [1.8, 2.0, 6.5], [0.2, 1.6, 0], [0.2, 1.4, 0], 44],
  [37.2, 39.053, 0, [0.8, 3.1, 5.0], [0.3, 3.2, 3.8], [0.0, 3.2, 0], [0.0, 3.3, 0], 38],
  [39.053, 40.8, 2, [3, 3.8, 12], [0.5, 3.4, 9.5], [0, 3.4, -1], [0, 3.3, -1], 52],
  [40.8, 42.3, 2, [0.4, 2.8, 6.0], [0.2, 2.8, 5.0], [0, 2.6, 0], [0, 2.6, 0], 38],
  [42.3, 44.2, 2, [-4, 4.6, 4.8], [-1.8, 4.4, 3.2], [0, 3.9, -3], [0, 3.9, -3], 46],
  [44.2, 46.132, 2, [1.6, 3.2, 6.2], [0.6, 3.3, 5.0], [0.9, 3.3, 0], [0.9, 3.4, 0], 40],
  [46.132, 48.0, 2, [-3.4, 3.6, 4.2], [-2.0, 3.6, 3.0], [-1.0, 3.5, 0], [-1.0, 3.5, 0], 38],
  [48.0, 49.842, 2, [3.2, 3.5, 4.2], [2.0, 3.5, 3.0], [1.0, 3.4, 0], [1.0, 3.4, 0], 38],
  [49.842, 51.3, 2, [0.8, 3.4, 4.2], [0.3, 3.3, 3.4], [0.9, 3.0, 0], [0.9, 3.0, 0], 38],
  [51.3, 53.4, 2, [0.5, 3.4, 5.6], [0.0, 3.5, 4.8], [0, 3.3, 0], [0, 3.4, 0], 42],
  [53.4, 54.674, 2, [-1.0, 3.7, 5.8], [-0.6, 3.8, 5.0], [-1.1, 3.6, 0], [-1.0, 3.7, 0], 38],
  [54.674, 56.4, 0, [1.4, 3.5, 5.6], [0.9, 3.5, 4.6], [-0.05, 3.5, 0], [-0.05, 3.6, 0], 38],
  [56.4, 59.6, 0, [0, 3.2, 14], [0, 3.0, 10.5], [1.2, 3.2, 0], [1.2, 3.2, 0], 48],
];
const DSMAP = { 0: 1.5, 2: 1.45, 3.6: 1.6, 11.6: 1.9, 5.146: 2.15, 13.4: 2.35, 15: 1.9, 15.621: 1.35, 17.2: 2.15, 19.6: 1.65, 22.465: 2.05, 24.2: 2.0, 39.053: 1.0, 40.8: 1.6, 46.132: 1.9, 48: 1.9, 56.4: 1.3, 54.674: 1.9, 49.842: 1.8, 51.3: 1.9, 53.4: 1.9 };
function shotAt(t) { for (const s of SH) if (t < s[1]) return s; return SH[SH.length - 1]; }

// ───────────────────────── helpers for scenes ─────────────────────────
function walkPose(ph, amp = .7) { const s = Math.sin(ph); return { ll: s * amp, lr: -s * amp, al: [-s * amp * .7, 0], ar: [s * amp * .7, 0] }; }
function handPos(c, side) { const a = side === 'L' ? c.aL : c.aR; const v = new T.Vector3(0, -1.05, 0); a.localToWorld(v); return v; }
function spawnFlow(t, a, b, t0, t1, bright) {
  flows.forEach((m, i) => { const act = t >= t0 && t <= t1 + .6; m.visible = act; if (!act) return; const k = ((t - t0) * 0.9 + i / flows.length) % 1; const p = new T.Vector3().lerpVectors(a, b, k); p.y += Math.sin(k * PI) * (1.0 + (i % 3) * .35) ; p.x += Math.sin(i * 4.3 + t * 5) * .14; p.z += Math.cos(i * 2.7 + t * 4) * .14; m.position.copy(p); m.scale.setScalar((.6 + .8 * Math.sin(k * PI)) * (bright || 1)); m.rotation.set(t * 4 + i, t * 3, 0); });
}
function confetti(t, t0, pos, n = 90) {
  conf.forEach((m, i) => { const tau = t - t0; if (tau < 0 || tau > 3.2 || i >= n) { m.visible = false; return; } m.visible = true; const a = hash(i) * PI * 2, e = .5 + hash(i + 50) * .9, v = 5 + hash(i + 99) * 7; const vx = Math.cos(a) * v * .55, vz = Math.sin(a) * v * .4, vy = e * v; m.position.set(pos.x + vx * tau, pos.y + vy * tau - 5.5 * tau * tau * (0.5 + hash(i) * .2), pos.z + vz * tau); m.rotation.set(tau * (3 + i % 5), tau * 4, tau * 2); const fl = Math.abs(Math.sin(tau * 9 + i)); m.scale.set(1, 1, .4 + fl); });
}
function clasp(a, b, ox, cx, z, ay, y = 0) { }

// ───────────────────────── the story, as a function of t ─────────────────────────
function world(t) {
  // reset visibility
  [bGood, bKnew, flash, ticket, umb, tray, winBall].forEach(o => o.visible = false); rain.forEach(r => r.visible = false); conf.forEach(c => c.visible = false);
  paper.visible = false; ticketR.visible = false; coin.visible = false; coinGlow.visible = false;
  CAST.forEach(c => c.root.visible = false); N.root.rotation.set(0, 0, 0); M.root.rotation.set(0, 0, 0);
  const lN = kf(t, LUCK_N), lM = kf(t, LUCK_M);
  const sx = SETS.street, cx = SETS.class, gx = SETS.stage;
  let showPN = true, showPM = true; let flowSpec = null;
  const bob = (k = 1) => ({ y: .05 * Math.abs(Math.sin(t * 3 * k)) });
  let sky = 0x9fd8ff, fog = 0xcfeaff, hemiI = 1.25, sunI = 2.2, sunC = 0xfff2d6;

  if (t < 9.9) {
    // lineup of residents, narrator at the end
    const xs = [-6.6, -4.2, -1.8], lk = [.95, .5, .95];
    const away = sm(t, 6.8, 9.3) * 5.5;
    [E[0], E[1], E[2]].forEach((c, i) => { const x = xs[i] - (i === 2 ? away * 1.2 : 0); place(c, sx, x, 0, i === 2 ? lerp(0, PI / 2 * -1, sm(t, 6.8, 7.6)) : 0, true); pose(c, { ...bob(), face: lk[i] > .7 ? 'grin' : 'smile', ...(t > 6.8 && i === 2 ? { ...walkPose(t * 7, .5), y: 0 } : {}) }); setLuck(c, lk[i], t, t < 7.4); });
    // Mia stands next to him and stays when the others step away
    place(M, sx, .6, 0, 0, true); pose(M, { ...bob(.8), face: t < 7.0 ? 'grin' : 'smile' }); setLuck(M, .97, t, true);
    place(N, sx, 3.0, 0, 0, true);
    const shrug = sm(t, 6.3, 6.9) * (1 - sm(t, 8.0, 8.6));
    pose(N, { ...bob(.4), face: t < 6.2 ? 'flat' : 'sad', al: [0, -.9 * shrug], ar: [0, .9 * shrug], hx: .15 + .15 * sm(t, 7.4, 9), y: 0 });
    setLuck(N, .08, t, true);
  } else if (t < 15.621) {
    place(N, sx, 2.4, 0, -PI / 2, true);
    const wk = clamp((t - 10.0) / 3.3);
    const mx = lerp(-13, -0.05, ease(Math.min(1, wk)));
    const walking = t < 13.3;
    place(M, sx, t < 14.9 ? mx : mx - (t - 14.9) * 2.2, 0, t < 14.9 ? PI / 2 : PI / 2 * 1.0 + 0, true);
    const hf = sm(t, 13.25, 13.6) * (1 - sm(t, 14.2, 14.6));
    pose(N, { ...bob(.5), face: t < 13.5 ? 'flat' : 'smile', ar: [-PI / 2 - .9 * hf, 0].map((v, i) => i ? 0 : -1.0 - 1.35 * hf).concat(0).slice(0, 2), hx: 0, y: 0 });
    N.aR.rotation.set(-0.2 - 1.45 * hf, 0, 0);
    if (walking) pose(M, { ...walkPose(t * 8, .6), face: 'grin' });
    else { pose(M, { face: 'grin', y: 0 }); M.aL.rotation.set(-0.2 - 1.45 * hf, 0, 0); }
    if (t >= 14.9) { pose(M, { ...walkPose(t * 8, .6), face: 'grin' }); M.root.rotation.y = PI / 2; M.root.position.x = sx - 0.05 - (t - 14.9) * 2.2; }
    setLuck(N, lN, t); setLuck(M, lM, t);
    // spark at the clap
    const ft = t - 13.65; if (ft > 0 && ft < .45) { flash.visible = true; flash.position.set(sx + 1.2, 3.3, 0.76); flash.scale.setScalar(.6 + ft * 5); flash.material.opacity = 1 - ft / .45; flash.lookAt(camera.position); }
    if (t > 14.9) { bGood.visible = true; bGood.position.set(sx - 0.2 - (t - 14.9) * 2.0, 5.9 + .15 * Math.sin((t - 14.9) * 8), 0); bGood.material.opacity = 1; const k = sm(t, 14.9, 15.1); bGood.scale.set(3.3 * k, 1.42 * k, 1); }
  } else if (t < 26.018) {
    // classroom
    place(N, cx, 1.2, 0, -PI / 2, true); place(M, cx, -1.2, 0, PI / 2, true);
    sky = 0xffe9c9; fog = 0xffe9c9;
    const joined = sm(t, 17.0, 17.4) * (1 - sm(t, 25.6, 26.0)) * (t < 19.6 || t > 22.4 ? 1 : 0);
    const holdA = t >= 17.0 && t < 19.8, holdB = t >= 22.5 && t < 25.7;
    const clasped = holdA || holdB;
    const up = (clasped ? 1 : 0);
    const raise = clasped ? 1 : sm(t, 16.6, 17.0) * (1 - sm(t, 19.7, 20.0)) + sm(t, 22.2, 22.6) * (1 - sm(t, 25.6, 26.0));
    const armA = -0.25 - 1.3 * raise;
    pose(N, { ...bob(.5), face: t < 17.6 ? 'smile' : (t < 22.4 ? 'shock' : 'smug'), hx: 0 }); N.aR.rotation.set(armA, 0, 0);
    pose(M, { ...bob(.5), face: 'smile' }); M.aL.rotation.set(armA, 0, 0);
    if (t >= 19.8 && t < 22.465) {
      // test paper
      pose(N, { y: Math.max(0, .5 * Math.sin(clamp((t - 21.2) / .8) * PI)) * (t > 21.2 ? 1 : 0), face: 'grin', al: [-.3, 0] }); N.aR.rotation.set(-2.9 + .25 * Math.sin(t * 9), 0, 0); N.aL.rotation.set(-2.9, 0, 0);
      paper.visible = true; const hp = handPos(N, 'R'); paper.position.set(hp.x - cx - .1, hp.y + 1.2, hp.z + .2); paper.rotation.set(0, PI / 2 * 0 + .2, 0); paper.scale.setScalar(.95 + .1 * sm(t, 20, 20.6));
      pose(M, { face: 'smile', ar: [-.4, 0], al: [0, 0] }); setFace(M, 'smile');
    }
    if (t >= 20.0 && t < 22.465) paper.parent = clsr; else paper.parent = clsr;
    setLuck(N, lN, t); setLuck(M, lM, t);
    if (holdA) flowSpec = [M, N, 17.2, 19.6]; if (holdB) flowSpec = [M, N, 22.6, 25.6];
    sunC = 0xfff0cf;
  } else if (t < 33.646) {
    sunC = 0xfff2d6;
    if (t < 28.0) { // raffle
      place(N, sx, 8.4, 3.2, 0, true); place(M, sx, 6.6, 3.2, 0, true);
      const win = sm(t, 27.1, 27.4);
      pose(N, { ...bob(), face: win > 0 ? 'grin' : 'smug', ar: [-0.4 - 2.5 * win, 0], al: [-.2, .2] }); pose(M, { ...bob(), face: 'smile' });
      ticketR.visible = true; ticketR.position.set(sx + 8.4 + .6, 4.6 + .2 * Math.sin(t * 3), 3.4); ticketR.rotation.set(0, 0, .1 * Math.sin(t * 4)); ticketR.scale.setScalar(win);
      confetti(t, 27.3, new T.Vector3(sx + 8.4, 3, 3.2), 90);
      setLuck(N, lN, t); setLuck(M, lM, t);
    } else if (t < 29.7) { // coin
      place(N, sx, -5.3, 3.4, -PI / 2 * 1.0, true); place(M, sx, -3.5, 4.2, 0, false);
      const bend = sm(t, 28.7, 29.1) * (1 - sm(t, 29.3, 29.7));
      pose(N, { face: 'grin', lean: .9 * bend, ar: [-0.2 - 1.0 * bend, 0], ll: -.2 * bend });
      coin.visible = true; coinGlow.visible = true; const rise = sm(t, 29.0, 29.6);
      coin.position.set(sx - 8.2 + 2.9 * rise, .5 + 1.4 * Math.sin(rise * PI) + 2.6 * rise, 3 + (3.4 - 3) * rise); coin.rotation.set(t * 4, t * 2, 0);
      coinGlow.position.set(sx - 8.2, .08, 3); coinGlow.scale.setScalar(1 + .3 * Math.sin(t * 6));
      setLuck(N, lN, t); setLuck(M, lM, t, false);
    } else if (t < 31.6) { // N holds on to Mia
      place(N, sx, 2.4, 0, -PI / 2, true); place(M, sx, -.05, 0, PI / 2, true);
      const tug = Math.sin(t * 9) * .12 * sm(t, 30.4, 31.0);
      pose(N, { face: 'smug', hx: 0 }); N.aR.rotation.set(-1.3, 0, 0); pose(M, { face: 'worry', roll: tug, hy: -.15 }); M.aL.rotation.set(-1.3, 0, 0);
      setLuck(N, lN, t); setLuck(M, lM, t); flowSpec = [M, N, 29.9, 31.6];
    } else { // Mia trips
      place(N, sx, 3.5, 3.0, -PI / 2 * 1.0, true); N.root.rotation.y = -PI / 2 - .5;
      const w = t - 31.6; const mx = lerp(-9, -4.0, clamp(w / 1.0)); const fall = sm(t, 32.6, 33.2);
      place(M, sx, mx, 2.2, PI / 2, true);
      pose(M, { ...(fall < .05 ? walkPose(t * 8, .6) : { al: [-2.4 * fall, 0], ar: [-2.4 * fall, 0] }), lean: fall * 1.5, y: -fall * .9, face: fall > .1 ? 'shock' : 'smile' });
      M.root.position.set(sx + mx + fall * 1.2, 0, 2.2);
      pose(N, { face: 'worry', hx: .1 }); setLuck(N, lN, t, false); setLuck(M, lM, t);
    }
  } else if (t < 39.053) {
    // storm
    sky = 0x56607a; fog = 0x56607a; hemiI = .75; sunI = .8; sunC = 0xa8b8e8;
    rain.forEach((r, i) => { r.visible = true; const x = (hash(i) - .5) * 26, z = (hash(i + 9) - .5) * 14 + 1; const y = 14 - ((t * 13 + hash(i + 3) * 14) % 14); r.position.set(sx + x, y, z); r.rotation.z = .12; });
    if (t < 35.3) {
      place(M, sx, 0, 0, 0, true); place(N, sx, 5.5, -2.0, -PI / 2, true);
      pose(M, { face: t > 34.5 ? 'shock' : 'worry', hx: .05, al: [-.3, 0], ar: [-2.6, .15], y: 0 });
      umb.visible = true; const hp = handPos(M, 'R'); const flip = sm(t, 34.2, 34.5), snap = sm(t, 34.8, 35.3);
      umb.position.set(hp.x, hp.y, hp.z); umb.rotation.set(0, 0, -.1 * flip);
      canopy.position.set(0, 1.35 + snap * 3.2, -snap * 5); canopy.scale.set(1, 1 - 2 * flip, 1); canopy.rotation.z = snap * 3;
      setLuck(M, lM, t); setLuck(N, lN, t, false); N.pills.lucky.visible = false;
    } else if (t < 37.2) {
      place(M, sx, 0, 0, 0, true); place(N, sx, 5.0, -2.0, -PI / 2, true);
      const sl = sm(t, 36.2, 36.7); const drop = clamp((t - 36.5) / .9);
      pose(M, { face: 'worry', al: [-1.35, 0], ar: [-1.35, 0], hx: .3, y: 0 });
      tray.visible = true; const hm = new T.Vector3(sx, 2.2, .8);
      tray.position.set(sx, 2.15 - 2.0 * drop * drop, .9 + .4 * drop); tray.rotation.set(-.8 * sl, 0, .3 * sl);
      food.forEach((f, i) => { const tt = Math.max(0, t - 36.45); f.position.set(-.6 + i * .3 + tt * (i - 2) * .7, .24 - 4.6 * tt * tt * 1.0 + tt * 1.2, (i % 2) * .2 - .1 + tt * .9); const ground = -(tray.position.y) + .15; if (f.position.y < ground && tt > 0) f.position.y = ground; });
      setLuck(M, lM, t); setLuck(N, lN, t, false);
    } else {
      place(M, sx, 0, 0, 0, true); place(N, sx, 4.2, -2.4, -PI / 2 * 1.0, true);
      pose(M, { face: 'sad', hx: .35, y: 0, al: [0, .05], ar: [0, -.05] }); pose(N, { face: 'sad', hx: .3 }); setLuck(M, lM, t); setLuck(N, lN, t, false);
    }
  } else if (t < 46.132) {
    sky = 0x1c1d3c; fog = 0x1c1d3c; hemiI = .9; sunI = 1.4; sunC = 0xfff0dd;
    place(M, gx, -.95, 0, 0, true); place(N, gx, .95, 0, 0, true);
    pose(N, { ...bob(.3), face: t < 44.2 ? 'worry' : 'grin', ar: [0, 0], al: [-.1, 0] }); pose(M, { ...bob(.3), face: t < 44.2 ? 'worry' : 'smile' });
    N.aL.rotation.set(-.15, 0, -.12); M.aR.rotation.set(-.15, 0, .12);
    if (t > 44.2) { pose(N, { y: .5 * Math.sin(clamp((t - 44.3) / .6) * PI) , face: 'grin', al: [-.1, 0], ar: [-2.6 * sm(t, 44.3, 44.7), 0] }); }
    [[-9, 5], [-6, 7.5], [6.5, 5.5], [9.5, 7.8], [-11.5, 4], [12, 3.6]].forEach(([x, z], i) => { const c = E[i]; place(c, gx, x, z, x > 0 ? -.35 : .35, true); pose(c, { ...bob(.7 + i * .1), face: 'grin', ar: [-2.7 * sm(t, 44.4, 44.8), 0], al: [-2.7 * sm(t, 44.4, 44.8), 0] }); setLuck(c, .5, t, false); c.aura.visible = false; });
    setLuck(M, lM, t, t > 40.2); setLuck(N, lN, t, t > 40.2);
    // drum
    const spin = sm(t, 41.5, 42.2) * (1 - sm(t, 43.5, 44.0)); cage.rotation.z = t * 4 * spin + 0; balls.forEach((b, i) => { const a = i * 2.4 + t * (2 + spin * 8), r = .9 + .35 * Math.sin(i * 1.7 + t * 3 * spin); b.position.set(Math.cos(a) * r, Math.sin(a * 1.3) * r * .8, Math.sin(a * .7) * r * .7); });
    const wb = sm(t, 43.5, 44.5); winBall.visible = t > 43.4; const wy = lerp(3.9, 2.2, wb) + .3 * Math.sin(wb * PI), wz = lerp(-3, 2.2, wb), wxx = lerp(0, 0.2, wb); winBall.position.set(gx + wxx, wy, wz); winBall.scale.setScalar(.7 + .9 * wb); winBall.rotation.y = t * 3;
    confetti(t, 44.5, new T.Vector3(gx, 3.5, 0.6), 90);
  } else if (t < 49.842) {
    sky = 0x1c1d3c; fog = 0x1c1d3c; hemiI = .9; sunI = 1.4;
    place(M, gx, -1.1, 0, PI / 2 * .55, true); place(N, gx, 1.1, 0, -PI / 2 * .55, true);
    pose(M, { face: t > 46.8 ? 'angry' : 'shock', hx: .1, ar: [-.3, 0] }); pose(N, { face: 'sad', hx: .45, al: [-.2, 0], ar: [-.2, 0] });
    setLuck(M, lM, t, t < 46.9); setLuck(N, lN, t, t < 46.9);
    const k = sm(t, 46.9, 47.2); bKnew.visible = t > 46.9 && t < 49.4; bKnew.position.set(gx - 0.95, 4.3 + .06 * Math.sin(t * 6), 0.3); bKnew.scale.set(2.0 * k, .86 * k, 1);
  } else if (t < 54.674) {
    sky = 0x1c1d3c; fog = 0x1c1d3c; hemiI = .9; sunI = 1.4;
    place(M, gx, -1.2, 0, PI / 2, true); place(N, gx, 1.2, 0, -PI / 2, true);
    const hold = t >= 51.4 && t < 53.7;
    const rip = sm(t, 50.2, 50.6);
    const raiseB = sm(t, 50.9, 51.4) * (1 - sm(t, 53.8, 54.3));
    pose(N, { face: t < 51.4 ? 'sad' : (t < 53.6 ? 'smile' : 'smile'), hx: .15, al: [-1.0, .0] }); N.aR.rotation.set(-0.2 - 1.1 * raiseB, 0, 0);
    pose(M, { face: t < 51.4 ? 'worry' : (t < 53.5 ? 'shock' : 'grin'), hx: 0 }); M.aL.rotation.set(-0.2 - 1.1 * raiseB, 0, 0);
    if (t < 51.3) { N.aL.rotation.set(-1.15, 0, 0); N.aR.rotation.set(-1.25, 0, 0); }
    ticket.visible = t < 52.8;
    const tp = new T.Vector3(gx + 1.2 - .2, 3.3, 0.55 + (t < 50.5 ? .1 : 0)); ticket.position.set(tp.x, lerp(tp.y, 1.0 - 0, clamp((t - 50.6) / .9)) - Math.max(0, (t - 50.6)) * 0, tp.z);
    const ft = Math.max(0, t - 50.5); tkA.position.set(-.35 - rip * .55 * (1 + ft * .4), -ft * ft * 3.2 * .5, 0); tkA.rotation.z = rip * .5 + ft * 1.4; tkB.position.set(.35 + rip * .55 * (1 + ft * .4), -ft * ft * 3.2 * .5, 0); tkB.rotation.z = -rip * .5 - ft * 1.2;
    ticket.position.set(gx + 0.95, 3.5, 0.6);
    setLuck(M, lM, t); setLuck(N, lN, t); if (hold) flowSpec = [N, M, 51.5, 53.6];
    if (t > 53.4 && t < 54.4) { const f = t - 53.4; flash.visible = true; flash.position.set(gx - 1.2, 1.4, 0.2); flash.rotation.x = -PI / 2; flash.scale.setScalar(1 + f * 7); flash.material.opacity = 1 - f / 1.0; }
  } else {
    // sunset ending
    sky = 0xffa86a; fog = 0xffc08a; hemiI = 1.05; sunI = 1.9; sunC = 0xffb070;
    place(N, sx, 2.4, 0, -PI / 2, true); place(M, sx, -.05, 0, PI / 2, true);
    const w = sm(t, 56.4, 57.4); const hesit = sm(t, 57.6, 58.2);
    pose(M, { face: 'grin', ...bob(.4) }); M.aL.rotation.set(-0.2, 0, 0);
    pose(N, { face: t < 57.7 ? 'smile' : 'smile', hx: 0 }); N.aR.rotation.set(-0.2 - .9 * sm(t, 57.0, 57.5) * (1 - hesit), 0, 0);
    setLuck(N, lN, t); setLuck(M, lM, t);
  }
  if (flowSpec) { const [a, b, t0, t1] = flowSpec; const ha = handPos(a, a === N ? 'R' : 'L'), hb = handPos(b, b === N ? 'R' : 'L'); spawnFlow(t, ha, hb, t0, t1, 1); } else flows.forEach(m => m.visible = false);
  scene.background = new T.Color(sky); scene.fog = new T.Fog(fog, 28, 90);
  { const sc = new T.Color(sky); skyU.bot.value.copy(sc).lerp(new T.Color(0xffffff), .35); skyU.top.value.copy(sc).multiplyScalar(.78); clouds.visible = t < 33.6 || t >= 54.6; clouds.children.forEach((c, i) => c.position.x += 0); } hemi.intensity = hemiI; sun.intensity = sunI; sun.color.setHex(sunC);
}
function hidePills() { CAST.forEach(c => { for (const k in c.pills) c.pills[k].visible = false; }); }

// ───────────────────────── captions & HUD ─────────────────────────
const capEl = document.getElementById('cap'), meters = document.getElementById('meters'), bn = document.getElementById('bn'), bm = document.getElementById('bm'), fadeEl = document.getElementById('fade');
const CHUNKS = [];
LINES.forEach(([s, d, txt]) => {
  const words = txt.split(/\s+/); const wts = words.map(w => w.replace(/[^\w']/g, '').length + 1.2 + (/[,.:!?]$/.test(w) ? 1.6 : 0));
  const tot = wts.reduce((a, b) => a + b, 0); let acc = 0; const t0 = s + .04, span = d - .12;
  const times = words.map((w, i) => { const a0 = t0 + span * acc / tot; acc += wts[i]; return a0; });
  let i = 0; while (i < words.length) { let n = 2; if (/[.!?:,]$/.test(words[i]) || words[i].length + (words[i + 1] || '').length > 12) n = 1; if (i + n > words.length) n = 1; const txt2 = words.slice(i, i + n).join(' ').replace(/[,]$/, ''); CHUNKS.push({ s: times[i], e: s + d, txt: txt2 }); i += n; }
  for (let k = CHUNKS.length - 1; k > 0; k--) { }
});
for (let i = 0; i < CHUNKS.length - 1; i++) if (CHUNKS[i + 1].s < CHUNKS[i].e) CHUNKS[i].e = CHUNKS[i + 1].s;
function caption(t) {
  const c = CHUNKS.find(c => t >= c.s && t < c.e);
  if (!c) { capEl.style.opacity = 0; return; }
  const a = t - c.s; const sc = a < .12 ? .78 + .22 * (a / .12) + 0.12 * Math.sin(a / .12 * PI) : 1;
  capEl.textContent = c.txt.replace(/[.!?:]+$/, ''); capEl.style.opacity = 1; capEl.style.transform = `scale(${sc.toFixed(3)})`;
}
function hud(t, lN, lM) {
  const o = sm(t, 22.4, 22.9); meters.style.opacity = o * (t > 59 ? 0 : 1);
  const col = l => { const c = new T.Color().copy(GREY_C).lerp(LUCKY_C, clamp((l - .1) / .85)); return '#' + c.getHexString(); };
  bn.style.width = (lN * 100).toFixed(1) + '%'; bn.style.background = col(lN); bm.style.width = (lM * 100).toFixed(1) + '%'; bm.style.background = col(lM);
}

// ───────────────────────── frame ─────────────────────────
function applyShot(t) {
  const s = shotAt(t); const k = ease((t - s[0]) / (s[1] - s[0])); const ox = [SETS.street, SETS.class, SETS.stage][s[2]];
  const sway = .04;
  const lx = lerp(s[5][0], s[6][0], k), ly = lerp(s[5][1], s[6][1], k), lz = lerp(s[5][2], s[6][2], k);
  const px = lerp(s[3][0], s[4][0], k), py = lerp(s[3][1], s[4][1], k), pz = lerp(s[3][2], s[4][2], k);
  const DS = DSMAP[s[0]] ?? 1.75; // pull back from the look target: shots were composed for landscape, frame is 9:16
  camera.position.set(ox + lx + (px - lx) * DS + sway * Math.sin(t * 1.7), ly + (py - ly) * DS + sway * Math.sin(t * 2.3), lz + (pz - lz) * DS);
  camera.fov = s[7]; camera.updateProjectionMatrix();
  camera.lookAt(ox + lx, ly, lz);
  camera.updateMatrixWorld();
}
// Mia's face is only drawn on the front of her head: turn the head towards the camera (body keeps its pose) so her expression reads in profile shots
function gazeAtCamera(c) {
  if (!c.root.visible) return;
  c.root.updateMatrixWorld(true);
  const wp = new T.Vector3(); c.root.getWorldPosition(wp);
  const target = Math.atan2(camera.position.x - wp.x, camera.position.z - wp.z);      // world yaw that points her face at the lens
  let d = target - c.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
  c.hd.rotation.y = clamp(d * .9, -1.35, 1.35);
}
window.renderFrame = async (t) => {
  t = Math.min(t, DUR - 1e-3);
  applyShot(t); world(t);
  scene.updateMatrixWorld(true);
  // re-evaluate hand-dependent props with fresh matrices
  world(t); gazeAtCamera(M); scene.updateMatrixWorld(true);
  CAST.forEach(c => { const l = c.root.visible; });
  bGood.position.y += 0; flash.lookAt(camera.position);
  hud(t, kf(t, LUCK_N), kf(t, LUCK_M)); caption(t);
  fadeEl.style.opacity = String(Math.max(sm(t, 59.0, 59.55), 1 - sm(t, 0, .01) * 0));
  fadeEl.style.opacity = String(sm(t, 59.0, 59.55));
  const ox = [SETS.street, SETS.class, SETS.stage][shotAt(t)[2]]; const la = new T.Vector3(); camera.getWorldDirection(la); sun.target.position.set(camera.position.x + la.x * 7, 0, camera.position.z + la.z * 7); sun.position.set(sun.target.position.x - 8, 14, sun.target.position.z + 10); sun.target.updateMatrixWorld();
  skyDome.position.copy(camera.position); clouds.children.forEach(c => { c.position.x = c.position.x; });
  composer.render();
};
const composer = new EffectComposer(renderer); composer.setSize(W, H); composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new T.Vector2(W / 2, H / 2), 0.34, 0.5, 1.0); composer.addPass(bloom); composer.addPass(new OutputPass());
await document.fonts.load('900 64px Mont'); await document.fonts.load('800 28px Mont'); await document.fonts.load('700 54px Mont'); await document.fonts.load('500 46px Mont');
const q = new URLSearchParams(location.search); await window.renderFrame(parseFloat(q.get('t') || '0')); window.READY = true;
