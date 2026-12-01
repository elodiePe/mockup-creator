// Mockup Creator — one canvas renderer drives both the live preview and the PNG export,
// so what you see is exactly what you download.

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const EXPORT_SCALE = 2;
const formats = {
  square: { width: 1200, height: 1200, label: '1200 × 1200 px' },
  portrait: { width: 1200, height: 1500, label: '1200 × 1500 px' },
  story: { width: 1080, height: 1920, label: '1080 × 1920 px' },
  landscape: { width: 1600, height: 900, label: '1600 × 900 px' }
};
const DEFAULT_COLOR = '#f2a187';

// Natural (unscaled) device sizes, in layout units.
const PHONE = { w: 272, h: 560, radius: 46 };
const LAPTOP = { w: 1000, h: 561 };
const LAPTOP_LID = { h: 549, radii: [24, 24, 8, 8] };
const MONITOR = { w: 1000, h: 796 };
const NATURAL = { phone: PHONE, desktop: LAPTOP, monitor: MONITOR };
const EDGE = { phone: [74, 77, 83], desktop: [178, 181, 186], monitor: [172, 175, 180] };
const LABELS = { phone: 'Phone', desktop: 'Laptop', monitor: 'Monitor' };
const GRADIENTS = [
  { name: 'Sunset', stops: ['#ffe8dc', '#f49a7b'] },
  { name: 'Aurora', stops: ['#a7ffeb', '#5b8def', '#9b5cff'] },
  { name: 'Cyber', stops: ['#12062b', '#5b1bb5', '#ff3cac'] },
  { name: 'Bubblegum', stops: ['#ffd1f0', '#c3a6ff', '#8fe3ff'] },
  { name: 'Lime fizz', stops: ['#f6ffb0', '#6df0a5', '#0fb5ae'] },
  { name: 'Midnight', stops: ['#0b1020', '#1d2b64', '#3a6ea5'] }
];

const defaultStatus = () => ({ on: true, time: '09:41', battery: 80, notifs: 1, autoBg: true, bg: '#111111' });

const newDevice = (id, type) => ({
  id, type, scale: 100, rotation: type === 'phone' && id === 1 ? -4 : 0, x: 0, y: 0,
  depth: 0, tilt: 0, pitch: 0, persp: 50, landscape: false, barLight: null, barColor: null, image: null, fileName: ''
});

// Natural size of a device in layout units, honouring orientation.
function dimsOf(device) {
  const n = NATURAL[device.type];
  return device.landscape && device.type === 'phone' ? { w: n.h, h: n.w } : { w: n.w, h: n.h };
}

const state = {
  background: 'gradient',
  gradient: 0,
  status: defaultStatus(),
  color: DEFAULT_COLOR,
  format: 'portrait',
  exportType: 'png',
  backgroundImage: null,
  selectedId: 1,
  nextId: 2,
  devices: [newDevice(1, 'phone')]
};

const $ = (selector) => document.querySelector(selector);
const canvas = $('#previewCanvas');
const canvasWrap = $('#canvasWrap');
const ctx = canvas.getContext('2d');
const fileInput = $('#fileInput');
const backgroundInput = $('#backgroundInput');
const dropzone = $('#dropzone');
const toast = $('#toast');

let placements = []; // last computed layout, used for hit-testing
let iconsReady = false; // Material Symbols font loaded, so canvas icons can use it
const ICON_FONT = "'Material Symbols Rounded'";

