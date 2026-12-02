# TREE of HOPE

Run `python3 -m http.server 4173` from this folder and open `http://127.0.0.1:4173`.

Each village has a continuous tree with 390 house locations. Each full floor has four branches with two homes apiece. The final floor has six homes. The Enchanted Forest is for individual supporters and the Prayer Village is for organizations.

Scroll, use the height controls, or find a house by its name or number. A house opens an illustrated room. The lawn is at the foot of the tree, and the upper-left menu opens the village, supporter directory, and site settings.

## Supporter directory and content

The directory fits named plaques into screen-sized pages, with search, village filters, and sorting. `site-content.json` is the published content. Its `contributors` list accepts records with `id` (1–780), `name`, and optional `note`. The two villages use numbers 001–390 and 391–780. Setting `sampleNames` to false leaves the named directory to entries in this list.

The settings page saves drafts to the current browser. It previews site wording and added, edited, or removed names. The JSON export can replace `site-content.json` in a site deployment. The initial public version uses clearly marked example names.

## Art

`art/` holds the editable PXL sources. The name plaques are defined in `art/signs.px.js` and the individually addressable house sprites in `art/houses.px.js`. To export a single 64 × 64 house:

```sh
node /path/to/pxl-pixel-art/bin/pxl.js build art/village.px.js --only house-128 --no-preview
```

The tree trunk, branches, and crown are separate files in `assets/tree/`. The same folder contains the stair and bridge tiles rendered from `art/tree-walkways.px.js`, and the directory wood background. The indoor and lawn art is in `assets/world/`. See [Skills and sources](SKILLS.md).
