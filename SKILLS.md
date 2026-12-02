# Skills and sources

- [Pixel Art Studio](https://github.com/MingfengHong/pixel-art-studio) normalizes generated artwork onto the native pixel grid, with palette reduction, clipping, and asset validation.
- The installed pxl-pixel-art skill renders the editable plaque variants in `art/signs.px.js`, individual house sprites in `art/houses.px.js`, and stair and bridge parts in `art/tree-walkways.px.js`.
- The built-in ImageGen tool generated the trunk, bough and crown as separate transparent images. It also created the directory wood background, autumn lawn, forest foliage, and two interiors from supplied mood references.
- The attached reference also informed the wooden plaque silhouette, grain and metal clips. Runtime tree parts are in `assets/tree/`, scene art is in `assets/world/` and house atlases are in `assets/pixel/`.
- PXL created separate layers for the plant pots, stems, leaves, flowers, rocks, and sunlight. ImageGen and Pixel Art Studio supplied the gold frame, zelkova, and woodland floor and trees. The browser assembles these layers from `assets/ornaments/`.
