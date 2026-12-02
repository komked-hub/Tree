# TREE OF HOPE

Open `index.html` in a browser or run `python3 -m http.server 4173` in this folder. Scroll up and down each of the two villages. Each has 390 fictional homes, 10 per floor across 39 floors, and a lawn at the bottom. Click a home to enter it, or search by its Korean name or number.

The scene uses original pixel art drawn after the two concept references. Drawn layers and independently addressable home images are in `assets/pixel/`. The two villages have separate outdoor and interior palettes. No personal information is collected or stored.

## Art source

The editable PXL files are in `art/`. Build them with the installed pxl-pixel-art skill's CLI. For example, to export only house 128 as a transparent 64 × 64 PNG:

```sh
node /path/to/pxl-pixel-art/bin/pxl.js build art/village.px.js --only house-128 --no-preview
```

The 24 runtime PNGs are already included. See [Architecture](ARCHITECTURE.md) for the atlas layout.
