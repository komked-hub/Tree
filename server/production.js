import base from '../site-content.json' with { type: 'json' };
import { blobStore } from './store.js';
import { createSiteApi } from './site-api.js';

export const siteApi = createSiteApi({
  store: blobStore,
  base,
  seed: JSON.parse(process.env.TREE_DONOR_SEED ?? 'null'),
  campAmounts: JSON.parse(process.env.TREE_CAMP_AMOUNTS ?? '{}'),
  secret: process.env.TREE_SESSION_SECRET,
  setupHash: process.env.TREE_ADMIN_SETUP_HASH,
});
