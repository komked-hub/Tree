import base from '../site-content.json' with { type: 'json' };
import { RequestError } from './request-error.js';
import { blobStore } from './store.js';
import { createSiteApi } from './site-api.js';
import { createSupabaseStore } from './supabase-store.js';

function productionStore() {
  switch (process.env.TREE_STORAGE) {
    case 'supabase':
      return createSupabaseStore({
        url: process.env.SUPABASE_URL,
        key: process.env.SUPABASE_SECRET_KEY,
      });
    case 'blob-readonly':
      return {
        read: blobStore.read,
        write(recordKey, ...args) {
          if (recordKey.startsWith('limits/')) return blobStore.write(recordKey, ...args);
          throw new RequestError(503, '저장소를 이전하는 중입니다. 잠시 뒤 다시 저장해 주세요.');
        },
      };
    case 'blob':
    case undefined:
      return blobStore;
    default:
      throw new Error('Invalid TREE_STORAGE setting.');
  }
}

const useStoredBaseline = process.env.TREE_STORAGE === 'supabase';
const roster = useStoredBaseline ? {} : {
  base,
  seed: JSON.parse(process.env.TREE_DONOR_SEED ?? 'null'),
  campAmounts: JSON.parse(process.env.TREE_CAMP_AMOUNTS ?? '{}'),
};

export const siteApi = createSiteApi({
  ...roster,
  store: productionStore(),
  useStoredBaseline,
  realtime: useStoredBaseline && process.env.SUPABASE_PUBLISHABLE_KEY ? {
    url: process.env.SUPABASE_URL,
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY,
  } : null,
  secret: process.env.TREE_SESSION_SECRET,
  setupHash: process.env.TREE_ADMIN_SETUP_HASH,
});