// Draws a Google Material Symbol centred on (x, y) with the current fillStyle.
function drawSymbol(c, name, x, y, size) {
  c.save();
  c.font = `${size}px ${ICON_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(name, x, y);
  c.restore();
}

function selectedDevice() {
  return state.devices.find((device) => device.id === state.selectedId) || state.devices[0];
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('show'), 2600);
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
    image.src = url;
  });
}

/* ---------- Drawing primitives ---------- */

function pathRoundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

// Fills the box with the image. `alignTop` keeps the top of a screen design and crops only the bottom.
function drawCover(c, image, x, y, w, h, alignTop = false) {
  const ratio = image.naturalWidth / image.naturalHeight;
  const target = w / h;
  let sw = image.naturalWidth;
  let sh = image.naturalHeight;
  let sx = 0;
  let sy = 0;
  if (ratio > target) { sw = sh * target; sx = (image.naturalWidth - sw) / 2; }
  else { sh = sw / target; sy = alignTop ? 0 : (image.naturalHeight - sh) / 2; }
  c.drawImage(image, sx, sy, sw, sh, x, y, w, h);
}

function drawPlaceholder(c, x, y, w, h, dark, label) {
  const gradient = c.createLinearGradient(x, y, x + w, y + h);
  gradient.addColorStop(0, dark ? '#2b3447' : '#eef1f5');
  gradient.addColorStop(1, dark ? '#10131b' : '#c9d2de');
  c.fillStyle = gradient;
  c.fillRect(x, y, w, h);
  if (!label) return;
  c.fillStyle = dark ? 'rgba(255,255,255,.7)' : 'rgba(23,33,43,.55)';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `500 ${Math.round(Math.min(w, h) * .075)}px 'Inter', sans-serif`;
  if (iconsReady) drawSymbol(c, 'add_photo_alternate', x + w / 2, y + h / 2 - h * .04, Math.min(w, h) * .14);
  else c.fillText('+', x + w / 2, y + h / 2 - h * .04);
  c.font = `500 ${Math.round(Math.min(w, h) * .05)}px 'Inter', sans-serif`;
  c.fillText('Upload a screenshot', x + w / 2, y + h / 2 + h * .05);
}

function drawGlare(c, x, y, w, h) {
  const glare = c.createLinearGradient(x, y, x + w * .9, y + h * .75);
  glare.addColorStop(0, 'rgba(255,255,255,.13)');
  glare.addColorStop(.38, 'rgba(255,255,255,.03)');
  glare.addColorStop(.39, 'rgba(255,255,255,0)');
  c.fillStyle = glare;
  c.fillRect(x, y, w, h);
}

/* ---------- Devices (drawn around their own origin, top-left = 0,0) ---------- */

function phoneSilhouette(c) {
  pathRoundRect(c, 0, 0, PHONE.w, PHONE.h, PHONE.radius);
}

function drawPhone(c, device, shadow, preview) {
  const { w, h, radius } = PHONE;

  c.save();
  c.shadowColor = shadow.on ? 'rgba(20, 25, 30, .38)' : 'rgba(0,0,0,0)';
  c.shadowBlur = shadow.blur;
  c.shadowOffsetY = shadow.offset;
  c.fillStyle = '#26282c';
  phoneSilhouette(c);
  c.fill();
  c.restore();

  // Side buttons
  const button = c.createLinearGradient(-4, 0, 1, 0);
  button.addColorStop(0, '#16171a');
  button.addColorStop(1, '#5a5d63');
  c.fillStyle = button;
  [[96, 28], [150, 54], [216, 54]].forEach(([y, bh]) => { pathRoundRect(c, -3, y, 5, bh, 2); c.fill(); });
  const power = c.createLinearGradient(w - 1, 0, w + 4, 0);
  power.addColorStop(0, '#5a5d63');
  power.addColorStop(1, '#16171a');
  c.fillStyle = power;
  pathRoundRect(c, w - 2, 190, 5, 86, 2);
  c.fill();

  // Metal frame
  const frame = c.createLinearGradient(0, 0, w, 0);
  [[0, '#8a8d92'], [.04, '#33353a'], [.5, '#1e2023'], [.96, '#33353a'], [1, '#8a8d92']].forEach(([o, col]) => frame.addColorStop(o, col));
  c.fillStyle = frame;
  phoneSilhouette(c);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,.28)';
  c.lineWidth = 1.5;
  pathRoundRect(c, .75, .75, w - 1.5, h - 1.5, radius - .75);
  c.stroke();

  // Glass bezel + screen
  c.fillStyle = '#000';
  pathRoundRect(c, 5, 5, w - 10, h - 10, radius - 5);
  c.fill();

  const inset = 11;
  const sx = inset;
  const sy = inset;
  const sw = w - inset * 2;
  const sh = h - inset * 2;
  c.save();
  pathRoundRect(c, sx, sy, sw, sh, radius - inset);
  c.clip();
  drawScreen(c, device, sx, sy, sw, sh, false, preview);
  drawGlare(c, sx, sy, sw, sh);
  if (!device.landscape) drawStatusBar(c, 'phone', device, sx, sy, sw);
  c.restore();

  // Dynamic island
  c.fillStyle = '#000';
  pathRoundRect(c, w / 2 - 44, 15, 88, 26, 13);
  c.fill();
  c.fillStyle = '#10151f';
  c.beginPath();
  c.arc(w / 2 + 28, 28, 5, 0, Math.PI * 2);
  c.fill();
}

function drawLaptop(c, device, shadow, preview) {
  // Lid of a 16" laptop: thin aluminium rim, dark glass, 16:10 display, notch and a black chin.
  const lid = { x: 80, y: 0, w: 840, h: LAPTOP_LID.h };
  const radii = LAPTOP_LID.radii;
  const rim = c.createLinearGradient(0, 0, 0, lid.h);
  rim.addColorStop(0, '#e8e9ec');
  rim.addColorStop(1, '#c4c6ca');
  c.fillStyle = rim;
  pathRoundRect(c, lid.x, lid.y, lid.w, lid.h, radii);
  c.fill();
  c.fillStyle = '#0e0e10';
  pathRoundRect(c, lid.x + 3, 3, lid.w - 6, lid.h - 6, radii.map((r) => Math.max(0, r - 3)));
  c.fill();

  const sx = 94, sy = 14, sw = 812, sh = 507;
  c.save();
  pathRoundRect(c, sx, sy, sw, sh, [9, 9, 3, 3]);
  c.clip();
  drawScreen(c, device, sx, sy, sw, sh, true, preview);
  drawGlare(c, sx, sy, sw, sh);
  drawStatusBar(c, 'desktop', device, sx, sy, sw);
  c.restore();

  // Notch and camera
  c.fillStyle = '#0e0e10';
  pathRoundRect(c, 500 - 60, 3, 120, 25, [0, 0, 9, 9]);
  c.fill();
  c.fillStyle = '#1b2230';
  c.beginPath();
  c.arc(500, 14, 3.2, 0, Math.PI * 2);
  c.fill();

  // Chin under the display, with the hinge cover catching a little light
  const chin = c.createLinearGradient(0, sy + sh, 0, lid.h);
  chin.addColorStop(0, '#0e0e10');
  chin.addColorStop(.7, '#18181b');
  chin.addColorStop(1, '#2c2c30');
  c.fillStyle = chin;
  c.fillRect(lid.x + 3, sy + sh + 1, lid.w - 6, lid.h - sy - sh - 4);
}

function monitorSilhouette(c) {
  pathRoundRect(c, 0, 0, 1000, 640, [20, 20, 14, 14]);
  c.fill();
  c.beginPath();
  c.moveTo(440, 630); c.lineTo(560, 630); c.lineTo(580, 785); c.lineTo(420, 785);
  c.closePath();
  c.fill();
  pathRoundRect(c, 330, 776, 340, 20, [6, 6, 10, 10]);
  c.fill();
}

function drawMonitor(c, device, shadow, preview) {
  const panel = { w: 1000, h: 640 };
  c.save();
  c.shadowColor = shadow.on ? 'rgba(20, 25, 30, .4)' : 'rgba(0,0,0,0)';
  c.shadowBlur = shadow.blur;
  c.shadowOffsetY = shadow.offset;
  c.fillStyle = '#b9bcc0';
  monitorSilhouette(c);
  c.restore();

  // Stand
  const neck = c.createLinearGradient(420, 0, 580, 0);
  neck.addColorStop(0, '#9a9da2');
  neck.addColorStop(.4, '#e6e8ea');
  neck.addColorStop(1, '#8d9095');
  c.fillStyle = neck;
  c.beginPath();
  c.moveTo(440, 630); c.lineTo(560, 630); c.lineTo(580, 785); c.lineTo(420, 785);
  c.closePath();
  c.fill();
  const foot = c.createLinearGradient(0, 776, 0, 796);
  foot.addColorStop(0, '#eceef0');
  foot.addColorStop(1, '#a3a6ab');
  c.fillStyle = foot;
  pathRoundRect(c, 330, 776, 340, 20, [6, 6, 10, 10]);
  c.fill();

  // Panel
  const alu = c.createLinearGradient(0, 0, 0, panel.h);
  alu.addColorStop(0, '#eceef0');
  alu.addColorStop(1, '#c3c6ca');
  c.fillStyle = alu;
  pathRoundRect(c, 0, 0, panel.w, panel.h, [20, 20, 14, 14]);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,.7)';
  c.lineWidth = 1.5;
  pathRoundRect(c, .75, .75, panel.w - 1.5, panel.h - 1.5, [19, 19, 13, 13]);
  c.stroke();
  c.fillStyle = '#050506';
  pathRoundRect(c, 12, 12, 976, 560, 10);
  c.fill();
  const sx = 24;
  const sy = 24;
  const sw = 952;
  const sh = 536;
  c.save();
  pathRoundRect(c, sx, sy, sw, sh, 4);
  c.clip();
  drawScreen(c, device, sx, sy, sw, sh, true, preview);
  drawGlare(c, sx, sy, sw, sh);
  drawStatusBar(c, 'monitor', device, sx, sy, sw);
  c.restore();
  c.fillStyle = 'rgba(80,84,90,.35)';
  c.beginPath();
  c.arc(500, 606, 8, 0, Math.PI * 2);
  c.fill();
}

/* ---------- 3D engine ---------- */

// Points of a rounded rectangle, clockwise (y down), radii [tl, tr, br, bl].
function roundRectPoints(x, y, w, h, radii, seg = 8) {
  const [tl, tr, br, bl] = radii;
  const pts = [];
  const corner = (cx, cy, r, start) => {
    if (!r) { pts.push([cx + r * Math.cos(start), cy + r * Math.sin(start)]); return; }
    for (let i = 0; i <= seg; i++) {
      const a = start + (Math.PI / 2) * (i / seg);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  corner(x + tl, y + tl, tl, Math.PI);
  corner(x + w - tr, y + tr, tr, -Math.PI / 2);
  corner(x + w - br, y + h - br, br, 0);
  corner(x + bl, y + h - bl, bl, Math.PI / 2);
  return pts;
}

// Outline polygons of each device's body, in its (possibly landscape) frame.
function outlinesOf(device) {
  if (device.type === 'desktop') {
    return [roundRectPoints(80, 0, 840, 535, [26, 26, 0, 0]), roundRectPoints(46, 535, 908, 26, [3, 3, 26, 26])];
  }
  if (device.type === 'monitor') {
    return [
      roundRectPoints(0, 0, 1000, 640, [20, 20, 14, 14]),
      [[440, 630], [560, 630], [580, 785], [420, 785]],
      roundRectPoints(330, 776, 340, 20, [6, 6, 10, 10])
    ];
  }
  const body = roundRectPoints(0, 0, PHONE.w, PHONE.h, [PHONE.radius, PHONE.radius, PHONE.radius, PHONE.radius], 10);
  return [device.landscape ? body.map(([x, y]) => [y, PHONE.w - x]) : body];
}

// Flat render of the device front, cached until something that affects it changes.
function frontTexture(device, w, h, res, preview) {
  const key = [iconsReady, device.scroll, device.layerVersion, device.type, device.landscape, res.toFixed(3), preview, JSON.stringify(state.status), device.barColor, device.barLight].join('|');
  const cache = device._tex;
  if (cache && cache.key === key && cache.image === device.image) return cache.canvas;
  const tex = document.createElement('canvas');
  tex.width = Math.ceil(w * res);
  tex.height = Math.ceil(h * res);
  const tc = tex.getContext('2d');
  tc.imageSmoothingQuality = 'high';
  tc.scale(res, res);
  if (device.type === 'phone' && device.landscape) {
    tc.translate(0, PHONE.w);
    tc.rotate(-Math.PI / 2);
  }
  const flat = { on: false, blur: 0, offset: 0 };
  if (device.type === 'desktop') drawLaptop(tc, device, flat, preview);
  else if (device.type === 'monitor') drawMonitor(tc, device, flat, preview);
  else drawPhone(tc, device, flat, preview);
  device._tex = { key, image: device.image, canvas: tex };
  return tex;
}

// Rotates (yaw, then pitch) and projects a point of the device plane with real perspective.
function makeProjector(device, w, h) {
  const yaw = device.tilt * Math.PI / 180;
  const pitch = device.pitch * Math.PI / 180;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const dist = Math.max(w, h) * (16 - 14 * device.persp / 100);
  const rotate = (x, y, z) => {
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
  };
  return {
    dist,
    rotate,
    project(x, y, z) {
      const [rx, ry, rz] = rotate(x - w / 2, y - h / 2, z);
      const f = dist / (dist + rz);
      return [rx * f, ry * f, rz];
    }
  };
}

function fillPolygon(c, pts) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}

// Affine-maps one source triangle of the texture onto a destination triangle.
function drawTriangle(c, img, res, s, d, grow) {
  const [[u0, v0], [u1, v1], [u2, v2]] = s;
  const [[x0, y0], [x1, y1], [x2, y2]] = d;
  const du1 = u1 - u0, dv1 = v1 - v0, du2 = u2 - u0, dv2 = v2 - v0;
  const det = du1 * dv2 - du2 * dv1;
  if (!det) return;
  const dx1 = x1 - x0, dy1 = y1 - y0, dx2 = x2 - x0, dy2 = y2 - y0;
  const a = (dx1 * dv2 - dx2 * dv1) / det;
  const cc = (dx2 * du1 - dx1 * du2) / det;
  const b = (dy1 * dv2 - dy2 * dv1) / det;
  const dd = (dy2 * du1 - dy1 * du2) / det;
  const mx = (x0 + x1 + x2) / 3, my = (y0 + y1 + y2) / 3;
  c.save();
  c.beginPath();
  d.forEach(([x, y], i) => {
    const len = Math.hypot(x - mx, y - my) || 1;
    const px = x + (x - mx) / len * grow, py = y + (y - my) / len * grow;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  });
  c.closePath();
  c.clip();
  c.transform(a, b, cc, dd, x0 - a * u0 - cc * v0, y0 - b * u0 - dd * v0);
  c.scale(1 / res, 1 / res);
  const minU = Math.max(0, Math.floor(Math.min(u0, u1, u2) * res) - 8);
  const minV = Math.max(0, Math.floor(Math.min(v0, v1, v2) * res) - 8);
  const maxU = Math.min(img.width, Math.ceil(Math.max(u0, u1, u2) * res) + 8);
  const maxV = Math.min(img.height, Math.ceil(Math.max(v0, v1, v2) * res) + 8);
  if (maxU > minU && maxV > minV) c.drawImage(img, minU, minV, maxU - minU, maxV - minV, minU, minV, maxU - minU, maxV - minV);
  c.restore();
}

// Direction towards the light: up, left and towards the viewer.
const LIGHT = (() => { const v = [-.35, -.75, -.55]; const l = Math.hypot(...v); return v.map((x) => x / l); })();

// Draws one device in true 3D around the current origin (its centre). Returns its projected front quad.
function drawDevice3D(c, p, k, preview) {
  const d = p.device;
  if (d.type === 'desktop') return drawLaptop3D(c, p, k, preview);
  if (d.type === 'monitor') return drawMonitor3D(c, p, k, preview);
  const w = p.w, h = p.h;
  const thick = d.depth * .6;
  const flat = !d.tilt && !d.pitch;
  const proj = makeProjector(d, w, h);
  const outlines = outlinesOf(d);
  const res = Math.min(p.scale * k * 1.25, 4096 / Math.max(w, h));
  const tex = frontTexture(d, w, h, res, preview);

  // Contact shadow, cast by the back face.
  c.save();
  c.shadowColor = 'rgba(20, 25, 30, .42)';
  c.shadowBlur = (46 + d.depth * .5) * p.scale * k;
  c.shadowOffsetY = (26 + d.depth * .4) * p.scale * k;
  c.fillStyle = `rgb(${EDGE[d.type].join(',')})`;
  outlines.forEach((poly) => fillPolygon(c, poly.map(([x, y]) => proj.project(x, y, flat ? 0 : thick))));
  c.restore();

  // Side walls: visible faces only, far to near, lit by a fixed light.
  if (thick > 0 && !flat) {
    const faces = [];
    outlines.forEach((poly) => {
      poly.forEach(([x0, y0], i) => {
        const [x1, y1] = poly[(i + 1) % poly.length];
        const len = Math.hypot(x1 - x0, y1 - y0);
        if (len < .01) return;
        const n = proj.rotate((y1 - y0) / len, -(x1 - x0) / len, 0);
        const mid = proj.rotate((x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - h / 2, thick / 2);
        const toCam = [-mid[0], -mid[1], -proj.dist - mid[2]];
        if (n[0] * toCam[0] + n[1] * toCam[1] + n[2] * toCam[2] <= 0) return;
        const light = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
        faces.push({
          z: mid[2],
          shade: .42 + .7 * light,
          pts: [proj.project(x0, y0, 0), proj.project(x1, y1, 0), proj.project(x1, y1, thick), proj.project(x0, y0, thick)]
        });
      });
    });
    faces.sort((a, b) => b.z - a.z);
    const [r, g, b] = EDGE[d.type];
    faces.forEach((f) => {
      c.fillStyle = `rgb(${Math.min(255, r * f.shade) | 0},${Math.min(255, g * f.shade) | 0},${Math.min(255, b * f.shade) | 0})`;
      c.strokeStyle = c.fillStyle;
      c.lineWidth = .6;
      c.beginPath();
      f.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fill();
      c.stroke();
    });
  }

  // Front face: perspective-warped texture.
  if (flat) {
    c.drawImage(tex, -w / 2, -h / 2, w, h);
  } else {
    const n = preview ? 12 : 30;
    const grow = 1.8 / (p.scale * k);
    const toScreen = (x, y) => proj.project(x, y, 0);
    warpMesh(c, tex, res, toScreen, [0, 0, w, h], 3, 3, grow * 1.5);
    warpMesh(c, tex, res, toScreen, [0, 0, w, h], n, n, grow);
    // Light falloff on the front: faces turned away from the light get a little darker.
    const nf = proj.rotate(0, 0, -1);
    const lit = Math.max(0, nf[0] * LIGHT[0] + nf[1] * LIGHT[1] + nf[2] * LIGHT[2]);
    const shade = Math.max(0, .78 - lit) * .12;
    if (shade > .01) {
      c.fillStyle = `rgba(0,0,0,${shade.toFixed(3)})`;
      outlines.forEach((poly) => fillPolygon(c, poly.map(([x, y]) => proj.project(x, y, 0))));
    }
  }
  return [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => proj.project(x, y, 0));
}

/* ---------- 3D computers: a laptop with a real keyboard deck, a monitor with a real stand ---------- */

const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const centroid3 = (pts) => [0, 1, 2].map((i) => pts.reduce((sum, pt) => sum + pt[i], 0) / pts.length);
const shadeRgb = (rgb, f) => `rgb(${rgb.map((v) => Math.min(255, v * f) | 0).join(',')})`;

// A 3D space around `pivot`, rotated by the device's turn/tilt and seen with perspective.
function makeSpace(device, size, pivot) {
  const yaw = device.tilt * Math.PI / 180;
  const pitch = device.pitch * Math.PI / 180;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const dist = size * (16 - 14 * device.persp / 100);
  const rotate = ([x, y, z]) => {
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
  };
  const local = ([x, y, z]) => rotate([x - pivot[0], y - pivot[1], z - pivot[2]]);
  return {
    local,
    project: (pt) => {
      const [rx, ry, rz] = local(pt);
      const f = dist / (dist + rz);
      return [rx * f, ry * f, rz];
    },
    facing: (n, pt) => {
      const nr = rotate(n);
      const pr = local(pt);
      return nr[0] * -pr[0] + nr[1] * -pr[1] + nr[2] * (-dist - pr[2]) > 0;
    },
    light: (n) => Math.max(0, dot3(rotate(n), LIGHT))
  };
}

function flatFace(space, pts, n, rgb) {
  return {
    pts, n,
    paint(c) {
      // Brushed metal never goes very dark, even turned away from the light.
      c.fillStyle = shadeRgb(rgb, .62 + .5 * space.light(n));
      c.strokeStyle = c.fillStyle;
      c.lineWidth = .6;
      c.beginPath();
      pts.map(space.project).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fill();
      c.stroke();
    }
  };
}

// A rectangle of a texture, mapped onto a 3D surface through `map(u, v)`.
// Warps a rectangle of a texture through `toScreen(u, v)` with a grid of affine triangles.
function warpMesh(c, tex, res, toScreen, [u0, v0, u1, v1], cols, rows, grow) {
  const grid = [];
  for (let j = 0; j <= rows; j++) {
    const row = [];
    for (let i = 0; i <= cols; i++) {
      const u = u0 + (u1 - u0) * i / cols, v = v0 + (v1 - v0) * j / rows;
      row.push({ s: [u, v], d: toScreen(u, v) });
    }
    grid.push(row);
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
      drawTriangle(c, tex, res, [q[0].s, q[1].s, q[2].s], [q[0].d, q[1].d, q[2].d], grow);
      drawTriangle(c, tex, res, [q[0].s, q[2].s, q[3].s], [q[0].d, q[2].d, q[3].d], grow);
    }
  }
}

function texFace(space, tex, res, rect, map, n, cols, rows, grow, outline) {
  const [u0, v0, u1, v1] = rect;
  const corners = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => map(u, v));
  return {
    pts: corners, n,
    paint(c) {
      // A coarse pass first, so any hairline gap between the fine triangles shows the same image.
      warpMesh(c, tex, res, (u, v) => space.project(map(u, v)), rect, Math.min(cols, 3), Math.min(rows, 3), grow * 1.5);
      warpMesh(c, tex, res, (u, v) => space.project(map(u, v)), rect, cols, rows, grow);
      const shade = Math.max(0, .78 - space.light(n)) * .12;
      if (shade > .01) {
        c.fillStyle = `rgba(0,0,0,${shade.toFixed(3)})`;
        fillPolygon(c, (outline || corners).map(space.project));
      }
    }
  };
}

// Side walls between a front outline and the same outline pushed back.
function wallFaces(space, outline, toFront, toBack, normalOf, rgb) {
  const faces = [];
  outline.forEach(([x0, y0], i) => {
    const [x1, y1] = outline[(i + 1) % outline.length];
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < .01) return;
    faces.push(flatFace(space, [toFront(x0, y0), toFront(x1, y1), toBack(x1, y1), toBack(x0, y0)], normalOf((y1 - y0) / len, -(x1 - x0) / len), rgb));
  });
  return faces;
}

// Painter's algorithm: hide faces turned away, then draw far to near.
function paintFaces(c, space, faces) {
  faces
    .filter((f) => space.facing(f.n, centroid3(f.pts)))
    .map((f) => ({ f, z: space.local(centroid3(f.pts))[2] }))
    .sort((a, b) => b.z - a.z)
    .forEach(({ f }) => f.paint(c));
}

function castShadow(c, space, pts, p, k) {
  const d = p.device;
  c.save();
  c.shadowColor = 'rgba(20, 25, 30, .42)';
  c.shadowBlur = (46 + d.depth * .5) * p.scale * k;
  c.shadowOffsetY = (26 + d.depth * .4) * p.scale * k;
  c.fillStyle = 'rgb(120, 122, 126)';
  fillPolygon(c, pts.map(space.project));
  c.restore();
}

function boundsQuad(space, pts) {
  const pr = pts.map(space.project);
  const xs = pr.map((q) => q[0]), ys = pr.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

// Laptop keyboard rows: [width in key units, legend]. Every row is 14.5 units wide.
const KEY_ROWS = [
  { h: .55, keys: [[1.5, 'esc'], ...['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'].map((f) => [1, f]), [1, 'touch']] },
  { h: 1, keys: [...'`1234567890-='.split('').map((k) => [1, k]), [1.5, 'delete']] },
  { h: 1, keys: [[1.5, 'tab'], ...'QWERTYUIOP[]'.split('').map((k) => [1, k]), [1, '\\']] },
  { h: 1, keys: [[1.75, 'caps lock'], ...'ASDFGHJKL;\''.split('').map((k) => [1, k]), [1.75, 'return']] },
  { h: 1, keys: [[2.25, 'shift'], ...'ZXCVBNM,./'.split('').map((k) => [1, k]), [2.25, 'shift']] },
  { h: 1, keys: [[1, 'fn'], [1, 'control'], [1, 'option'], [1.25, 'command'], [5, ''], [1.25, 'command'], [1, 'option'], [1, '◀'], [1, '▲▼'], [1, '▶']] }
];

