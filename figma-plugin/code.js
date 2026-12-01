// mockup.lab for Figma — the plugin side. The whole editor runs in ui.html;
// this file only talks to the Figma document: export a frame, insert a mockup.

figma.showUI(__html__, { width: 1040, height: 720, title: 'mockup.lab' });

// Restore the window size the user chose last time.
let windowSize = { width: 1040, height: 720 };
figma.clientStorage.getAsync('windowSize').then((saved) => {
  if (saved && saved.width && saved.height) {
    windowSize = saved;
    figma.ui.resize(saved.width, saved.height);
  }
});

function postSelection() {
  const node = figma.currentPage.selection[0];
  figma.ui.postMessage({ type: 'selection', name: node ? node.name : null });
}
figma.on('selectionchange', postSelection);
postSelection();

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'ready') {
    postSelection();
  } else if (msg.type === 'resize') {
    windowSize = { width: Math.max(720, Math.min(2400, msg.width)), height: Math.max(500, Math.min(1600, msg.height)) };
    figma.ui.resize(windowSize.width, windowSize.height);
  } else if (msg.type === 'resized') {
    figma.clientStorage.setAsync('windowSize', windowSize);
  } else if (msg.type === 'grab') {
    const node = figma.currentPage.selection[0];
    if (!node || !('exportAsync' in node)) {
      figma.ui.postMessage({ type: 'error', message: 'Select a frame in Figma first.' });
      return;
    }
    // Export at the scale that matches the ideal screenshot width for the selected device.
    const scale = Math.max(1, Math.min(4, msg.targetWidth / node.width));
    try {
      const bytes = await node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: scale } });
      figma.ui.postMessage({ type: 'frame', bytes, name: node.name });
    } catch (error) {
      figma.ui.postMessage({ type: 'error', message: 'That layer could not be exported.' });
    }
  } else if (msg.type === 'insert') {
    const image = figma.createImage(msg.bytes);
    const rect = figma.createRectangle();
    rect.name = msg.name;
    rect.resize(msg.width, msg.height);
    rect.fills = [{ type: 'IMAGE', scaleMode: 'FILL', imageHash: image.hash }];
    const center = figma.viewport.center;
    rect.x = Math.round(center.x - msg.width / 2);
    rect.y = Math.round(center.y - msg.height / 2);
    figma.currentPage.appendChild(rect);
    figma.currentPage.selection = [rect];
    figma.viewport.scrollAndZoomIntoView([rect]);
    figma.ui.postMessage({ type: 'inserted' });
  }
};
