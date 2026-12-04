import { blobStore } from './store.js';
import { createSiteApi } from './site-api.js';

export const siteApi = createSiteApi({
  store: blobStore,
  seed: JSON.parse(process.env.TREE_DONOR_SEED ?? 'null'),
  secret: process.env.TREE_SESSION_SECRET,
  setupHash: process.env.TREE_ADMIN_SETUP_HASH,
});
