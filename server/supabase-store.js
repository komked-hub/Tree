const siteProject = 'https://ifztfkxwhfcxxttoiybi.supabase.co';

export function createSupabaseStore({ url = siteProject, key, request = fetch }) {
  if (url !== siteProject && url !== `${siteProject}/`) {
    throw new Error('SUPABASE_URL must point to the configured Tree of Hope project.');
  }
  if (typeof key !== 'string' || !/^sb_secret_[\w-]+$/u.test(key)) {
    throw new Error('Set the server-only SUPABASE_SECRET_KEY for Tree of Hope.');
  }

  async function call(functionName, args) {
    const response = await request(`${siteProject}/rest/v1/rpc/${functionName}`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`Supabase storage request failed (${response.status}).`);
    }
    return response.json();
  }

  return {
    async read(recordKey) {
      const rows = await call('tree_of_hope_read', { record_key: recordKey });
      if (Array.isArray(rows) && rows.length === 0) return null;
      const record = Array.isArray(rows) && rows.length === 1 && rows[0];
      if (!record || !Object.hasOwn(record, 'value') || typeof record.version !== 'string') {
        throw new Error('Unexpected Supabase storage response.');
      }
      return { value: record.value, version: record.version };
    },

    async write(recordKey, value, version, ttlDays) {
      const written = await call('tree_of_hope_write', {
        record_key: recordKey,
        record_value: value,
        expected_version: version,
        ttl_days: ttlDays ?? null,
      });
      if (typeof written !== 'boolean') throw new Error('Unexpected Supabase storage response.');
      return written;
    },
  };
}
