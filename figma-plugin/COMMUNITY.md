# Figma Community listing — Mockup Creator

Copy these fields into the Figma publishing form.

## Name

Mockup Creator

## Tagline

Turn any frame into a realistic 3D phone, laptop or monitor mockup — as a PNG or a scrolling GIF.

## Description

Mockup Creator places your designs in realistic devices in seconds, without leaving Figma.

**Use a frame, not a screenshot**
Select any frame and click *Use frame*. Like a responsive page, your design is laid out again at the device's width — constraints and auto layout reflow on a temporary copy, so your original frame is never changed.

**Real 3D devices**
- iPhone-style phone (portrait or landscape), laptop with keyboard and trackpad, desktop monitor with stand
- True perspective: turn, tilt, depth and perspective controls, plus one-click views (Flat, Left, Right, Top, Hero)
- Several devices in one scene: drag them into place directly in the preview

**Realistic screens**
- iOS-style status bar on phones, macOS menu bar on laptops and monitors — set the time, battery and notifications
- Your design starts right under the status bar, fitted to the screen width

**Long pages that scroll**
- Frames taller than the screen scroll inside the device: use the mouse wheel or the Scroll slider
- Layers set to *Fix position when scrolling* (headers, tab bars) stay in place

**Insert as PNG or animated GIF**
- *PNG*: a high-resolution still image (2×)
- *GIF*: the screen scrolls down and back up in a loop — ready for presentations and portfolios

**Backgrounds and sizes**
Gradients, solid colors, your own image or transparent, in square, portrait, story or landscape formats.

**Private by design**
Everything runs inside the plugin. Your frames are never uploaded anywhere.

Made by Elodie Perring.

## Category

Design tools (alternative: Mockups / Presentation)

## Tags

mockup, device mockup, iphone, macbook, 3d, presentation, portfolio, gif, scroll, screenshot

## Network access (for the review)

The plugin loads the Inter font and the Material Symbols icon font from Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`). No other network requests are made, and no user content leaves the plugin.

## Images to upload (in `figma-plugin/community/`)

| File | Where it goes | Size |
|---|---|---|
| `icon-128.png` | Plugin icon | 128 × 128 |
| `icon-512.png` | Large icon (profile, social posts) | 512 × 512 |
| `cover.png` | Cover / thumbnail | 1920 × 1080 |
| `01-any-frame-any-device.png` | Carousel 1 | 1920 × 1080 |
| `02-true-3d.png` | Carousel 2 | 1920 × 1080 |
| `03-scroll-fixed-layers.png` | Carousel 3 | 1920 × 1080 |
| `04-png-or-gif.png` | Carousel 4 | 1920 × 1080 |
| `05-status-bar.png` | Carousel 5 | 1920 × 1080 |
| `06-backgrounds-and-sizes.png` | Carousel 6 | 1920 × 1080 |
| `07-studio-laptop.png` | Carousel 7 | 1920 × 1080 |
| `demo-scroll.gif` | Carousel (animated) or social posts | 600 × 750 |

The sample screens (banking app, dashboard, landing page) are fictional designs drawn for these visuals.
To regenerate the images after a change, see `tools/community-assets.js`.
