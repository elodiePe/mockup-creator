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
  const label = grab.querySelector('.grab-label');

  const style = document.createElement('style');
  style.textContent = `
    .grab-button { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 10px; padding: 12px; color: #07060f; background: linear-gradient(135deg, var(--cyan), var(--violet)); border: 0; border-radius: 12px; font-weight: 700; font-size: 12px; box-shadow: 0 0 18px rgba(0, 240, 200, .35); transition: .2s; }
    .grab-button:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 0 26px rgba(0, 240, 200, .6); }
    .grab-button:disabled { color: var(--muted); background: rgba(255, 255, 255, .06); box-shadow: none; cursor: default; }
    .grab-label { overflow: hidden; max-width: 220px; text-overflow: ellipsis; white-space: nowrap; }
    /* Compact layout for the plugin window */
    .eyebrow, .sidebar h1, .intro, .privacy-note, .saved-status, .preview-footer, .size-hint small, .drop-subtitle, .file-name { display: none; }
    .topbar { height: 54px; padding: 0 18px; }
    .workspace { grid-template-columns: 300px 1fr; min-height: 0; height: calc(100vh - 54px); }
    .sidebar { height: calc(100vh - 54px); overflow-y: auto; padding: 16px 18px 24px; }
    .control-section { padding: 14px 0; }
    .upload-section { border-top: 0; padding-top: 0; }
    .dropzone { min-height: 0; padding: 10px; flex-direction: row; gap: 8px; }
    .upload-icon { margin: 0; width: 24px; height: 24px; font-size: 16px; animation: none; }
    .size-hint { margin-top: 8px; padding: 8px 10px; }
    .preview-area { height: calc(100vh - 54px); }
    .preview-toolbar { padding: 12px 18px 4px; }
    .canvas-wrap { padding: 8px 18px 18px; }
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
  parent.postMessage({ pluginMessage: { type: 'ready' } }, '*');
})();
