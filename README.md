# TREE of HOPE

Run `python3 -m http.server 4173 --bind 127.0.0.1` from this folder and open `http://127.0.0.1:4173`.

Each village has a continuous tree sized to its roster. Each full floor has four branches with two homes apiece. The Enchanted Forest is for individual supporters and the Prayer Village is for organizations.

Scroll, use the height controls, or find a house by its name or number. A house opens an illustrated room. Select the ornament floating above the rug for a closer look. The lawn is at the foot of the tree, and the upper-left menu opens the village and supporter directory.

## Supporter directory and content

The directory displays named plaques in a continuous scrolling grid, with search, village filters, and sorting. `site-content.json` supplies the published content. Each contributor includes a unique `id`, `village` (`forest` or `prayer`), and `name`. Optional fields are `note` and `ornament` (`sprout`, `sapling`, `zelkova`, or `woodland`). Use a new `revision` when publishing a new roster so drafts for an older roster do not mask the update.

Open `http://127.0.0.1:4173/settings.local.html` to edit site wording and house records. The loopback editor saves a draft in the current browser and can export it as JSON. Provide the approved roster as `site-content.local.json` for loopback preview. To publish the roster, copy that file to `site-content.json` in the deployment bundle. The published roster sets `sampleNames` to `false`.

## Art

`art/` holds the editable PXL sources. The name plaques are defined in `art/signs.px.js`, the individually addressable house sprites in `art/houses.px.js`, and many of the ornament layers in `art/ornaments.px.js`.

The tree trunk, branches, and crown are separate files in `assets/tree/`. The same folder contains the stair and bridge tiles rendered from `art/tree-walkways.px.js`, and the directory wood background. The indoor and lawn art is in `assets/world/`. See [Skills and sources](SKILLS.md).
