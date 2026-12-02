# Architecture

TREE of HOPE is a static website. `world.js` maps a continuous scroll position to a pixel-art canvas camera. Each village has a trunk centerline, and the crown joins that line using the artwork's visible stem. The bough sprites follow curves that begin inside the trunk and extend under the house terraces. The renderer caches a bounded set of raster strips and blends the base into the lawn illustration. Scrolling repositions the surviving house buttons and adds or removes buttons at the viewport edges.

The art atlas has 65 house frames per file, in a 13-column by 5-row grid of 64 × 64 cells. The forest has 13 atlases and the village has six. Each full floor has four two-home terraces connected by timber steps and suspended walkways. The last floor uses the remaining homes. The visibility window admits at most five pairs of houses while scrolling. House names, plaque names, and controls are HTML so they remain accessible.

`content.js` validates the versioned `site-content.json` schema, manages local drafts, and handles Korean input composition and Hangul search. `app.js` connects the camera, directory, and settings to the same set of house records. Only deployment of the published JSON changes the shared directory. Settings changes are applied to the current browser preview.

`ornaments.js` assembles the room decorations from separate raster layers. `ornaments.css` anchors the plants at the soil and clips the moving woodland layers inside the frame. Motion follows the viewer's reduced-motion setting.
