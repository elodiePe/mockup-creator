// Loaded after app.js: adds the Figma buttons and handles messages from code.js.
(() => {
  document.querySelector('#downloadButton').innerHTML = '<span class="msr" aria-hidden="true">add_photo_alternate</span> Insert into Figma';

  const grab = document.createElement('button');
  grab.type = 'button';
  grab.className = 'grab-button';
  grab.disabled = true;
  grab.innerHTML = '<span class="msr" aria-hidden="true">crop_free</span> <span class="grab-label">Select a frame in Figma</span>';
  document.querySelector('#dropzone').before(grab);
  const label = grab.querySelector('.grab-label');

  const style = document.createElement('style');
  style.textContent = `
    .grab-button { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 10px; padding: 12px; color: #07060f; background: linear-gradient(135deg, var(--cyan), var(--violet)); border: 0; border-radius: 12px; font-weight: 700; font-size: 12px; box-shadow: 0 0 18px rgba(0, 240, 200, .35); transition: .2s; }
    .grab-button:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 0 26px rgba(0, 240, 200, .6); }
    .grab-button:disabled { color: var(--muted); background: rgba(255, 255, 255, .06); box-shadow: none; cursor: default; }
    .grab-label { overflow: hidden; max-width: 220px; text-overflow: ellipsis; white-space: nowrap; }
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
