// Loaded before app.js: tells the app it runs inside Figma, so "export" inserts into the document.
window.MOCKUP_PLUGIN = {
  insert(canvas, name) {
    canvas.toBlob(async (blob) => {
      if (!blob) return showToast('Export failed. Try a smaller format.');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      parent.postMessage({
        pluginMessage: { type: 'insert', bytes, name, width: canvas.width / EXPORT_SCALE, height: canvas.height / EXPORT_SCALE }
      }, '*');
    }, 'image/png');
  },
  insertBytes(bytes, width, height, name) {
    parent.postMessage({ pluginMessage: { type: 'insert', bytes, name, width, height } }, '*');
  }
};
