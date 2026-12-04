# TREE of HOPE

Run `python3 -m http.server 4173 --bind 127.0.0.1` from this folder and open `http://127.0.0.1:4173`.

Each village has a continuous tree sized to its roster. Each full floor has four branches with two homes apiece. The Enchanted Forest is for individual supporters and the Prayer Village is for organizations.

The upper-left menu links to KOMKED's website and channels. Village exploration is temporarily disabled via `villageExplorationEnabled` in `app.js`. The site opens the supporter directory. A supporter plaque opens an illustrated room, where you can select the ornament above the rug for a closer look.

## Supporter directory and content

The directory displays named plaques in a continuous scrolling grid, with search, supporter filters, and sorting by name or growth stage. Name order displays individuals first and sorts each supporter group separately. `?view=directory` opens the regular-supporter page and `?view=directory&list=camp` opens the camp-supporter page. In `site-content.json`, `contributors` supplies the regular roster and `campContributors` supplies the camp roster. Each entry includes an `id` unique within its roster, `village` (`forest` for individuals or `prayer` for organizations), and `name`. Optional fields are `note` and `ornament` (`sprout`, `sapling`, `zelkova`, or `woodland`, in growth order). Use a new `revision` when publishing a new roster so drafts for an older roster do not mask the update.

Open `http://127.0.0.1:4173/settings.local.html` to edit site wording and house records. The loopback editor saves a draft in the current browser and can export it as JSON. Provide the approved roster as `site-content.local.json` for loopback preview. To publish the roster, copy that file to `site-content.json` in the deployment bundle. The published roster sets `sampleNames` to `false`.

## Accounts

The directory preview runs without a backend. To exercise accounts and supporter management, run the Vercel functions with a private Blob store and configure `BLOB_READ_WRITE_TOKEN`, `TREE_SESSION_SECRET`, `TREE_ADMIN_SETUP_HASH`, and `TREE_DONOR_SEED` as environment variables. Set `TREE_CAMP_AMOUNTS` to the verified camp amounts keyed by record ID when available. The first login to the reserved `komked` account uses a one-time setup code and sets a new password. Only the administrator can add, edit, or delete supporters. The deployed `site-content.json` URL serves the current public roster through the API.

The administrator can queue changes across both rosters and save them in one transaction. To edit a saved roster offline, export its CSV, change the name and amount columns, and import the file in roster management. Leave an amount blank to keep its saved value. Imported rows join the same queue.

Run `pnpm install` and `pnpm test` to check the API. The production build stages public files in `dist/`.

## Art

`art/` holds the editable PXL sources. The name plaques are defined in `art/signs.px.js`, the individually addressable house sprites in `art/houses.px.js`, and many of the ornament layers in `art/ornaments.px.js`.

The tree trunk, branches, and crown are separate files in `assets/tree/`. The same folder contains the stair and bridge tiles rendered from `art/tree-walkways.px.js`, and the directory wood background. The indoor and lawn art is in `assets/world/`. See [Skills and sources](SKILLS.md).
