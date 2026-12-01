// Loaded after app.js: adds the Figma buttons and handles messages from code.js.
(() => {
  // "Insert into Figma" opens a small menu to choose PNG or animated GIF.
  // The button is replaced by a copy so the app's own export listener no longer fires.
  const oldInsert = document.querySelector('#downloadButton');
  const insert = oldInsert.cloneNode(false);
  insert.innerHTML = '<span class="msr" aria-hidden="true">add_photo_alternate</span> Insert into Figma <span class="msr caret" aria-hidden="true">expand_more</span>';
  insert.setAttribute('aria-haspopup', 'menu');
  oldInsert.replaceWith(insert);

  const menu = document.createElement('div');
  menu.className = 'insert-menu';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;
  menu.innerHTML = `
    <button type="button" role="menuitem" data-type="png"><span class="msr" aria-hidden="true">image</span><span><strong>PNG</strong><small>Still image, 2× resolution</small></span></button>
    <button type="button" role="menuitem" data-type="gif"><span class="msr" aria-hidden="true">animation</span><span><strong>GIF</strong><small class="gif-hint">Animated auto scroll</small></span></button>`;
  document.body.append(menu);

  const closeMenu = () => { menu.hidden = true; insert.setAttribute('aria-expanded', 'false'); };
  insert.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!menu.hidden) return closeMenu();
    const canAnimate = state.devices.some(canScroll);
    const gifItem = menu.querySelector('[data-type="gif"]');
    gifItem.disabled = !canAnimate;
    menu.querySelector('.gif-hint').textContent = canAnimate ? 'Animated auto scroll' : 'Needs a frame taller than the screen';
    const box = insert.getBoundingClientRect();
    menu.style.top = `${box.bottom + 6}px`;
    menu.style.right = `${window.innerWidth - box.right}px`;
    menu.hidden = false;
    insert.setAttribute('aria-expanded', 'true');
  });
  menu.addEventListener('click', (event) => {
    const item = event.target.closest('[data-type]');
    if (!item || item.disabled) return;
    closeMenu();
    state.exportType = item.dataset.type;
    exportPng();
  });
  document.addEventListener('click', (event) => { if (!menu.contains(event.target)) closeMenu(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenu(); });

  const grab = document.createElement('button');
  grab.type = 'button';
  grab.className = 'grab-button';
  grab.disabled = true;
  grab.innerHTML = '<span class="msr" aria-hidden="true">crop_free</span> <span class="grab-label">Select a frame in Figma</span>';
  document.querySelector('#dropzone').before(grab);
  document.querySelector('.drop-title').textContent = 'or drop an image file';
  document.querySelector('.brand em').textContent = 'Creator for Figma';

  const label = grab.querySelector('.grab-label');

  const style = document.createElement('style');
  style.textContent = `
    .grab-button { width: 100%; height: 34px; display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 8px; color: #fff; background: var(--accent); border: 0; border-radius: var(--radius); font-weight: 600; font-size: 12px; transition: background .15s; }
    .grab-button:hover:not(:disabled) { background: var(--accent-hover); }
    .grab-button:disabled { color: var(--faint); background: var(--panel-2); box-shadow: inset 0 0 0 1px var(--line-2); cursor: default; }
    .grab-button .msr { font-size: 16px; }
    .file-label, .file-label + .segmented-control, #gifNote { display: none !important; }
    #downloadButton .caret { margin-left: -2px; font-size: 18px; }
    .insert-menu { position: fixed; z-index: 40; width: 230px; padding: 4px; background: var(--panel-2); border: 1px solid var(--line-2); border-radius: 10px; box-shadow: 0 12px 32px rgba(0, 0, 0, .45); }
    .insert-menu button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 10px; color: var(--text); background: transparent; border: 0; border-radius: 7px; text-align: left; }
    .insert-menu button:hover:not(:disabled) { background: var(--hover); }
    .insert-menu button:disabled { opacity: .45; cursor: default; }
    .insert-menu button > span:last-child { display: grid; gap: 1px; }
    .insert-menu strong { font-size: 12px; font-weight: 600; }
    .insert-menu small { color: var(--muted); font-size: 11px; }
    .insert-menu .msr { color: var(--muted); font-size: 18px; }
    .grab-label { overflow: hidden; max-width: 220px; text-overflow: ellipsis; white-space: nowrap; }
    /* Compact layout for the plugin window */
    .saved-status, .privacy-note, .preview-footer, .size-hint small, .drop-subtitle, .file-name, .upload-icon { display: none; }
    :root { --sidebar-w: 290px; }
    .workspace { min-height: 0; height: calc(100vh - 52px); }
    .resize-grip { position: fixed; right: 0; bottom: 0; z-index: 30; width: 16px; height: 16px; display: grid; place-items: center; color: var(--faint); cursor: nwse-resize; touch-action: none; }
    .resize-grip:hover { color: var(--text); }
    .resize-grip .msr { font-size: 14px; transform: rotate(-45deg); }
    .sidebar { height: calc(100vh - 52px); overflow-y: auto; padding: 4px 16px 20px; }
    .control-section { padding: 14px 0; }
    .dropzone { padding: 9px; }
    .size-hint { margin-top: 8px; padding: 8px 10px; }
    .preview-toolbar { padding: 10px 18px; }
    .canvas-wrap { padding: 4px 18px 18px; }
  `;
  document.head.append(style);

  grab.addEventListener('click', () => {
    // Ask Figma for the frame laid out at the selected device's screen width.
    const { w: screenWidth, dpr } = idealFor(selectedDevice()).chrome;
    grab.disabled = true;
    label.textContent = 'Grabbing frame…';
    parent.postMessage({ pluginMessage: { type: 'grab', screenWidth, dpr } }, '*');
  });

  window.addEventListener('message', (event) => {
    const msg = event.data && event.data.pluginMessage;
    if (!msg) return;
    if (msg.type === 'selection') {
      grab.disabled = !msg.name;
      label.textContent = msg.name ? `Use frame “${msg.name}”` : 'Select a frame in Figma';
    } else if (msg.type === 'frame') {
      grab.disabled = false;
      label.textContent = `Use frame “${msg.name}”`;
      const device = selectedDevice();
      loadFile(new File([msg.bytes], `${msg.name}.png`, { type: 'image/png' }), device)
        .then(() => setFixedLayers(device, msg.top, msg.bottom))
        .then(() => {
          const notes = [];
          if (msg.adapted) notes.push(`adapted to ${msg.width} px wide`);
          if (msg.top || msg.bottom) notes.push('fixed layers kept');
          if (notes.length) showToast(`Frame ${notes.join(', ')}. Your frame was not changed.`);
        });
    } else if (msg.type === 'inserted') {
      showToast('Mockup dropped into your Figma page!');
    } else if (msg.type === 'error') {
      grab.disabled = false;
      showToast(msg.message);
    }
  });
  // Figma plugin windows have no native resize handle: drag this corner instead.
  const grip = document.createElement('div');
  grip.className = 'resize-grip';
  grip.title = 'Resize window';
  grip.innerHTML = '<span class="msr" aria-hidden="true">drag_handle</span>';
  document.body.append(grip);
  grip.addEventListener('pointerdown', (event) => {
    try { grip.setPointerCapture(event.pointerId); } catch {}
    grip.dataset.dragging = '1';
  });
  grip.addEventListener('pointermove', (event) => {
    if (!grip.dataset.dragging) return;
    parent.postMessage({ pluginMessage: { type: 'resize', width: Math.round(event.clientX + 8), height: Math.round(event.clientY + 8) } }, '*');
  });
  const release = () => { delete grip.dataset.dragging; parent.postMessage({ pluginMessage: { type: 'resized' } }, '*'); };
  grip.addEventListener('pointerup', release);
  grip.addEventListener('pointercancel', release);

  parent.postMessage({ pluginMessage: { type: 'ready' } }, '*');
})();
