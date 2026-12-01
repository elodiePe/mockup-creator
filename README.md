# Mockup Creator

A small, local-only mockup creator. Upload a screenshot, select a phone or desktop frame, choose a background, tune the scale/rotation, and export a PNG.

## Run it

### Fastest option

1. Open the project folder.
2. Double-click [`index.html`](./index.html).
3. The app opens in your browser and is ready to use.

### Local server option

If your browser blocks any local-file behavior, run a simple local web server from this folder:

```powershell
py -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

If `py` is not available, try:

```powershell
python -m http.server 8000
```

## Use the creator

1. Use **＋ Phone** or **＋ Desktop** to add as many devices as you need.
2. Click a device in the list to select it.
3. Drop an image into the upload area, or click it and browse for a PNG, JPG, WebP, or GIF. Each device can have its own screenshot.
4. Use the **Phone** or **Desktop** controls to change the selected device.
5. Choose **Warm gradient**, **Solid color**, or **Transparent**.
6. Choose **Personal image** and select a local image to use as the background.
7. Adjust scale, rotation, horizontal position, and vertical position for the selected device.
8. Desktop frames include a visible MacBook-style keyboard, trackpad, aluminum palm rest, lower lip, and stand.
9. Select an export format: **Square (1:1)**, **Portrait (4:5)**, **Story (9:16)**, or **Landscape (16:9)**.
10. Click **Export PNG** to download the complete multi-device composition in that standard size.

You can combine phones and desktops in the same composition. Click the `×` beside a device to remove it.

Images are processed in the browser and are not uploaded to a server.

## Publish on GitHub Pages

The repository includes a GitHub Actions workflow in
[`.github/workflows/pages.yml`](./.github/workflows/pages.yml).

For the first deployment, open the repository on GitHub and go to
**Settings → Pages**. Under **Build and deployment**, choose **GitHub Actions**.
Then open the **Actions** tab and re-run the latest **Deploy to GitHub Pages**
workflow. Later pushes to the `main` branch deploy automatically.

The published address is:
<https://elodiepe.github.io/mockup-creator/>

## Project files

- `index.html` — app structure and controls
- `styles.css` — layout and responsive styling
- `app.js` — canvas renderer (devices, preview, drag, PNG export)

No package installation or build step is required.

### PNG or animated GIF

Under **Export size → File**, choose **PNG** for a still image or **GIF · auto scroll**: every screen taller than its device scrolls down and back up in a loop, while the status bar and fixed layers stay in place. GIFs are rendered at half size to keep the file light.

## Figma plugin

The `figma-plugin/` folder turns Mockup Creator into a Figma plugin with the same editor:

- **Use frame**: select a frame in Figma and send it to the selected device's screen. Like a responsive page, the design is laid out again at the device's width (constraints and auto layout reflow on a temporary copy), so your frame is never changed. A taller design scrolls inside the screen (mouse wheel over the device, or the Scroll slider), and layers set to *Fix position when scrolling* stay in place.
- **Insert into Figma**: the finished mockup is placed on the current page as an image.

### Install it (Figma desktop app)

1. In Figma, open **Plugins → Development → Import plugin from manifest…**
2. Choose `figma-plugin/manifest.json` from this project.
3. Run it from **Plugins → Development → Mockup Creator**.

### After changing the web app

`figma-plugin/ui.html` is generated from `index.html`, `styles.css`, `app.js` and `favicon.svg`. Rebuild it with:

```powershell
node figma-plugin/build.mjs
```

## Credits

© 2026 · Made by Elodie Perring