function drawKey(c, x, y, w, h, legend, size) {
  const cap = c.createLinearGradient(0, y, 0, y + h);
  cap.addColorStop(0, '#1f1f22');
  cap.addColorStop(1, '#161618');
  c.fillStyle = cap;
  pathRoundRect(c, x, y, w, h, size * .14);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.05)';
  pathRoundRect(c, x + .8, y + .6, w - 1.6, Math.max(1.2, h * .06), 1.5);
  c.fill();
  if (!legend || legend === 'touch') return;
  c.fillStyle = 'rgba(226,227,232,.78)';
  c.textBaseline = 'middle';
  if (legend.length > 2) {
    c.font = `500 ${size * .2}px 'Inter', sans-serif`;
    const right = x > 380 && ['delete', 'return', 'shift', 'command', 'option'].includes(legend);
    c.textAlign = right ? 'right' : 'left';
    c.fillText(legend, right ? x + w - size * .14 : x + size * .14, y + h - size * .2);
  } else {
    const fKey = legend.length > 1 && legend.startsWith('F');
    c.font = `500 ${size * (fKey ? .2 : .3)}px 'Inter', sans-serif`;
    c.textAlign = 'center';
    c.fillText(legend, x + w / 2, y + h / 2 + .5);
  }
}

// Keyboard deck of the laptop, seen from above: back edge (hinge) at the top.
const DECK = { w: 840, d: 572, radii: [6, 6, 36, 36] };
function drawDeck(c) {
  const { w, d } = DECK;
  const alu = c.createLinearGradient(0, 0, 0, d);
  alu.addColorStop(0, '#dcdde0');
  alu.addColorStop(1, '#eceef0');
  c.fillStyle = alu;
  pathRoundRect(c, 0, 0, w, d, DECK.radii);
  c.fill();
  // Hinge shadow along the back edge
  const hinge = c.createLinearGradient(0, 0, 0, 18);
  hinge.addColorStop(0, 'rgba(0,0,0,.35)');
  hinge.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = hinge;
  c.fillRect(0, 0, w, 18);

  // Keyboard: black keys in a black well, framed by two tall speaker grilles.
  const kw = 640, kx = (w - kw) / 2, ky = 28, pad = 6, gap = 4;
  const unit = (kw - pad * 2 - gap * 13) / 14.5;
  const rowsH = KEY_ROWS.reduce((sum, row) => sum + row.h * unit, 0) + gap * (KEY_ROWS.length - 1);
  const kh = rowsH + pad * 2;
  c.fillStyle = '#0b0b0d';
  pathRoundRect(c, kx, ky, kw, kh, 9);
  c.fill();
  let y = ky + pad;
  KEY_ROWS.forEach((row) => {
    const rh = row.h * unit;
    let x = kx + pad;
    row.keys.forEach(([u, legend]) => {
      const kwid = unit * u + gap * (u - 1);
      const each = (u === 1 ? unit : kwid);
      if (legend === '▲▼') {
        const half = (rh - 2) / 2;
        drawKey(c, x, y, each, half, '▲', unit);
        drawKey(c, x, y + half + 2, each, half, '▼', unit);
      } else if (legend === '◀' || legend === '▶') {
        const half = (rh - 2) / 2;
        drawKey(c, x, y + half + 2, each, half, legend, unit);
      } else {
        drawKey(c, x, y, each, rh, legend, unit);
        if (legend === 'touch') {
          c.strokeStyle = 'rgba(255,255,255,.14)';
          c.lineWidth = 1;
          pathRoundRect(c, x + 2, y + 2, each - 4, rh - 4, 3);
          c.stroke();
        }
      }
      x += each + gap;
    });
    y += rh + gap;
  });

  // Speaker grilles
  [[16, kx - 12], [kx + kw + 12, w - 16]].forEach(([from, to]) => {
    c.fillStyle = 'rgba(0,0,0,.035)';
    pathRoundRect(c, from, ky, to - from, kh, 6);
    c.fill();
    c.fillStyle = 'rgba(0,0,0,.22)';
    for (let sx = from + 4; sx <= to - 3; sx += 5.2) {
      for (let sy = ky + 4; sy <= ky + kh - 3; sy += 5.2) {
        c.beginPath();
        c.arc(sx, sy, 1.05, 0, Math.PI * 2);
        c.fill();
      }
    }
  });

  // Very wide trackpad, right under the keyboard
  const tw = 420, th = d - (ky + kh + 22) - 34;
  const tx = (w - tw) / 2, ty = ky + kh + 22;
  c.fillStyle = 'rgba(0,0,0,.03)';
  pathRoundRect(c, tx, ty, tw, th, 14);
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,.12)';
  c.lineWidth = 1.2;
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.6)';
  c.beginPath();
  c.moveTo(tx + 14, ty + 1.4);
  c.lineTo(tx + tw - 14, ty + 1.4);
  c.stroke();
  // Thumb scoop at the front edge
  const scoop = c.createLinearGradient(0, d - 12, 0, d);
  scoop.addColorStop(0, 'rgba(0,0,0,0)');
  scoop.addColorStop(1, 'rgba(0,0,0,.12)');
  c.fillStyle = scoop;
  pathRoundRect(c, w / 2 - 70, d - 12, 140, 12, [6, 6, 0, 0]);
  c.fill();
}

