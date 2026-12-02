# Architecture

TREE of HOPE is a static website. `world.js` maps a continuous scroll position to a pixel-art canvas camera. Trunk, branch, deck, stairs, and bridge coordinates share a seeded geometry for each village. The renderer caches a bounded set of raster strips and blends the base of the trunk into the lawn illustration. Scrolling repositions the surviving house buttons and adds or removes buttons at the viewport edges.

The art atlas has 65 house frames per file, in a 13-column by 5-row grid of 64 × 64 cells. Each village spans six atlas files. Each 390-house village can be traversed by scrolling, height shortcuts, or a search result. The visibility window admits at most five pairs of houses. House numbers, plaque names, and controls are HTML so they remain accessible.

`content.js` validates the versioned `site-content.json` schema, manages local drafts, and handles Korean input composition and Hangul search. `app.js` connects the camera, directory, and settings to the same set of house records. Only deployment of the published JSON changes the shared directory. Settings changes are applied to the current browser preview.
