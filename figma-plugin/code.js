// Mockup Creator for Figma — the plugin side. The whole editor runs in ui.html;
// this file only talks to the Figma document: export a frame, insert a mockup.

figma.showUI(__html__, { width: 1040, height: 720, title: 'Mockup Creator' });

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

// Renders the frame as it would look at the device's screen width, like a responsive page:
// a temporary copy is resized (so constraints and auto layout reflow), exported, then deleted.
// Layers set to "Fix position when scrolling" are exported apart, so the mockup can scroll the
// content under them. The user's frame is never touched.
const REFLOWABLE = ['FRAME', 'COMPONENT', 'INSTANCE'];
async function exportForMockup(node, screenWidth, dpr) {
  if (!REFLOWABLE.includes(node.type)) {
    const scale = Math.max(1, Math.min(4, screenWidth * dpr / node.width));
    return { bytes: await node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: scale } }), adapted: false };
  }
  const png = (target) => target.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: dpr } });
  const copy = node.type === 'COMPONENT' ? node.createInstance() : node.clone();
  try {
    figma.currentPage.appendChild(copy);
    const box = node.absoluteBoundingBox || node;
    copy.x = box.x;
    copy.y = box.y - 100000;
    const adapted = Math.round(copy.width) !== screenWidth;
    if (adapted) {
      // Keep "hug contents" heights so auto layout can grow or shrink with the new width.
      const hugs = 'layoutSizingVertical' in copy && copy.layoutMode && copy.layoutMode !== 'NONE' && copy.layoutSizingVertical === 'HUG';
      copy.resize(screenWidth, copy.height);
      if (hugs) copy.layoutSizingVertical = 'HUG';
    }
    const kids = 'children' in copy ? [...copy.children] : [];
    const fixedCount = 'numberOfFixedChildren' in copy ? copy.numberOfFixedChildren : 0;
    const isFixed = (child, i) => ('scrollBehavior' in child ? child.scrollBehavior === 'FIXED' : i >= kids.length - fixedCount);
    const fixed = kids.filter(isFixed);
    const scrolling = kids.filter((child, i) => !isFixed(child, i));
    const viewport = copy.height;
    const contentHeight = Math.max(viewport, ...scrolling.map((child) => child.y + child.height));

    let top = null;
    let bottom = null;
    if (fixed.length) {
      // Fixed layers alone, on a transparent frame the size of the viewport.
      const fills = copy.fills;
      copy.fills = [];
      scrolling.forEach((child) => { child.visible = false; });
      // Bottom bars: pinned to the bottom, or simply sitting in the lower half of a long frame.
      const atBottom = (child) => (child.constraints && child.constraints.vertical === 'MAX') || child.y + child.height / 2 > viewport / 2;
      const only = async (set) => {
        if (!set.length) return null;
        fixed.forEach((child) => { child.visible = set.includes(child); });
        return png(copy);
      };
      top = await only(fixed.filter((child) => !atBottom(child)));
      bottom = await only(fixed.filter(atBottom));
      copy.fills = fills;
      scrolling.forEach((child) => { child.visible = true; });
      fixed.forEach((child) => { child.visible = false; });
    }
    // The scrolling content, at its full height.
    if (contentHeight > viewport) copy.resizeWithoutConstraints(copy.width, contentHeight);
    const bytes = await png(copy);
    return { bytes, top, bottom, adapted };
  } finally {
    copy.remove();
  }
}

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
    try {
      const { bytes, top, bottom, adapted } = await exportForMockup(node, msg.screenWidth, msg.dpr);
      figma.ui.postMessage({ type: 'frame', bytes, top, bottom, name: node.name, adapted, width: msg.screenWidth });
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