let deckCache = null;
function deckTexture(res) {
  if (deckCache && deckCache.res === res) return deckCache.canvas;
  const tex = document.createElement('canvas');
  tex.width = Math.ceil(DECK.w * res);
  tex.height = Math.ceil(DECK.d * res);
  const tc = tex.getContext('2d');
  tc.scale(res, res);
  drawDeck(tc);
  deckCache = { res, canvas: tex };
  return tex;
}

function drawLaptop3D(c, p, k, preview) {
  const d = p.device;
  const lean = 21 * Math.PI / 180, cosL = Math.cos(lean), sinL = Math.sin(lean);
  // The Depth slider sets how thick the lid and the base are.
  const LH = LAPTOP_LID.h, LT = 3 + d.depth * .04, BW = DECK.w, BD = DECK.d, BT = 11 + d.depth * .12;
  const res = Math.min(p.scale * k * 1.25, 4096 / LAPTOP.w);
  const tex = frontTexture(d, LAPTOP.w, LAPTOP.h, res, preview);
  const deck = deckTexture(res);
  const space = makeSpace(d, 1000, [0, (-LH * cosL + BT) / 2, (-BD + LH * sinL) / 2]);
  // Lid point: u across, v down from the lid top, `off` behind the screen.
  const lid = (u, v, off = 0) => {
    const up = LH - v;
    return [u - 500, -up * cosL + off * sinL, up * sinL + off * cosL];
  };
  const nLid = [0, -sinL, -cosL];
  const silver = EDGE.desktop;
  const n = preview ? 12 : 30;
  const grow = 1.8 / (p.scale * k);
  const lidOutline = roundRectPoints(80, 0, 840, LH, LAPTOP_LID.radii);
  // The base shares the lid's width and has rounded corners all the way down its sides.
  const base2D = roundRectPoints(0, 0, BW, BD, DECK.radii);
  const top = (u, v) => [u - BW / 2, 0, -v];
  const bottom = (u, v) => [u - BW / 2, BT, -v];
  const box = { l: -BW / 2, r: BW / 2 };
  const faces = [
    texFace(space, tex, res, [80, 0, 920, LH], (u, v) => lid(u, v), nLid, n, n, grow, lidOutline.map(([u, v]) => lid(u, v))),
    flatFace(space, lidOutline.map(([u, v]) => lid(u, v, LT)).reverse(), [0, sinL, cosL], silver),
    ...wallFaces(space, lidOutline, (u, v) => lid(u, v), (u, v) => lid(u, v, LT), (nx, ny) => [nx, ny * cosL, -ny * sinL], silver),
    texFace(space, deck, res, [0, 0, BW, BD], top, [0, -1, 0], n, n, grow, base2D.map(([u, v]) => top(u, v))),
    ...wallFaces(space, base2D, top, bottom, (nx, ny) => [nx, 0, -ny], silver),
    flatFace(space, base2D.map(([u, v]) => bottom(u, v)).reverse(), [0, 1, 0], [96, 98, 102]),
    // Thumb notch in the front edge
    flatFace(space, [[-70, 0, -BD - .6], [70, 0, -BD - .6], [60, BT * .45, -BD - .6], [-60, BT * .45, -BD - .6]], [0, 0, -1], [236, 238, 241]),
    // Ports on the left side: MagSafe, two USB-C, headphone jack
    ...[[-70, 46], [-150, 22], [-200, 22], [-262, 8]].map(([z, len]) => flatFace(space, [
      [box.l - .6, BT * .3, z], [box.l - .6, BT * .3, z - len], [box.l - .6, BT * .7, z - len], [box.l - .6, BT * .7, z]
    ], [-1, 0, 0], [44, 45, 48]))
  ];
  castShadow(c, space, base2D.map(([u, v]) => bottom(u, v)), p, k);
  paintFaces(c, space, faces);
  return boundsQuad(space, [...lidOutline.map(([u, v]) => lid(u, v)), [box.l, BT, -BD], [box.r, BT, -BD], [box.l, 0, 0], [box.r, 0, 0]]);
}

function drawMonitor3D(c, p, k, preview) {
  const d = p.device;
  const PT = 8 + d.depth * .25, NT = 12; // panel thickness follows the Depth slider
  const res = Math.min(p.scale * k * 1.25, 4096 / MONITOR.w);
  const tex = frontTexture(d, MONITOR.w, MONITOR.h, res, preview);
  const space = makeSpace(d, 1000, [0, 398, 70]);
  const panel = (u, v, off = 0) => [u - 500, v, off];
  const outline = roundRectPoints(0, 0, 1000, 640, [20, 20, 14, 14]);
  const silver = EDGE.monitor;
  const n = preview ? 12 : 30;
  const grow = 1.8 / (p.scale * k);
  const footY = 776, FT = 20, fz0 = -30, fz1 = 230, fh = 170;
  // The neck leans back from behind the panel down to the foot.
  const neckFront = [[-70, 540, PT], [70, 540, PT], [85, footY, 170], [-85, footY, 170]];
  const neckN = (() => { const v = [0, 154, -236]; const l = Math.hypot(...v); return v.map((x) => x / l); })();
  const neckBack = neckFront.map(([x, y, z]) => [x, y, z + NT]).reverse();
  const faces = [
    texFace(space, tex, res, [0, 0, 1000, 640], (u, v) => panel(u, v), [0, 0, -1], n, n, grow, outline.map(([u, v]) => panel(u, v))),
    flatFace(space, outline.map(([u, v]) => panel(u, v, PT)).reverse(), [0, 0, 1], silver),
    ...wallFaces(space, outline, (u, v) => panel(u, v), (u, v) => panel(u, v, PT), (nx, ny) => [nx, ny, 0], silver),
    flatFace(space, neckFront, neckN, [196, 199, 203]),
    flatFace(space, neckBack, neckN.map((x) => -x), silver),
    flatFace(space, [[-70, 540, PT], [-85, footY, 170], [-85, footY, 170 + NT], [-70, 540, PT + NT]], [-1, 0, 0], silver),
    flatFace(space, [[70, 540, PT], [70, 540, PT + NT], [85, footY, 170 + NT], [85, footY, 170]], [1, 0, 0], silver),
    flatFace(space, [[-fh, footY, fz0], [fh, footY, fz0], [fh, footY, fz1], [-fh, footY, fz1]].reverse(), [0, -1, 0], [205, 208, 212]),
    texFace(space, tex, res, [330, 776, 670, 796], (u, v) => [u - 500, v, fz0], [0, 0, -1], 6, 2, grow),
    flatFace(space, [[-fh, footY, fz0], [-fh, footY, fz1], [-fh, footY + FT, fz1], [-fh, footY + FT, fz0]], [-1, 0, 0], silver),
    flatFace(space, [[fh, footY, fz0], [fh, footY + FT, fz0], [fh, footY + FT, fz1], [fh, footY, fz1]], [1, 0, 0], silver),
    flatFace(space, [[-fh, footY, fz1], [-fh, footY + FT, fz1], [fh, footY + FT, fz1], [fh, footY, fz1]], [0, 0, 1], silver)
  ];
  castShadow(c, space, [[-fh, footY + FT, fz0], [fh, footY + FT, fz0], [fh, footY + FT, fz1], [-fh, footY + FT, fz1]], p, k);
  paintFaces(c, space, faces);
  return boundsQuad(space, [...outline.map(([u, v]) => panel(u, v)), [-fh, footY + FT, fz0], [fh, footY + FT, fz0], [-fh, footY + FT, fz1], [fh, footY + FT, fz1]]);
}

/* ---------- Screen content ---------- */

// Height of the fixed bar band at the top of the screen (0 when the status bar is off).
function bandHeight(device) {
  if (!state.status.on || (device.type === 'phone' && device.landscape)) return 0;
  return { phone: 30, desktop: 18.7, monitor: 27.6 }[device.type];
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return .299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255);
}

function barLight(device) {
  if (!state.status.autoBg) return luminance(state.status.bg) < 140;
  return device.barLight ?? device.type !== 'phone';
}

