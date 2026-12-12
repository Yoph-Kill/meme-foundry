# Meme Foundry

A tiny print shop for loud ideas. Pick a plate, set the type, drag it around, and export a 1080 × 1080 PNG — all in the browser, with no account and no uploads.

Live site: https://yoph-kill.github.io/meme-foundry/

## What it does

- Nine original vector plates plus your own image (drag and drop or file picker).
- Canvas editor with two draggable text layers, top/middle/bottom presets, arrow-key nudging, and double-click to edit.
- Three typefaces (Anton, Archivo Black, Instrument Serif), size, fill and outline colors, outline width, and caps toggle.
- Download a 1080 × 1080 PNG, copy the image to the clipboard, or pin a thumbnail to the local wall.
- Random caption and “Surprise me” controls for when the blank page wins.
- Settings and the wall persist in `localStorage`. Images never leave the tab.

## Run it locally

No build step and no dependencies:

```sh
python3 -m http.server 12000
```

Then open <http://localhost:12000/>.

## Structure

```
index.html            the whole app shell
assets/styles.css     riso/zine design system and layout
assets/app.js         canvas renderer, editor state, export, local wall
assets/fonts/         self-hosted woff2 files
templates/*.svg       nine original 1080 × 1080 plates
og.png                social share card
```

The canvas draws the selected SVG plate at 1080 × 1080, lays out the text with automatic wrapping and fit-to-width, and exports the same scene without the selection overlay.

## Notes

- Export and clipboard need a secure context (HTTPS or localhost).
- The wall is local to the browser and capped at 12 pins.
- Fonts are self-hosted from Google Fonts under the SIL Open Font License: Anton, Archivo, Archivo Black, and Instrument Serif.
