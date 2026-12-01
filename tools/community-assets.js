// Generates the Figma Community visuals (icon, cover, carousel images, demo GIF) with the app's
// own renderer. Load it in index.html from a local server, then call makeCommunityAssets(save),
// where save(name, blob) stores each file.

(() => {
  const ICON = "'Material Symbols Rounded'";
  const FONT = "'Inter', sans-serif";
  const ACCENT = '#4c82ff';

  /* ---------- tiny drawing helpers ---------- */
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rr = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  const text = (c, str, x, y, size, color, weight = 500, align = 'left') => {
    c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(str, x, y);
  };
  const icon = (c, name, x, y, size, color) => {
    c.font = `${size}px ${ICON}`; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, x, y);
  };
  const toImage = (canvas) => new Promise((resolve) => canvas.toBlob((b) => resolve(loadImage(b))));
  const toBlob = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

  /* ---------- sample app screens ---------- */
  const ACTIVITY = [
    ['shopping_bag', '#ff8a4c', 'Apple Store', 'Today, 10:24', '-€129.00'],
    ['payments', '#3ecf8e', 'Salary', 'Yesterday', '+€3,240.00'],
    ['restaurant', '#f05d8f', 'Le Petit Bistro', 'Yesterday', '-€48.60'],
    ['directions_car', '#4c82ff', 'Uber', 'Mon, 18:02', '-€14.20'],
    ['local_cafe', '#b07a4f', 'Blue Bottle Coffee', 'Mon, 08:31', '-€4.80'],
    ['flight', '#7a5cff', 'Air France', 'Sun, 21:10', '-€312.00'],
    ['fitness_center', '#00b8a9', 'Gym membership', 'Sat', '-€39.00'],
    ['music_note', '#1db954', 'Spotify', 'Sat', '-€10.99'],
    ['movie', '#e5484d', 'Cinema', 'Fri', '-€24.00'],
    ['savings', '#3ecf8e', 'Transfer from Savings', 'Fri', '+€500.00'],
    ['local_grocery_store', '#ff8a4c', 'Monoprix', 'Thu', '-€67.35'],
    ['bolt', '#f5a524', 'Electricity bill', 'Wed', '-€82.10'],
    ['train', '#4c82ff', 'SNCF', 'Tue', '-€56.00'],
    ['redeem', '#f05d8f', 'Gift card', 'Mon', '+€50.00']
  ];

  function tabBar(c, y, w) {
    rr(c, 0, y, w, 84, 0, 'rgba(255,255,255,.96)');
    c.fillStyle = '#e6e8ee'; c.fillRect(0, y, w, 1);
    ['home', 'bar_chart', 'credit_card', 'person'].forEach((name, i) => {
      const x = w / 8 + i * w / 4;
      icon(c, name, x, y + 26, 24, i === 0 ? ACCENT : '#9aa0ab');
      text(c, ['Home', 'Stats', 'Cards', 'Profile'][i], x, y + 54, 10, i === 0 ? ACCENT : '#9aa0ab', 600, 'center');
    });
    rr(c, w / 2 - 67, y + 70, 134, 5, 3, '#111');
  }

  // Banking app, in iPhone points (393 wide), drawn at 3×.
  function walletScreen(height, { withTabs = true } = {}) {
    const w = 393, scale = 3;
    const cv = canvasOf(w * scale, height * scale);
    const c = cv.getContext('2d');
    c.scale(scale, scale);
    c.fillStyle = '#f5f6fa'; c.fillRect(0, 0, w, height);
    text(c, 'Good morning,', 20, 34, 14, '#8a90a0', 500);
    text(c, 'Alex Martin', 20, 60, 24, '#11131a', 700);
    c.beginPath(); c.arc(w - 40, 44, 20, 0, Math.PI * 2); c.fillStyle = '#dfe6ff'; c.fill();
    text(c, 'AM', w - 40, 50, 14, ACCENT, 700, 'center');
    const g = c.createLinearGradient(16, 84, w - 16, 254);
    g.addColorStop(0, '#4c82ff'); g.addColorStop(1, '#7a5cff');
    rr(c, 16, 84, w - 32, 170, 24, g);
    c.save(); c.globalAlpha = .12; c.beginPath(); c.arc(w - 50, 100, 90, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.restore();
    text(c, 'Total balance', 36, 122, 13, 'rgba(255,255,255,.8)', 500);
    text(c, '€12,480.50', 36, 162, 34, '#fff', 700);
    rr(c, 36, 180, 120, 26, 13, 'rgba(255,255,255,.18)');
    text(c, '▲ 2.4% this month', 46, 197, 11, '#fff', 600);
    text(c, '•••• 4821', w - 36, 232, 13, 'rgba(255,255,255,.85)', 600, 'right');
    [['north_east', 'Send'], ['south_west', 'Request'], ['add', 'Top up'], ['more_horiz', 'More']].forEach(([name, label], i) => {
      const x = 16 + (w - 32) / 8 + i * (w - 32) / 4;
      c.beginPath(); c.arc(x, 300, 26, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
      icon(c, name, x, 300, 22, '#11131a');
      text(c, label, x, 344, 11, '#5b6170', 600, 'center');
    });
    text(c, 'Recent activity', 20, 392, 17, '#11131a', 700);
    text(c, 'See all', w - 20, 392, 13, ACCENT, 600, 'right');
    let y = 410;
    let i = 0;
    while (y < height - (withTabs ? 84 : 0)) {
      const [name, color, title, date, amount] = ACTIVITY[i % ACTIVITY.length];
      rr(c, 16, y, w - 32, 62, 16, '#fff');
      c.beginPath(); c.arc(46, y + 31, 19, 0, Math.PI * 2); c.fillStyle = color + '22'; c.fill();
      icon(c, name, 46, y + 31, 20, color);
      text(c, title, 76, y + 28, 14, '#11131a', 600);
      text(c, date, 76, y + 46, 12, '#8a90a0', 500);
      text(c, amount, w - 32, y + 37, 14, amount.startsWith('+') ? '#1f9d63' : '#11131a', 700, 'right');
      y += 70;
      i++;
    }
    if (withTabs) tabBar(c, height - 84, w);
    return cv;
  }

  // The tab bar alone, on a transparent viewport: a layer fixed when scrolling.
  function walletTabs(viewport) {
    const w = 393, scale = 3;
    const cv = canvasOf(w * scale, viewport * scale);
    const c = cv.getContext('2d');
    c.scale(scale, scale);
    tabBar(c, viewport - 84, w);
    return cv;
  }

  // Analytics dashboard, 1440 × 857 points at 2×.
  function dashboardScreen() {
    const w = 1440, h = 857, scale = 2;
    const cv = canvasOf(w * scale, h * scale);
    const c = cv.getContext('2d');
    c.scale(scale, scale);
    c.fillStyle = '#f5f6fa'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 232, h);
    c.fillStyle = '#e8eaf0'; c.fillRect(232, 0, 1, h);
    rr(c, 24, 26, 30, 30, 8, ACCENT); icon(c, 'insights', 39, 41, 20, '#fff');
    text(c, 'Northwind', 64, 47, 18, '#11131a', 700);
    [['dashboard', 'Overview'], ['monitoring', 'Analytics'], ['group', 'Customers'], ['receipt_long', 'Orders'], ['inventory_2', 'Products'], ['settings', 'Settings']].forEach(([name, label], i) => {
      const y = 96 + i * 44;
      if (!i) rr(c, 14, y - 4, 204, 38, 10, '#eef3ff');
      icon(c, name, 40, y + 15, 20, i ? '#8a90a0' : ACCENT);
      text(c, label, 62, y + 20, 14, i ? '#5b6170' : ACCENT, 600);
    });
    text(c, 'Overview', 264, 64, 28, '#11131a', 700);
    text(c, 'Last 30 days', 264, 88, 13, '#8a90a0', 500);
    rr(c, w - 420, 40, 300, 40, 10, '#fff'); icon(c, 'search', w - 396, 60, 18, '#9aa0ab'); text(c, 'Search…', w - 376, 65, 13, '#9aa0ab', 500);
    c.beginPath(); c.arc(w - 64, 60, 20, 0, Math.PI * 2); c.fillStyle = '#dfe6ff'; c.fill(); text(c, 'EP', w - 64, 65, 13, ACCENT, 700, 'center');
    const kpis = [['Revenue', '€84,320', '+12.4%'], ['Orders', '1,284', '+8.1%'], ['Customers', '9,412', '+3.6%'], ['Conversion', '3.8%', '-0.4%']];
    const cw = (w - 264 - 32 - 3 * 20) / 4;
    kpis.forEach(([label, value, delta], i) => {
      const x = 264 + i * (cw + 20);
      rr(c, x, 116, cw, 112, 16, '#fff');
      text(c, label, x + 22, 150, 13, '#8a90a0', 600);
      text(c, value, x + 22, 192, 30, '#11131a', 700);
      text(c, delta, x + cw - 22, 192, 13, delta.startsWith('+') ? '#1f9d63' : '#e5484d', 700, 'right');
    });
    // Revenue chart
    const chartW = (w - 264 - 32) * .64;
    rr(c, 264, 248, chartW, 330, 16, '#fff');
    text(c, 'Revenue', 286, 284, 16, '#11131a', 700);
    text(c, '€84,320', 286, 312, 13, '#8a90a0', 500);
    const pts = [.42, .38, .5, .46, .58, .55, .66, .6, .72, .7, .82, .9];
    const x0 = 290, x1 = 264 + chartW - 26, yTop = 340, yBot = 548;
    const P = pts.map((v, i) => [x0 + (x1 - x0) * i / (pts.length - 1), yBot - (yBot - yTop) * v]);
    c.strokeStyle = '#eef0f4'; c.lineWidth = 1;
    for (let k = 0; k < 4; k++) { const yy = yTop + (yBot - yTop) * k / 3; c.beginPath(); c.moveTo(x0, yy); c.lineTo(x1, yy); c.stroke(); }
    const area = c.createLinearGradient(0, yTop, 0, yBot); area.addColorStop(0, 'rgba(76,130,255,.28)'); area.addColorStop(1, 'rgba(76,130,255,0)');
    c.beginPath(); P.forEach(([px, py], k) => (k ? c.lineTo(px, py) : c.moveTo(px, py))); c.lineTo(x1, yBot); c.lineTo(x0, yBot); c.closePath(); c.fillStyle = area; c.fill();
    c.beginPath(); P.forEach(([px, py], k) => (k ? c.lineTo(px, py) : c.moveTo(px, py))); c.strokeStyle = ACCENT; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].forEach((m, k) => text(c, m, P[k][0], 570, 11, '#9aa0ab', 500, 'center'));
    // Traffic sources
    const sx = 264 + chartW + 20, sw = w - 32 - sx;
    rr(c, sx, 248, sw, 330, 16, '#fff');
    text(c, 'Traffic sources', sx + 22, 284, 16, '#11131a', 700);
    [['Organic search', .62, ACCENT], ['Social', .44, '#7a5cff'], ['Direct', .31, '#3ecf8e'], ['Referral', .18, '#f5a524'], ['Email', .12, '#f05d8f']].forEach(([label, v, color], k) => {
      const yy = 322 + k * 48;
      text(c, label, sx + 22, yy, 13, '#5b6170', 600);
      text(c, `${Math.round(v * 100)}%`, sx + sw - 22, yy, 13, '#11131a', 700, 'right');
      rr(c, sx + 22, yy + 10, sw - 44, 8, 4, '#eef0f4');
      rr(c, sx + 22, yy + 10, (sw - 44) * v, 8, 4, color);
    });
    // Recent orders
    rr(c, 264, 598, w - 264 - 32, 240, 16, '#fff');
    text(c, 'Recent orders', 286, 634, 16, '#11131a', 700);
    const cols = [286, 470, 760, 1000, w - 54];
    ['Order', 'Customer', 'Date', 'Status', 'Amount'].forEach((hd, k) => text(c, hd, cols[k], 668, 12, '#9aa0ab', 600, k === 4 ? 'right' : 'left'));
    [['#10482', 'Camille Laurent', '2 Dec 2026', 'Paid', '€249.00'], ['#10481', 'Noah Bernard', '2 Dec 2026', 'Pending', '€86.50'], ['#10480', 'Léa Dubois', '1 Dec 2026', 'Paid', '€1,120.00'], ['#10479', 'Hugo Moreau', '1 Dec 2026', 'Refunded', '€42.00']].forEach((row, r) => {
      const yy = 706 + r * 36;
      c.fillStyle = '#f0f1f5'; c.fillRect(286, yy - 24, w - 264 - 76, 1);
      row.forEach((cell, k) => {
        if (k === 3) {
          const col = { Paid: '#1f9d63', Pending: '#f5a524', Refunded: '#e5484d' }[cell];
          rr(c, cols[k], yy - 16, 78, 22, 11, col + '1f');
          text(c, cell, cols[k] + 39, yy, 11, col, 700, 'center');
        } else text(c, cell, cols[k], yy, 13, k ? '#11131a' : '#5b6170', k === 4 ? 700 : 500, k === 4 ? 'right' : 'left');
      });
    });
    return cv;
  }

  // Landing page, 1280 × 683 points at 2×.
  function landingScreen() {
    const w = 1280, h = 683, scale = 2;
    const cv = canvasOf(w * scale, h * scale);
    const c = cv.getContext('2d');
    c.scale(scale, scale);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    const glow = c.createRadialGradient(w * .78, h * .45, 0, w * .78, h * .45, 520);
    glow.addColorStop(0, 'rgba(122,92,255,.22)'); glow.addColorStop(1, 'rgba(122,92,255,0)');
    c.fillStyle = glow; c.fillRect(0, 0, w, h);
    rr(c, 64, 30, 28, 28, 8, '#11131a'); icon(c, 'blur_on', 78, 44, 20, '#fff');
    text(c, 'Lumen', 102, 50, 18, '#11131a', 700);
    ['Product', 'Features', 'Pricing', 'Customers'].forEach((l, i) => text(c, l, 520 + i * 110, 50, 14, '#5b6170', 500, 'center'));
    rr(c, w - 184, 26, 120, 38, 10, '#11131a'); text(c, 'Get started', w - 124, 50, 13, '#fff', 600, 'center');
    rr(c, 64, 140, 210, 30, 15, '#eef3ff'); text(c, '✦ New: AI layouts', 80, 160, 12, ACCENT, 700);
    text(c, 'Design faster.', 64, 250, 62, '#11131a', 800);
    text(c, 'Ship with confidence.', 64, 320, 62, ACCENT, 800);
    text(c, 'The workspace where product teams design, test', 64, 372, 17, '#5b6170', 500);
    text(c, 'and hand off beautiful interfaces — together.', 64, 398, 17, '#5b6170', 500);
    rr(c, 64, 438, 170, 50, 12, '#11131a'); text(c, 'Start for free', 149, 469, 15, '#fff', 600, 'center');
    rr(c, 250, 438, 150, 50, 12, '#f1f3f8'); text(c, 'Book a demo', 325, 469, 15, '#11131a', 600, 'center');
    text(c, 'Trusted by 12,000+ teams', 64, 560, 12, '#9aa0ab', 600);
    ['ACME', 'Globex', 'Initech', 'Umbrella', 'Hooli'].forEach((b, i) => text(c, b, 64 + i * 110, 598, 18, '#b4b9c4', 800));
    // Product preview
    rr(c, 730, 120, 486, 420, 20, '#ffffff');
    c.strokeStyle = '#e8eaf0'; c.lineWidth = 1; c.beginPath(); c.roundRect(730.5, 120.5, 485, 419, 20); c.stroke();
    [[760, 150, 200, 110, '#eef3ff'], [976, 150, 210, 110, '#f3efff'], [760, 280, 426, 230, '#f7f8fb']].forEach(([x, y, ww, hh, col]) => rr(c, x, y, ww, hh, 14, col));
    text(c, 'Active users', 780, 182, 12, '#8a90a0', 600); text(c, '24.8k', 780, 226, 30, '#11131a', 800);
    text(c, 'Satisfaction', 996, 182, 12, '#8a90a0', 600); text(c, '98%', 996, 226, 30, '#7a5cff', 800);
    for (let i = 0; i < 9; i++) { const bh = 40 + ((i * 53) % 130); rr(c, 790 + i * 44, 480 - bh, 26, bh, 6, i === 6 ? ACCENT : '#d9e2fb'); }
    return cv;
  }

  /* ---------- rendering scenes with the app's renderer ---------- */
  async function deviceFrom(spec, id) {
    const d = newDevice(id, spec.type);
    Object.assign(d, { rotation: 0 }, spec.view || {});
    if (spec.screen) {
      d.image = await toImage(spec.screen);
      Object.assign(d, sampleTop(d.image));
    }
    if (spec.fixedBottom) d.fixedBottom = await toImage(spec.fixedBottom);
    d.layerVersion = id;
    return d;
  }

  // Renders devices on a transparent canvas of w × h, using a temporary app state.
  async function scene(w, h, specs, { status } = {}) {
    const saved = { devices: state.devices, background: state.background, status: state.status, selectedId: state.selectedId, placements };
    try {
      state.devices = [];
      for (let i = 0; i < specs.length; i++) state.devices.push(await deviceFrom(specs[i], 900 + i));
      state.selectedId = -1;
      state.background = 'transparent';
      state.status = { ...defaultStatus(), ...(status || {}) };
      const out = canvasOf(w, h);
      drawScene(out.getContext('2d'), w, h, 1, false);
      return out;
    } finally {
      Object.assign(state, saved);
      placements = saved.placements;
    }
  }

  /* ---------- marketing layouts ---------- */
  function backdrop(c, w, h, tint = 'rgba(76,130,255,.22)') {
    c.fillStyle = '#0f1012'; c.fillRect(0, 0, w, h);
    const g = c.createRadialGradient(w * .7, h * .55, 0, w * .7, h * .55, w * .55);
    g.addColorStop(0, tint); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }

  async function brand(c, x, y, size) {
    const logo = new Image();
    logo.src = `favicon.svg?v=${Date.now()}`;
    await logo.decode();
    c.drawImage(logo, x, y, size, size);
    text(c, 'Mockup Creator', x + size + size * .4, y + size * .72, size * .6, '#ececee', 600);
  }

  function heading(c, title, sub, x, y, { size = 64, width = 720, align = 'left' } = {}) {
    text(c, title, x, y, size, '#ffffff', 700, align);
    c.font = `400 ${size * .42}px ${FONT}`;
    let line = '', yy = y + size * .95;
    sub.split(' ').forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (c.measureText(test).width > width && line) { text(c, line, x, yy, size * .42, '#9a9ca3', 400, align); line = word; yy += size * .62; }
      else line = test;
    });
    if (line) text(c, line, x, yy, size * .42, '#9a9ca3', 400, align);
  }

  function chip(c, label, iconName, x, y) {
    c.font = `500 22px ${FONT}`;
    const w = c.measureText(label).width + 70;
    rr(c, x, y, w, 46, 23, '#1d1f23');
    c.strokeStyle = '#33353b'; c.lineWidth = 1; c.beginPath(); c.roundRect(x + .5, y + .5, w - 1, 45, 23); c.stroke();
    icon(c, iconName, x + 28, y + 23, 22, ACCENT);
    text(c, label, x + 48, y + 31, 22, '#ececee', 500);
    return w;
  }

  async function makeCommunityAssets(save) {
    await document.fonts.load(`700 64px Inter`);
    await document.fonts.load(`24px ${ICON}`, 'home');
    const W = 1920, H = 1080;
    const phone = walletScreen(799);
    const phoneTall = walletScreen(2000, { withTabs: false });
    const tabs = walletTabs(799);
    const laptop = dashboardScreen();
    const monitor = landingScreen();
    const files = [];
    const put = async (name, canvas) => { await save(name, await toBlob(canvas)); files.push(name); };

    // Icon
    for (const size of [128, 512]) {
      const cv = canvasOf(size, size);
      const logo = new Image(); logo.src = `favicon.svg?v=${Date.now()}`; await logo.decode();
      cv.getContext('2d').drawImage(logo, 0, 0, size, size);
      await put(`icon-${size}.png`, cv);
    }

    // Cover
    {
      const cv = canvasOf(W, H); const c = cv.getContext('2d');
      backdrop(c, W, H);
      await brand(c, 120, 120, 56);
      heading(c, 'Your frames,', '', 120, 420, { size: 96 });
      text(c, 'in real devices.', 120, 530, 96, ACCENT, 700);
      heading(c, '', 'Realistic 3D phone, laptop and monitor mockups from any Figma frame — as a PNG or a scrolling GIF.', 120, 560, { size: 64, width: 640 });
      const devs = await scene(1150, 900, [
        { type: 'desktop', screen: laptop, view: { tilt: -24, pitch: 18, depth: 45, rotation: -4 } },
        { type: 'phone', screen: phone, view: { tilt: -18, pitch: 10, depth: 55, rotation: -4, scale: 118, y: 6 } }
      ]);
      c.drawImage(devs, 760, 110);
      await put('cover.png', cv);
    }

    // 1 · Frames → devices
    {
      const cv = canvasOf(W, H); const c = cv.getContext('2d');
      backdrop(c, W, H, 'rgba(122,92,255,.2)');
      heading(c, 'Any frame, any device', 'Select a frame and click Use frame. It adapts to the device width — your frame never changes.', W / 2, 150, { size: 64, width: 1500, align: 'center' });
      const devs = await scene(1800, 780, [
        { type: 'monitor', screen: monitor, view: { tilt: 16, pitch: 6, depth: 30 } },
        { type: 'desktop', screen: laptop, view: { tilt: -8, pitch: 22, depth: 30, scale: 108 } },
        { type: 'phone', screen: phone, view: { tilt: -22, pitch: 8, depth: 50 } }
      ]);
      c.drawImage(devs, 60, 250);
      await put('01-any-frame-any-device.png', cv);
    }

    // 2 · True 3D
    {
      const cv = canvasOf(W, H); const c = cv.getContext('2d');
      backdrop(c, W, H);
      heading(c, 'True 3D, any angle', 'Turn, tilt, depth and perspective — or one click on Flat, Left, Right, Top and Hero.', W / 2, 150, { size: 64, width: 1200, align: 'center' });
      const views = [{ tilt: -32, pitch: 8, depth: 45 }, { tilt: 0, pitch: 0, depth: 0 }, { tilt: -24, pitch: 22, depth: 55, rotation: -6 }];
      for (let i = 0; i < 3; i++) {
        const one = await scene(560, 780, [{ type: 'phone', screen: phone, view: views[i] }]);
        c.drawImage(one, 120 + i * 580, 270);
      }
      let x = 520;
      [['Left', 'rotate_left'], ['Flat', 'crop_portrait'], ['Hero', 'auto_awesome']].forEach(([l, ic], i) => { chip(c, l, ic, 330 + i * 580 - 50, 990); });
      await put('02-true-3d.png', cv);
    }

    // 3 · Scroll with fixed layers
    {
      const cv = canvasOf(W, H); const c = cv.getContext('2d');
      backdrop(c, W, H, 'rgba(62,207,142,.16)');
      heading(c, 'Long pages scroll inside', 'Use the mouse wheel. Layers fixed in Figma — headers, tab bars — stay in place.', 120, 380, { size: 64, width: 660 });
      chip(c, 'Fix position when scrolling', 'push_pin', 120, 580);
      chip(c, 'Mouse wheel or Scroll slider', 'swap_vert', 120, 646);
      for (let i = 0; i < 2; i++) {
        const one = await scene(520, 960, [{ type: 'phone', screen: phoneTall, fixedBottom: tabs, view: { scroll: i ? .75 : 0, tilt: i ? -10 : 10, pitch: 4, depth: 40 } }]);
        c.drawImage(one, 860 + i * 500, 60);
      }
      icon(c, 'arrow_forward', 1380, 540, 64, '#6b6e76');
      await put('03-scroll-fixed-layers.png', cv);
    }

    // 4 · PNG or GIF
    {
      const cv = canvasOf(W, H); const c = cv.getContext('2d');
      backdrop(c, W, H, 'rgba(240,93,143,.16)');
      heading(c, 'Insert as PNG or GIF', 'A sharp 2× PNG, or a GIF where the screen scrolls by itself — inserted right into your page.', 120, 360, { size: 64, width: 680 });
      // Insert menu replica
      const mx = 120, my = 560;
      rr(c, mx, my, 300, 52, 12, ACCENT); icon(c, 'add_photo_alternate', mx + 34, my + 26, 24, '#fff'); text(c, 'Insert into Figma', mx + 58, my + 34, 20, '#fff', 600);
      rr(c, mx, my + 64, 380, 170, 16, '#1d1f23');
      c.strokeStyle = '#33353b'; c.beginPath(); c.roundRect(mx + .5, my + 64.5, 379, 169, 16); c.stroke();
      [['image', 'PNG', 'Still image, 2× resolution'], ['animation', 'GIF', 'Animated auto scroll']].forEach(([ic, t, s], i) => {
        const y = my + 80 + i * 76;
        if (i) rr(c, mx + 8, y - 6, 364, 70, 10, '#26282d');
        icon(c, ic, mx + 40, y + 30, 28, '#9a9ca3');
        text(c, t, mx + 72, y + 26, 20, '#ececee', 600);
        text(c, s, mx + 72, y + 50, 16, '#9a9ca3', 400);
      });
      const devs = await scene(1000, 960, [{ type: 'phone', screen: phoneTall, fixedBottom: tabs, view: { scroll: .35, tilt: -22, pitch: 12, depth: 55, rotation: -5 } }]);
      c.drawImage(devs, 840, 60);
      await put('04-png-or-gif.png', cv);
    }

    // 5 · Status bar & details
    {
      const cv = canvasOf(W, H); const c = cv.getContext('2d');
      backdrop(c, W, H);
      heading(c, 'Every detail, real', 'iOS status bar and macOS menu bar, with your own time, battery and notifications.', W / 2, 150, { size: 64, width: 1250, align: 'center' });
      const zoom = await scene(1400, 1400, [{ type: 'phone', screen: phone, view: { scale: 150, y: 9 } }], { status: { time: '09:41', battery: 72 } });
      c.save(); c.beginPath(); c.roundRect(260, 300, 1400, 700, 28); c.clip();
      c.drawImage(zoom, 260, 300 - 40);
      c.restore();
      [['schedule', 'Time'], ['battery_5_bar', 'Battery'], ['chat_bubble', 'Notifications'], ['palette', 'Bar color']].forEach(([ic, l], i) => chip(c, l, ic, 360 + i * 310, 1010));
      await put('05-status-bar.png', cv);
    }

    // 6 · Backgrounds & formats
    {
      const cv = canvasOf(W, H); const c = cv.getContext('2d');
      backdrop(c, W, H, 'rgba(245,165,36,.14)');
      heading(c, 'Backgrounds & sizes', 'Gradients, solid colors, your own image or transparent — in square, portrait, story or landscape.', W / 2, 150, { size: 64, width: 1250, align: 'center' });
      const cards = [[1080, 1080, 0, 'Square 1:1'], [1080, 1350, 1, 'Portrait 4:5'], [1080, 1920, 3, 'Story 9:16']];
      const savedBg = { background: state.background, gradient: state.gradient };
      const gap = 70;
      const widths = cards.map(([fw, fh]) => Math.round(640 * fw / fh));
      let x = Math.round((W - widths.reduce((a, b) => a + b, 0) - gap * (cards.length - 1)) / 2);
      for (const [fw, fh, grad, label] of cards) {
        const hh = 640, ww = Math.round(hh * fw / fh);
        const card = canvasOf(ww, hh);
        const savedDev = state.devices; const savedPl = placements;
        state.background = 'gradient'; state.gradient = grad;
        state.devices = [await deviceFrom({ type: 'phone', screen: phone, view: { tilt: -14, pitch: 8, depth: 40 } }, 990)];
        drawScene(card.getContext('2d'), ww, hh, 1, false);
        state.devices = savedDev; placements = savedPl;
        c.save(); c.beginPath(); c.roundRect(x, 300, ww, hh, 18); c.clip(); c.drawImage(card, x, 300); c.restore();
        text(c, label, x + ww / 2, 990, 24, '#9a9ca3', 500, 'center');
        x += ww + gap;
      }
      Object.assign(state, savedBg);
      await put('06-backgrounds-and-sizes.png', cv);
    }

    // 7 · The laptop, floating on a light studio background
    {
      const cv = canvasOf(W, H); const c = cv.getContext('2d');
      const bg = c.createRadialGradient(W * .55, H * .4, 0, W * .55, H * .4, W * .8);
      bg.addColorStop(0, '#f4f4f6'); bg.addColorStop(1, '#d9dadd');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      text(c, 'Studio-quality laptop', 120, 300, 64, '#11131a', 700);
      c.font = `400 27px ${FONT}`;
      ['Thin bezel and notch, full keyboard,', 'wide trackpad, rounded aluminium —', 'rendered in real 3D at any angle.'].forEach((line, i) => text(c, line, 120, 370 + i * 40, 27, '#5b6170', 400));
      const devs = await scene(1080, 940, [{ type: 'desktop', screen: laptop, view: { tilt: -30, pitch: 24, depth: 30, rotation: -8, scale: 92 } }], { status: {} });
      c.drawImage(devs, 800, 90);
      await put('07-studio-laptop.png', cv);
    }

    // Demo GIF (scrolling phone)
    {
      const saved = { devices: state.devices, background: state.background, gradient: state.gradient, format: state.format, status: state.status };
      try {
        state.devices = [await deviceFrom({ type: 'phone', screen: phoneTall, fixedBottom: tabs, view: { tilt: -16, pitch: 8, depth: 45 } }, 991)];
        state.background = 'gradient'; state.gradient = 5; state.format = 'portrait'; state.status = defaultStatus();
        const { bytes } = await renderGif(() => {});
        await save('demo-scroll.gif', new Blob([bytes], { type: 'image/gif' }));
        files.push('demo-scroll.gif');
      } finally {
        Object.assign(state, saved);
      }
    }
    render();
    return files;
  }

  window.makeCommunityAssets = makeCommunityAssets;
})();