function toHex(color) {
  const rgb = color.match(/\d+/g);
  if (!color.startsWith('rgb') || !rgb) return color;
  return `#${rgb.slice(0, 3).map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
}

function bandColor(device) {
  return state.status.autoBg ? (device.barColor || '#000000') : state.status.bg;
}

// The screenshot sits below the bar band, which keeps its own fixed background.
function drawScreen(c, device, x, y, w, h, dark, preview) {
  if (!device.image) return drawPlaceholder(c, x, y, w, h, dark, preview);
  const band = bandHeight(device);
  if (band > 0) {
    c.fillStyle = bandColor(device);
    c.fillRect(x, y, w, band);
  }
  // The screenshot always fills the width. A taller one scrolls inside the screen; a shorter one
  // leaves the rest of the screen in the color of its bottom edge.
  const areaY = y + band;
  const areaH = h - band;
  const scale = w / device.image.naturalWidth;
  const drawH = device.image.naturalHeight * scale;
  c.save();
  c.beginPath();
  c.rect(x, areaY, w, areaH);
  c.clip();
  if (drawH > areaH) {
    c.drawImage(device.image, x, areaY - (drawH - areaH) * (device.scroll || 0), w, drawH);
  } else {
    c.fillStyle = device.bottomColor || '#ffffff';
    c.fillRect(x, areaY, w, areaH);
    c.drawImage(device.image, x, areaY, w, drawH);
  }
  // Layers fixed in the Figma frame stay put while the content scrolls.
  if (device.fixedTop) c.drawImage(device.fixedTop, x, areaY, w, device.fixedTop.naturalHeight * scale);
  if (device.fixedBottom) {
    const fh = device.fixedBottom.naturalHeight * scale;
    c.drawImage(device.fixedBottom, x, areaY + areaH - fh, w, fh);
  }
  c.restore();
}

// True when the screenshot is taller than the screen, so it can scroll.
function canScroll(device) {
  return Boolean(device.image) && device.image.naturalWidth / device.image.naturalHeight < idealFor(device).ratio * .995;
}

// Called by the Figma plugin with the layers that are fixed when scrolling.
async function setFixedLayers(device, top, bottom) {
  const load = (bytes) => (bytes ? loadImage(new Blob([bytes], { type: 'image/png' })) : null);
  device.fixedTop = await load(top);
  device.fixedBottom = await load(bottom);
  device.layerVersion = (device.layerVersion || 0) + 1;
  render();
}

// Screenshot size that fills the visible area exactly, as a Chrome DevTools preset.
function idealFor(device) {
  const screens = { phone: [250, 538], phoneLandscape: [538, 250], desktop: [812, 507], monitor: [952, 536] };
  const logical = { phone: [393, 3], phoneLandscape: [852, 3], desktop: [1440, 2], monitor: [1280, 2] };
  const key = device.type === 'phone' && device.landscape ? 'phoneLandscape' : device.type;
  const [sw, sh] = screens[key];
  const ratio = sw / (sh - bandHeight(device));
  const [lw, dpr] = logical[key];
  const lh = Math.round(lw / ratio);
  return { ratio, size: `${lw * dpr} × ${lh * dpr} px`, chrome: { w: lw, h: lh, dpr } };
}

/* ---------- Status bar ---------- */

function drawBattery(c, x, cy, w, h, level, color) {
  if (iconsReady) {
    const name = level >= 95 ? 'battery_full' : `battery_${Math.round(Math.max(0, level) / 100 * 6)}_bar`;
    c.save();
    c.fillStyle = level <= 20 ? '#ff453a' : color;
    c.translate(x + w / 2, cy);
    c.rotate(Math.PI / 2);
    drawSymbol(c, name, 0, 0, w * 1.2);
    c.restore();
    return;
  }
  c.save();
  c.globalAlpha = .5;
  c.lineWidth = 1;
  pathRoundRect(c, x + .5, cy - h / 2 + .5, w - 1, h - 1, h * .3);
  c.stroke();
  c.globalAlpha = .5;
  pathRoundRect(c, x + w + 1, cy - h * .17, 1.6, h * .34, .8);
  c.fill();
  c.restore();
  const inner = (w - 4) * Math.max(0, Math.min(100, level)) / 100;
  if (inner <= 0) return;
  c.save();
  c.fillStyle = level <= 20 ? '#ff453a' : color;
  pathRoundRect(c, x + 2, cy - h / 2 + 2, inner, h - 4, h * .2);
  c.fill();
  c.restore();
}

function drawWifi(c, cx, baseY, size) {
  if (iconsReady) { drawSymbol(c, 'wifi', cx, baseY - size * .5, size * 1.85); return; }
  c.save();
  c.lineCap = 'round';
  c.lineWidth = size * .17;
  [1, .66, .33].forEach((f) => {
    c.beginPath();
    c.arc(cx, baseY, size * f, Math.PI * 1.22, Math.PI * 1.78);
    c.stroke();
  });
  c.beginPath();
  c.arc(cx, baseY, size * .08, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawSignal(c, x, baseY, w, h) {
  if (iconsReady) { drawSymbol(c, 'signal_cellular_alt', x + w / 2, baseY - h / 2, h * 1.6); return; }
  const bar = w / 5.4;
  for (let i = 0; i < 4; i++) {
    const bh = h * (.35 + i * .22);
    pathRoundRect(c, x + i * bar * 1.47, baseY - bh, bar, bh, bar * .3);
    c.fill();
  }
}

function drawNotifIcon(c, kind, x, cy, s) {
  if (iconsReady) { drawSymbol(c, 'chat_bubble', x + s / 2, cy, s * 1.15); return; }
  c.save();
  c.lineWidth = Math.max(1, s * .13);
  c.lineJoin = 'round';
  if (kind === 0) {
    pathRoundRect(c, x, cy - s * .45, s, s * .72, s * .22);
    c.fill();
    c.beginPath();
    c.moveTo(x + s * .22, cy + s * .2);
    c.lineTo(x + s * .18, cy + s * .55);
    c.lineTo(x + s * .52, cy + s * .25);
    c.closePath();
    c.fill();
  }
  c.restore();
}

// Phone: iOS-style status bar around the Dynamic Island. Desktop: macOS-style menu bar.
function drawStatusBar(c, mode, device, x, y, w) {
  const s = state.status;
  if (!s.on) return;
  const light = barLight(device);
  const color = light ? '#ffffff' : '#111111';
  const [hh, mm] = s.time.split(':').map(Number);
  const minutes = String(mm || 0).padStart(2, '0');
  c.save();
  c.fillStyle = color;
  c.strokeStyle = color;
  c.textBaseline = 'middle';
  if (mode === 'phone') {
    const cy = y + 17;
    c.font = "700 13px 'Inter', sans-serif";
    c.textAlign = 'left';
    c.fillText(`${hh || 0}:${minutes}`, x + 22, cy + .5);
    for (let i = 0; i < Math.min(s.notifs, 1); i++) drawNotifIcon(c, 0, x + 59, cy, 9);
    let right = x + w - 17;
    drawBattery(c, right - 21, cy, 21, 10.5, s.battery, color);
    right -= 25;
    drawWifi(c, right - 7, cy + 4.5, 8.5);
    right -= 18;
    drawSignal(c, right - 12, cy + 4.5, 12, 10);
  } else {
    const u = mode === 'monitor' ? 1.15 : .78;
    const h = 24 * u;
    if (!device.image) {
      c.fillStyle = light ? 'rgba(0,0,0,.32)' : 'rgba(255,255,255,.6)';
      c.fillRect(x, y, w, h);
    }
    c.fillStyle = color;
    const cy = y + h / 2 + .5;
    c.font = `500 ${11.5 * u}px 'Inter', sans-serif`;
    c.textAlign = 'left';
    let left = x + 16 * u;
    ['Finder', 'File', 'Edit', 'View', 'Go', 'Window', 'Help'].forEach((item, i) => {
      c.font = `${i === 0 ? 700 : 500} ${11.5 * u}px 'Inter', sans-serif`;
      c.fillText(item, left, cy);
      left += c.measureText(item).width + 16 * u;
    });
    const day = new Date().toLocaleDateString('en-US', { weekday: 'short' });
    const h12 = ((hh || 0) % 12) || 12;
    const clock = `${day} ${h12}:${minutes} ${(hh || 0) >= 12 ? 'PM' : 'AM'}`;
    c.font = `500 ${11.5 * u}px 'Inter', sans-serif`;
    c.textAlign = 'right';
    let right = x + w - 14 * u;
    c.fillText(clock, right, cy);
    right -= c.measureText(clock).width + 14 * u;
    drawBattery(c, right - 22 * u, cy, 22 * u, 10.5 * u, s.battery, color);
    right -= 22 * u + 14 * u;
    drawWifi(c, right - 7 * u, cy + 4.5 * u, 8.5 * u);
    right -= 15 * u + 8 * u;
    for (let i = 0; i < Math.min(s.notifs, 1); i++) {
      right -= 11 * u;
      drawNotifIcon(c, 0, right, cy, 10 * u);
      right -= 7 * u;
    }
  }
  c.restore();
}

// Average color of the top edge of a screenshot, used to blend the bar band with it.
function sampleTop(image) {
  try {
    const strip = Math.max(1, image.naturalHeight * .02);
    const average = (sy) => {
      const probe = document.createElement('canvas');
      probe.width = 16;
      probe.height = 2;
      const pc = probe.getContext('2d', { willReadFrequently: true });
      pc.drawImage(image, 0, sy, image.naturalWidth, strip, 0, 0, 16, 2);
      const { data } = pc.getImageData(0, 0, 16, 2);
      const total = [0, 0, 0];
      for (let i = 0; i < data.length; i += 4) for (let j = 0; j < 3; j++) total[j] += data[i + j];
      return total.map((v) => Math.round(v / (data.length / 4)));
    };
    const [r, g, b] = average(0);
    const bottom = average(image.naturalHeight - strip);
    return { barColor: `rgb(${r}, ${g}, ${b})`, barLight: .299 * r + .587 * g + .114 * b < 140, bottomColor: `rgb(${bottom.join(', ')})` };
  } catch {
    return { barColor: null, barLight: null, bottomColor: null };
  }
}

/* ---------- Layout ---------- */

function naturalSize(device, hasBig) {
  const n = dimsOf(device);
  // A tilted laptop shows its keyboard deck, so it needs more height than its front view.
  if (device.type === 'desktop') return { w: n.w, h: 700 };
  if (device.type !== 'phone') return n;
  const f = hasBig ? .85 : 1;
  return { w: n.w * f, h: n.h * f, f };
}

function computeLayout(width, height) {
  const hasLaptop = state.devices.some((device) => device.type !== 'phone');
  const gap = 50;
  const items = state.devices.map((device) => ({ device, ...naturalSize(device, hasLaptop) }));
  const totalW = items.reduce((sum, item) => sum + item.w, 0) + gap * (items.length - 1);
  const maxH = Math.max(...items.map((item) => item.h));
  const fit = Math.min(width * .86 / totalW, height * .72 / maxH);
  const bottom = height / 2 + (maxH * fit) / 2;
  let cursor = (width - totalW * fit) / 2;
  return items.map((item) => {
    const base = fit * (item.f || 1);
    const cx = cursor + item.w * fit / 2;
    cursor += (item.w + gap) * fit;
    const cy = bottom - item.h * fit / 2;
    const scale = base * item.device.scale / 100;
    const natural = dimsOf(item.device);
    return {
      device: item.device,
      cx: cx + item.device.x / 100 * width,
      cy: cy + item.device.y / 100 * height,
      scale,
      rotation: item.device.rotation * Math.PI / 180,
      w: natural.w,
      h: natural.h
    };
  });
}

function drawOrder() {
  return [...placements].sort((a, b) => (a.device.id === state.selectedId) - (b.device.id === state.selectedId));
}

/* ---------- Scene ---------- */

function paintBackground(c, width, height) {
  if (state.background === 'transparent') return;
  if (state.background === 'image' && state.backgroundImage) {
    drawCover(c, state.backgroundImage, 0, 0, width, height);
    return;
  }
  if (state.background === 'plain') {
    c.fillStyle = state.color;
    c.fillRect(0, 0, width, height);
    return;
  }
  const { stops } = GRADIENTS[state.gradient];
  const gradient = c.createLinearGradient(0, 0, width, height);
  stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color));
  c.fillStyle = gradient;
  c.fillRect(0, 0, width, height);
  const glow = c.createRadialGradient(width / 2, height * .45, 0, width / 2, height * .45, Math.max(width, height) * .6);
  glow.addColorStop(0, 'rgba(255,255,255,.35)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, width, height);
}

function drawScene(c, width, height, k, preview) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, width * k, height * k);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.setTransform(k, 0, 0, k, 0, 0);
  paintBackground(c, width, height);
  placements = computeLayout(width, height);
  drawOrder().forEach((p) => {
    const d = p.device;
    c.save();
    c.translate(p.cx, p.cy);
    c.rotate(p.rotation);
    c.scale(p.scale, p.scale);
    const quad = drawDevice3D(c, p, k, preview);
    if (preview && state.devices.length > 1 && d.id === state.selectedId) {
      c.setLineDash([10 / p.scale, 8 / p.scale]);
      c.lineWidth = 2 / p.scale;
      c.strokeStyle = 'rgba(76, 130, 255, .95)';
      c.beginPath();
      quad.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.stroke();
    }
    c.restore();
    const cos = Math.cos(p.rotation), sin = Math.sin(p.rotation);
    p.poly = quad.map(([x, y]) => [p.cx + p.scale * (x * cos - y * sin), p.cy + p.scale * (x * sin + y * cos)]);
  });
}

/* ---------- Preview ---------- */

function fitCanvas() {
  const { width, height } = formats[state.format];
  const full = document.fullscreenElement === canvasWrap;
  const availW = Math.max(200, canvasWrap.clientWidth - (full ? 0 : 2 * 0.05 * canvasWrap.clientWidth));
  // In the Figma plugin the preview has a fixed-height panel, so fill it.
  const availH = full || window.MOCKUP_PLUGIN ? canvasWrap.clientHeight - (full ? 0 : 28) : Math.max(360, window.innerHeight - 230);
  const cssW = Math.floor(Math.min(availW, availH * width / height, full ? Infinity : 900));
  const cssH = Math.round(cssW * height / width);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  const pxW = Math.round(cssW * dpr);
  // Assigning width/height clears the canvas, so only touch them when the size changes.
  const pxH = Math.round(cssH * dpr);
  if (canvas.width !== pxW || canvas.height !== pxH) { canvas.width = pxW; canvas.height = pxH; }
}

function renderPreview() {
  const { width, height } = formats[state.format];
  drawScene(ctx, width, height, canvas.width / width, true);
}

function render() {
  canvas.classList.toggle('transparent', state.background === 'transparent');
  $('#colorRow').style.opacity = state.background === 'transparent' ? '.45' : '1';
  $('#colorRow').style.pointerEvents = state.background === 'transparent' ? 'none' : 'auto';
  $('#backgroundUpload').style.display = state.background === 'image' ? 'flex' : 'none';
  fitCanvas();
  renderPreview();
  renderDeviceList();
  syncControls();
}

function redraw() {
  renderPreview();
  syncControls();
}

/* ---------- Sidebar ---------- */

function renderDeviceList() {
  const list = $('#deviceList');
  list.innerHTML = '';
  state.devices.forEach((device, index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `device-card ${device.id === state.selectedId ? 'active' : ''}`;
    const icon = document.createElement('span');
    icon.className = 'device-card-icon msr';
    icon.textContent = { phone: 'smartphone', desktop: 'laptop_mac', monitor: 'desktop_mac' }[device.type];
    const copy = document.createElement('span');
    copy.className = 'device-card-copy';
    const title = document.createElement('strong');
    title.textContent = `${LABELS[device.type]} ${index + 1}`;
    const sub = document.createElement('small');
    sub.textContent = device.image ? device.fileName : 'No screenshot yet';
    copy.append(title, sub);
    card.append(icon, copy);
    card.addEventListener('click', () => selectDevice(device.id));
    if (state.devices.length > 1) {
      const remove = document.createElement('span');
      remove.className = 'remove-device msr';
      remove.setAttribute('role', 'button');
      remove.setAttribute('aria-label', `Remove ${title.textContent}`);
      remove.textContent = 'close';
      remove.addEventListener('click', (event) => { event.stopPropagation(); removeDevice(device.id); });
      card.append(remove);
    }
    list.append(card);
  });
}

function syncControls() {
  const device = selectedDevice();
  document.querySelectorAll('.segment[data-device]').forEach((item) => item.classList.toggle('active', item.dataset.device === device.type));
  const x = Math.round(device.x);
  const y = Math.round(device.y);
  $('#scaleRange').value = device.scale;
  $('#rotationRange').value = device.rotation;
  $('#positionXRange').value = x;
  $('#positionYRange').value = y;
  $('#depthRange').value = device.depth;
  $('#tiltRange').value = device.tilt;
  $('#pitchRange').value = device.pitch;
  $('#perspRange').value = device.persp;
  $('#pitchValue').textContent = `${device.pitch}°`;
  $('#perspValue').textContent = `${device.persp}`;
  $('#depthValue').textContent = `${device.depth}`;
  $('#tiltValue').textContent = `${device.tilt}°`;
  $('#orientationRow').style.display = device.type === 'phone' ? 'block' : 'none';
  document.querySelectorAll('[data-orient]').forEach((item) => item.classList.toggle('active', (item.dataset.orient === 'landscape') === device.landscape));
  document.querySelectorAll('.gradient-chip').forEach((chip, i) => chip.classList.toggle('active', i === state.gradient));
  $('#gradientPresets').style.display = state.background === 'gradient' ? 'flex' : 'none';
  const st = state.status;
  $('#statusToggle').checked = st.on;
  $('#statusFields').classList.toggle('off', !st.on);
  $('#statusTime').value = st.time;
  $('#statusBgAuto').checked = st.autoBg;
  // While matching the screenshot, the picker shows the color it picked; choosing a color switches to it.
  $('#statusBg').value = st.autoBg ? toHex(bandColor(device)) : st.bg;
  $('#statusBg').classList.toggle('auto', st.autoBg);
  $('#batteryRange').value = st.battery;
  $('#notifRange').value = st.notifs;
  $('#batteryValue').textContent = `${st.battery}%`;
  $('#notifValue').textContent = st.notifs ? 'on' : 'off';
  $('#scaleValue').textContent = `${device.scale}%`;
  $('#rotationValue').textContent = `${device.rotation}°`;
  $('#positionXValue').textContent = `${x}%`;
  $('#positionYValue').textContent = `${y}%`;
  $('#fileName').textContent = device.fileName || 'PNG, JPG, WebP or GIF · max 20 MB';
  const ideal = idealFor(device);
  // Width always fits; only a screenshot taller than the screen loses its bottom.
  const shape = device.image ? device.image.naturalWidth / device.image.naturalHeight / ideal.ratio - 1 : 0;
  const off = device.image && shape < -.03;
  $('#scrollRow').style.display = canScroll(device) ? 'block' : 'none';
  $('#scrollRange').value = Math.round((device.scroll || 0) * 100);
  $('#scrollValue').textContent = `${Math.round((device.scroll || 0) * 100)}%`;
  const fit = !device.image ? '' : off
    ? '<em class="hint-fit"><span class="msr">swap_vert</span>Scrollable</em>'
    : '<em class="hint-fit"><span class="msr">check_circle</span>Fits the width</em>';
  $('#sizeHint').innerHTML = `<div class="hint-top"><strong>Screenshot size</strong>${fit}</div>`
    + `<b class="hint-size">${ideal.size}</b>`
    + `<small><span class="msr">devices</span>Chrome DevTools: <b>${ideal.chrome.w} × ${ideal.chrome.h}</b> at DPR <b>${ideal.chrome.dpr}</b></small>`;
  $('#sizeHint').title = 'In Chrome press F12, then Ctrl+Shift+M. Set this width, height and DPR, then pick "Capture screenshot" in the device toolbar menu.';
  $('#sizeHint').classList.remove('warn');
  $('#imageDimensions').textContent = device.image ? `${device.image.naturalWidth} × ${device.image.naturalHeight} px${off ? ' · scroll to choose the part shown' : ' · fits the width'}` : '';
  $('#previewSize').textContent = `${state.devices.length} device${state.devices.length === 1 ? '' : 's'} · ${formats[state.format].label}`;
}

function selectDevice(id) {
  state.selectedId = id;
  renderDeviceList();
  syncControls();
  renderPreview();
}

function removeDevice(id) {
  state.devices = state.devices.filter((device) => device.id !== id);
  if (state.selectedId === id) state.selectedId = state.devices[0].id;
  render();
}

function addDevice(type) {
  const device = newDevice(state.nextId++, type);
  state.devices.push(device);
  state.selectedId = device.id;
  render();
  showToast(`${LABELS[type]} added.`);
}

async function loadFile(file, device = selectedDevice()) {
  if (!file || !file.type.startsWith('image/')) return showToast('Please choose a PNG, JPG, WebP or GIF image.');
  if (file.size > MAX_FILE_SIZE) return showToast('That image is larger than 20 MB.');
  try {
    device.image = await loadImage(file);
    Object.assign(device, sampleTop(device.image), { scroll: 0, fixedTop: null, fixedBottom: null });
    device.layerVersion = (device.layerVersion || 0) + 1;
  } catch {
    return showToast('That image could not be read.');
  }
  device.fileName = file.name;
  state.selectedId = device.id;
  render();
  showToast('Screenshot added.');
}

fileInput.addEventListener('change', (event) => { loadFile(event.target.files[0]); event.target.value = ''; });
['dragenter', 'dragover'].forEach((name) => dropzone.addEventListener(name, (event) => { event.preventDefault(); dropzone.classList.add('dragover'); }));
['dragleave', 'drop'].forEach((name) => dropzone.addEventListener(name, (event) => { event.preventDefault(); dropzone.classList.remove('dragover'); }));
dropzone.addEventListener('drop', (event) => loadFile(event.dataTransfer.files[0]));
$('#addPhoneButton').addEventListener('click', () => addDevice('phone'));
$('#addDesktopButton').addEventListener('click', () => addDevice('desktop'));
$('#statusToggle').addEventListener('change', (event) => { state.status.on = event.target.checked; redraw(); });
$('#statusBgAuto').addEventListener('change', (event) => { state.status.autoBg = event.target.checked; redraw(); });
$('#statusBg').addEventListener('input', (event) => {
  state.status.bg = event.target.value;
  state.status.autoBg = false;
  redraw();
});
$('#statusTime').addEventListener('input', (event) => { if (event.target.value) { state.status.time = event.target.value; redraw(); } });
$('#batteryRange').addEventListener('input', (event) => { state.status.battery = Number(event.target.value); redraw(); });
$('#notifRange').addEventListener('input', (event) => { state.status.notifs = Number(event.target.value); redraw(); });
$('#addMonitorButton').addEventListener('click', () => addDevice('monitor'));
document.querySelectorAll('[data-orient]').forEach((button) => button.addEventListener('click', () => {
  selectedDevice().landscape = button.dataset.orient === 'landscape';
  redraw();
}));
GRADIENTS.forEach((g, i) => {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'gradient-chip';
  chip.title = g.name;
  chip.style.background = `linear-gradient(135deg, ${g.stops.join(', ')})`;
  chip.addEventListener('click', () => { state.gradient = i; redraw(); });
  $('#gradientPresets').append(chip);
});
const VIEWS = {
  flat: { tilt: 0, pitch: 0, depth: 0, rotation: 0 },
  left: { tilt: -32, pitch: 8, depth: 45, rotation: 0 },
  right: { tilt: 32, pitch: 8, depth: 45, rotation: 0 },
  back: { tilt: 0, pitch: 38, depth: 45, rotation: 0 },
  hero: { tilt: -24, pitch: 22, depth: 55, rotation: -6 }
};
document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
  Object.assign(selectedDevice(), VIEWS[button.dataset.view]);
  redraw();
}));
$('#surpriseButton').addEventListener('click', () => {
  state.background = 'gradient';
  state.gradient = Math.floor(Math.random() * GRADIENTS.length);
  document.querySelectorAll('.background-option').forEach((item) => item.classList.toggle('active', item.dataset.background === 'gradient'));
  state.devices.forEach((device) => {
    device.rotation = Math.round(Math.random() * 16 - 8);
    device.tilt = Math.round(Math.random() * 60 - 30);
    device.pitch = Math.round(Math.random() * 40 - 10);
    device.depth = Math.round(25 + Math.random() * 45);
  });
  render();
  showToast('Random view applied.');
});

document.querySelectorAll('.segment[data-device]').forEach((button) => button.addEventListener('click', () => {
  selectedDevice().type = button.dataset.device;
  render();
}));
document.querySelectorAll('.background-option').forEach((button) => button.addEventListener('click', () => {
  document.querySelectorAll('.background-option').forEach((item) => item.classList.remove('active'));
  button.classList.add('active');
  state.background = button.dataset.background;
  render();
}));
$('#backgroundColor').addEventListener('input', (event) => {
  state.color = event.target.value;
  $('#colorValue').textContent = state.color.toUpperCase();
  if (state.background === 'gradient' || state.background === 'transparent') {
    state.background = 'plain';
    document.querySelectorAll('.background-option').forEach((item) => item.classList.toggle('active', item.dataset.background === 'plain'));
    render();
  } else redraw();
});
backgroundInput.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file || !file.type.startsWith('image/')) return showToast('Please choose a PNG, JPG or WebP background image.');
  if (file.size > MAX_FILE_SIZE) return showToast('That background image is larger than 20 MB.');
  try {
    state.backgroundImage = await loadImage(file);
  } catch {
    return showToast('That image could not be read.');
  }
  $('#backgroundFileName').textContent = file.name;
  state.background = 'image';
  document.querySelectorAll('.background-option').forEach((item) => item.classList.toggle('active', item.dataset.background === 'image'));
  render();
  showToast('Background image added.');
});

[['#depthRange', 'depth'], ['#tiltRange', 'tilt'], ['#pitchRange', 'pitch'], ['#perspRange', 'persp'], ['#scaleRange', 'scale'], ['#rotationRange', 'rotation'], ['#positionXRange', 'x'], ['#positionYRange', 'y']].forEach(([selector, key]) => {
  $(selector).addEventListener('input', (event) => { selectedDevice()[key] = Number(event.target.value); redraw(); });
});
document.querySelectorAll('.format-option').forEach((button) => button.addEventListener('click', () => {
  document.querySelectorAll('.format-option').forEach((item) => item.classList.remove('active'));
  button.classList.add('active');
  state.format = button.dataset.format;
  render();
}));

$('#resetButton').addEventListener('click', () => {
  Object.assign(state, {
    background: 'gradient', gradient: 0, color: DEFAULT_COLOR, format: 'portrait', backgroundImage: null,
    selectedId: 1, nextId: 2, status: defaultStatus(), devices: [newDevice(1, 'phone')]
  });
  $('#backgroundFileName').textContent = 'No image selected';
  $('#backgroundColor').value = DEFAULT_COLOR;
  $('#colorValue').textContent = DEFAULT_COLOR.toUpperCase();
  document.querySelectorAll('.background-option').forEach((item) => item.classList.toggle('active', item.dataset.background === 'gradient'));
  document.querySelectorAll('.format-option').forEach((item) => item.classList.toggle('active', item.dataset.format === 'portrait'));
  render();
  showToast('Reset to defaults.');
});

// Fullscreen preview. Where the browser refuses it (inside the Figma plugin, for example),
// the settings panel is hidden instead so the preview fills the window.
function setPreviewOnly(on) {
  document.body.classList.toggle('preview-only', on);
  $('#fullscreenButton .msr').textContent = on ? 'fullscreen_exit' : 'fullscreen';
  fitCanvas();
  renderPreview();
}
$('#fullscreenButton').addEventListener('click', async () => {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (document.body.classList.contains('preview-only')) return setPreviewOnly(false);
  try {
    if (!document.fullscreenEnabled || !canvasWrap.requestFullscreen) throw new Error('unavailable');
    await canvasWrap.requestFullscreen();
  } catch {
    setPreviewOnly(true);
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.body.classList.contains('preview-only')) setPreviewOnly(false);
});
document.addEventListener('fullscreenchange', () => {
  $('#fullscreenButton .msr').textContent = document.fullscreenElement ? 'fullscreen_exit' : 'fullscreen';
  fitCanvas();
  renderPreview();
});
// Settings panel width: drag the divider, double-click to reset. Remembered per browser.
(() => {
  const resizer = $('#sidebarResizer');
  const root = document.documentElement;
  const setWidth = (px) => root.style.setProperty('--sidebar-w', `${Math.round(Math.max(240, Math.min(560, px)))}px`);
  try {
    const saved = Number(localStorage.getItem('mockupcreator.sidebar'));
    if (saved) setWidth(saved);
  } catch {}
  resizer.addEventListener('pointerdown', (event) => {
    try { resizer.setPointerCapture(event.pointerId); } catch {}
    resizer.classList.add('dragging');
    document.body.classList.add('resizing');
  });
  resizer.addEventListener('pointermove', (event) => {
    if (resizer.classList.contains('dragging')) setWidth(event.clientX);
  });
  const stop = () => {
    if (!resizer.classList.contains('dragging')) return;
    resizer.classList.remove('dragging');
    document.body.classList.remove('resizing');
    try { localStorage.setItem('mockupcreator.sidebar', parseInt(getComputedStyle(root).getPropertyValue('--sidebar-w'), 10)); } catch {}
  };
  resizer.addEventListener('pointerup', stop);
  resizer.addEventListener('pointercancel', stop);
  resizer.addEventListener('dblclick', () => {
    root.style.removeProperty('--sidebar-w');
    try { localStorage.removeItem('mockupcreator.sidebar'); } catch {}
  });
})();

new ResizeObserver(() => {
  if (document.fullscreenElement) return;
  fitCanvas();
  renderPreview();
}).observe(canvasWrap);
window.addEventListener('resize', () => { fitCanvas(); renderPreview(); });

/* ---------- Direct manipulation: drag devices on the preview ---------- */

function pointerToFormat(event) {
  const rect = canvas.getBoundingClientRect();
  const { width, height } = formats[state.format];
  return { x: (event.clientX - rect.left) / rect.width * width, y: (event.clientY - rect.top) / rect.height * height, rect };
}

function insidePolygon(point, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > point.y) !== (yj > point.y) && point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function hitTest(point) {
  const order = drawOrder();
  for (let i = order.length - 1; i >= 0; i--) {
    if (order[i].poly && insidePolygon(point, order[i].poly)) return order[i].device;
  }
  return null;
}

let drag = null;
canvas.addEventListener('pointerdown', (event) => {
  const hit = hitTest(pointerToFormat(event));
  if (!hit) return;
  canvas.setPointerCapture(event.pointerId);
  if (hit.id !== state.selectedId) selectDevice(hit.id);
  drag = { device: hit, startX: event.clientX, startY: event.clientY, x: hit.x, y: hit.y };
  canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', (event) => {
  if (!drag) {
    canvas.style.cursor = hitTest(pointerToFormat(event)) ? 'grab' : '';
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const clamp = (value) => Math.max(-60, Math.min(60, value));
  drag.device.x = clamp(drag.x + (event.clientX - drag.startX) / rect.width * 100);
  drag.device.y = clamp(drag.y + (event.clientY - drag.startY) / rect.height * 100);
  redraw();
});
['pointerup', 'pointercancel'].forEach((name) => canvas.addEventListener(name, () => { drag = null; canvas.style.cursor = ''; }));

// Mouse wheel over a device scrolls its screen content.
canvas.addEventListener('wheel', (event) => {
  const device = hitTest(pointerToFormat(event));
  if (!device || !canScroll(device)) return;
  event.preventDefault();
  if (device.id !== state.selectedId) selectDevice(device.id);
  device.scroll = Math.max(0, Math.min(1, (device.scroll || 0) + event.deltaY / 1500));
  redraw();
}, { passive: false });
$('#scrollRange').addEventListener('input', (event) => {
  selectedDevice().scroll = Number(event.target.value) / 100;
  redraw();
});

canvas.addEventListener('dragover', (event) => event.preventDefault());
canvas.addEventListener('drop', (event) => {
  event.preventDefault();
  const target = hitTest(pointerToFormat(event)) || selectedDevice();
  loadFile(event.dataTransfer.files[0], target);
});

/* ---------- Export ---------- */

// Renders the full-size mockup into a new canvas (shared by the PNG download and the Figma plugin).
async function renderExport() {
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const { width, height } = formats[state.format];
  const out = document.createElement('canvas');
  out.width = width * EXPORT_SCALE;
  out.height = height * EXPORT_SCALE;
  const saved = placements;
  drawScene(out.getContext('2d'), width, height, EXPORT_SCALE, false);
  placements = saved;
  return out;
}


/* ---------- Animated GIF: the screens scroll by themselves ---------- */

const GIF = { scale: .5, fps: 15, holdTop: .8, down: 3, holdBottom: .8, up: 1.6 };

// Grows a byte buffer as the GIF is written.
class ByteWriter {
  constructor() { this.buf = new Uint8Array(1 << 20); this.len = 0; }
  ensure(n) {
    if (this.len + n <= this.buf.length) return;
    const next = new Uint8Array(Math.max(this.buf.length * 2, this.len + n));
    next.set(this.buf.subarray(0, this.len));
    this.buf = next;
  }
  byte(b) { this.ensure(1); this.buf[this.len++] = b; }
  bytes(list) { this.ensure(list.length); this.buf.set(list, this.len); this.len += list.length; }
  word(w) { this.byte(w & 255); this.byte((w >> 8) & 255); }
  text(t) { for (let i = 0; i < t.length; i++) this.byte(t.charCodeAt(i)); }
  result() { return this.buf.slice(0, this.len); }
}

// Median-cut palette from sampled RGBA pixels (alpha below 128 is ignored).
function buildPalette(samples, size) {
  const colors = [];
  for (let i = 0; i < samples.length; i += 4) if (samples[i + 3] >= 128) colors.push([samples[i], samples[i + 1], samples[i + 2]]);
  if (!colors.length) colors.push([255, 255, 255]);
  let boxes = [colors];
  while (boxes.length < size) {
    let best = -1, bestRange = 0, bestChannel = 0;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      for (let ch = 0; ch < 3; ch++) {
        let lo = 255, hi = 0;
        for (const c of box) { if (c[ch] < lo) lo = c[ch]; if (c[ch] > hi) hi = c[ch]; }
        if (hi - lo > bestRange) { bestRange = hi - lo; best = i; bestChannel = ch; }
      }
    });
    if (best < 0) break;
    const box = boxes[best].sort((a, b) => a[bestChannel] - b[bestChannel]);
    const mid = box.length >> 1;
    boxes.splice(best, 1, box.slice(0, mid), box.slice(mid));
  }
  return boxes.map((box) => [0, 1, 2].map((ch) => Math.round(box.reduce((sum, c) => sum + c[ch], 0) / box.length)));
}

// Maps RGBA pixels to palette indices, with a cache on 6 bits per channel.
function makeMapper(palette, transparentIndex) {
  const cache = new Int16Array(1 << 18).fill(-1);
  return (data) => {
    const out = new Uint8Array(data.length / 4);
    for (let p = 0, i = 0; i < data.length; i += 4, p++) {
      if (transparentIndex >= 0 && data[i + 3] < 128) { out[p] = transparentIndex; continue; }
      const key = ((data[i] >> 2) << 12) | ((data[i + 1] >> 2) << 6) | (data[i + 2] >> 2);
      let index = cache[key];
      if (index < 0) {
        let best = Infinity;
        for (let j = 0; j < palette.length; j++) {
          const dr = palette[j][0] - data[i], dg = palette[j][1] - data[i + 1], db = palette[j][2] - data[i + 2];
          const dist = dr * dr * 2 + dg * dg * 4 + db * db * 3;
          if (dist < best) { best = dist; index = j; }
        }
        cache[key] = index;
      }
      out[p] = index;
    }
    return out;
  };
}

// GIF LZW compression of one frame, written as 255-byte sub-blocks.
function writeLzw(writer, indices, minCodeSize = 8) {
  const clearCode = 1 << minCodeSize, eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1, next = eoiCode + 1, table = new Map();
  let block = [], cur = 0, bits = 0;
  const flushByte = (b) => { block.push(b); if (block.length === 255) { writer.byte(255); writer.bytes(block); block = []; } };
  const emit = (code) => { cur |= code << bits; bits += codeSize; while (bits >= 8) { flushByte(cur & 255); cur >>>= 8; bits -= 8; } };
  writer.byte(minCodeSize);
  emit(clearCode);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = table.get(key);
    if (found !== undefined) { prefix = found; continue; }
    emit(prefix);
    if (next === 4096) {
      emit(clearCode);
      next = eoiCode + 1;
      codeSize = minCodeSize + 1;
      table = new Map();
    } else {
      if (next >= (1 << codeSize)) codeSize++;
      table.set(key, next++);
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoiCode);
  if (bits > 0) flushByte(cur & 255);
  if (block.length) { writer.byte(block.length); writer.bytes(block); }
  writer.byte(0);
}

const easeInOut = (t) => (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

// Scroll position (0 to 1) at time t of the loop: pause, scroll down, pause, scroll back up.
function scrollAt(t) {
  const { holdTop, down, holdBottom, up } = GIF;
  if (t < holdTop) return 0;
  if (t < holdTop + down) return easeInOut((t - holdTop) / down);
  if (t < holdTop + down + holdBottom) return 1;
  return 1 - easeInOut(Math.min(1, (t - holdTop - down - holdBottom) / up));
}

async function renderGif(onProgress) {
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const { width, height } = formats[state.format];
  const w = Math.round(width * GIF.scale), h = Math.round(height * GIF.scale);
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = w;
  frameCanvas.height = h;
  const fc = frameCanvas.getContext('2d', { willReadFrequently: true });
  const scrollers = state.devices.filter(canScroll);
  const saved = { placements, scrolls: scrollers.map((d) => d.scroll || 0) };
  const total = GIF.holdTop + GIF.down + GIF.holdBottom + GIF.up;
  const count = Math.round(total * GIF.fps);
  const frameAt = (i) => {
    const s = scrollAt(i / GIF.fps);
    scrollers.forEach((d) => { d.scroll = s; });
    drawScene(fc, width, height, GIF.scale, false);
    return fc.getImageData(0, 0, w, h).data;
  };
  try {
    // Palette from a few frames spread over the animation.
    const transparent = state.background === 'transparent';
    const picks = [0, .25, .5, .75, .95].map((f) => Math.round(f * (count - 1)));
    const sample = [];
    picks.forEach((i) => { const data = frameAt(i); for (let p = 0; p < data.length; p += 4 * 7) sample.push(data[p], data[p + 1], data[p + 2], data[p + 3]); });
    const palette = buildPalette(sample, transparent ? 255 : 256);
    while (palette.length < 256) palette.push([0, 0, 0]);
    const transparentIndex = transparent ? 255 : -1;
    const toIndices = makeMapper(transparent ? palette.slice(0, 255) : palette, transparentIndex);

    const gif = new ByteWriter();
    gif.text('GIF89a');
    gif.word(w);
    gif.word(h);
    gif.bytes([0xf7, 0, 0]);
    palette.forEach((c) => gif.bytes(c));
    gif.bytes([0x21, 0xff, 0x0b]);
    gif.text('NETSCAPE2.0');
    gif.bytes([3, 1, 0, 0, 0]);
    const delay = Math.round(100 / GIF.fps);
    for (let i = 0; i < count; i++) {
      const indices = toIndices(frameAt(i));
      gif.bytes([0x21, 0xf9, 4, transparent ? 0x09 : 0x04]);
      gif.word(delay);
      gif.bytes([transparent ? 255 : 0, 0]);
      gif.byte(0x2c);
      gif.word(0);
      gif.word(0);
      gif.word(w);
      gif.word(h);
      gif.byte(0);
      writeLzw(gif, indices);
      onProgress((i + 1) / count);
      await new Promise((resolve) => setTimeout(resolve));
    }
    gif.byte(0x3b);
    return { bytes: gif.result(), width: w, height: h };
  } finally {
    scrollers.forEach((d, i) => { d.scroll = saved.scrolls[i]; });
    placements = saved.placements;
  }
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = name;
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

let exporting = false;
async function exportGif() {
  if (!state.devices.some(canScroll)) {
    return showToast('Nothing to scroll: use a screenshot taller than the screen, or export a PNG.');
  }
  if (exporting) return;
  exporting = true;
  const button = $('#downloadButton');
  button.disabled = true;
  try {
    const { bytes, width, height } = await renderGif((p) => showToast(`Rendering GIF… ${Math.round(p * 100)}%`));
    if (window.MOCKUP_PLUGIN) return window.MOCKUP_PLUGIN.insertBytes(bytes, width, height, `Mockup Creator · ${state.format} · scroll`);
    download(new Blob([bytes], { type: 'image/gif' }), `mockup-creator-${state.format}-scroll-${width}x${height}.gif`);
    showToast(`Exported GIF ${width} × ${height} px · ${(bytes.length / 1048576).toFixed(1)} MB.`);
  } finally {
    exporting = false;
    button.disabled = false;
  }
}

async function exportPng() {
  if (state.exportType === 'gif') return exportGif();
  const out = await renderExport();
  if (window.MOCKUP_PLUGIN) return window.MOCKUP_PLUGIN.insert(out, `Mockup Creator · ${state.format}`);
  out.toBlob((blob) => {
    if (!blob) return showToast('Export failed. Try a smaller format.');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `mockup-creator-${state.format}-${out.width}x${out.height}.png`;
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast(`Exported ${out.width} × ${out.height} px.`);
  }, 'image/png');
}
$('#downloadButton').addEventListener('click', exportPng);
document.querySelectorAll('[data-export]').forEach((button) => button.addEventListener('click', () => {
  state.exportType = button.dataset.export;
  document.querySelectorAll('[data-export]').forEach((item) => item.classList.toggle('active', item === button));
  if (!window.MOCKUP_PLUGIN) $('#downloadButton').innerHTML = `<span class="msr" aria-hidden="true">download</span> Export ${state.exportType.toUpperCase()}`;
  $('#gifNote').style.display = state.exportType === 'gif' ? 'block' : 'none';
}));

render();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(renderPreview);
if (document.fonts) {
  document.fonts.load(`24px ${ICON_FONT}`, 'wifi').then(() => {
    iconsReady = document.fonts.check(`24px ${ICON_FONT}`, 'wifi');
    renderPreview();
  }).catch(() => {});
}
