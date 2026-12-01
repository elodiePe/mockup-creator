// Loaded after app.js: adds the Figma buttons and handles messages from code.js.
(() => {
  document.querySelector('#downloadButton').innerHTML = '<span class="msr" aria-hidden="true">add_photo_alternate</span> Insert into Figma';

  const grab = document.createElement('button');
  grab.type = 'button';
  grab.className = 'grab-button';
  grab.disabled = true;
  grab.innerHTML = '<span class="msr" aria-hidden="true">crop_free</span> <span class="grab-label">Select a frame in Figma</span>';
  document.querySelector('#dropzone').before(grab);
  document.querySelector('.drop-title').textContent = 'or drop an image file';
  document.querySelector('.brand em').textContent = '.lab for Figma';
  const label = grab.querySelector('.grab-label');

  const style = document.createElement('style');
  style.textContent = `
    .grab-button { width: 100%; height: 34px; display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 8px; color: #fff; background: var(--accent); border: 0; border-radius: var(--radius); font-weight: 600; font-size: 12px; transition: background .15s; }
    .grab-button:hover:not(:disabled) { background: var(--accent-hover); }
    .grab-button:disabled { color: var(--faint); background: var(--panel-2); box-shadow: inset 0 0 0 1px var(--line-2); cursor: default; }
    .grab-button .msr { font-size: 16px; }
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
    .preview-toolbar { padding: 10px 18px; }
    .canvas-wrap { padding: 4px 18px 18px; }
  `;
  document.head.append(style);

  grab.addEventListener('click', () => {
    // Ask Figma for the frame at the width that fits the selected device best.
    const targetWidth = parseInt(idealFor(selectedDevice()).size, 10);
    grab.disabled = true;
    label.textContent = 'Grabbing frame…';
    parent.postMessage({ pluginMessage: { type: 'grab', targetWidth } }, '*');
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
      loadFile(new File([msg.bytes], `${msg.name}.png`, { type: 'image/png' }));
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
