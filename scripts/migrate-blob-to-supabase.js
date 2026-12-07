import { isDeepStrictEqual } from 'node:util';
import { list } from '@vercel/blob';
import base from '../site-content.json' with { type: 'json' };
import { createDirectory, rosterBaselineKey } from '../server/supporter-directory.js';
import { blobDirectory, blobStore } from '../server/store.js';
import { createSupabaseStore } from '../server/supabase-store.js';

class MigrationError extends Error {}

async function* accountKeys() {
  let cursor;
  for (;;) {
    const page = await list({ prefix: `${blobDirectory}accounts/`, cursor });
    for (const { pathname } of page.blobs) {
      const key = pathname.slice(blobDirectory.length);
      if (/^accounts\/[a-f0-9]{64}\.json$/u.test(key)) yield key;
    }
    if (!page.hasMore) return;
    if (!page.cursor || page.cursor === cursor) throw new MigrationError('Could not read the full account list.');
    cursor = page.cursor;
  }
}

async function copyRecord(target, recordKey, value) {
  let targetRecord = await target.read(recordKey);
  if (!targetRecord) {
    await target.write(recordKey, value, null);
    targetRecord = await target.read(recordKey);
  }
  if (!targetRecord || !isDeepStrictEqual(value, targetRecord.value)) {
    throw new MigrationError('The target record differs from the source. Inspect it before switching storage.');
  }
}

try {
  const baseline = {
    base,
    seed: JSON.parse(process.env.TREE_DONOR_SEED ?? 'null'),
    campAmounts: JSON.parse(process.env.TREE_CAMP_AMOUNTS ?? '{}'),
  };
  if (!baseline.seed || base.sampleNames !== false || !base.contributors.length || !base.campContributors.length) {
    throw new MigrationError('The current private roster and seed are required for the migration.');
  }
  const directory = createDirectory(baseline);
  const savedRoster = await blobStore.read('donations.json');
  const { content } = directory.snapshot(directory.readState(savedRoster?.value));
  const response = await fetch('https://tree-of-hope-taupe.vercel.app/site-content.json', {
    cache: 'no-store', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new MigrationError('The source supporter directory is unavailable.');
  const publicSource = await response.json();
  if (!isDeepStrictEqual(publicSource.campContributors, content.campContributors) ||
    !isDeepStrictEqual(publicSource.contributors, content.contributors)) {
    throw new MigrationError('The source files and saved changes do not match the active rosters.');
  }

  const target = createSupabaseStore({ url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY });
  await copyRecord(target, rosterBaselineKey, baseline);
  const accounts = new Set();
  for await (const recordKey of accountKeys()) {
    const account = await blobStore.read(recordKey);
    if (!account) throw new MigrationError('A listed account is missing from the source.');
    await copyRecord(target, recordKey, account.value);
    accounts.add(recordKey);
  }
  if (savedRoster) await copyRecord(target, 'donations.json', savedRoster.value);
  else if (await target.read('donations.json')) throw new MigrationError('The target contains an unexpected saved roster.');
  const finalSourceRoster = await blobStore.read('donations.json');
  const finalSourceAccounts = new Set(await Array.fromAsync(accountKeys()));
  if (savedRoster?.version !== finalSourceRoster?.version || !isDeepStrictEqual(accounts, finalSourceAccounts)) {
    throw new MigrationError('Source data changed during the copy. Verify that the production writes are paused.');
  }
  console.log(`Verified ${accounts.size} accounts, ${content.campContributors.length} camp supporters, and ${content.contributors.length} regular supporters in Supabase.`);
} catch (error) {
  console.error(error instanceof MigrationError ? error.message : `Storage migration failed (${error.name}).`);
  process.exitCode = 1;
}
