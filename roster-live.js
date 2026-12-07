import { readPublished } from './content.js';

export function watchPublishedRoster(config) {
  if (!config) return;
  let etag = config.etag;
  let revision = 0;
  let connected = false;
  let refreshing = false;
  let queued = false;

  document.addEventListener('supporters-updated', () => { revision++; });

  async function refresh() {
    if (refreshing) {
      queued = true;
      return;
    }
    const observed = revision;
    refreshing = true;
    try {
      const response = await fetch('./site-content.json', {
        cache: 'no-store',
        headers: etag ? { 'If-None-Match': etag } : {},
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) return;
      const snapshot = await readPublished(response);
      if (observed !== revision) {
        queued = true;
        return;
      }
      etag = response.headers.get('ETag');
      document.dispatchEvent(new CustomEvent('supporters-updated', { detail: snapshot }));
    } catch {
      // Keep the last readable roster while the connection recovers.
    } finally {
      refreshing = false;
      if (queued) {
        queued = false;
        void refresh();
      }
    }
  }

  const refreshVisible = () => {
    if (!document.hidden) void refresh();
  };
  document.addEventListener('visibilitychange', refreshVisible);
  window.addEventListener('focus', refreshVisible);
  window.setInterval(() => {
    if (!connected) refreshVisible();
  }, 8000);

  const script = document.createElement('script');
  script.src = './supabase-client.js';
  script.addEventListener('load', () => {
    const client = window.supabase?.createClient(config.url, config.publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    client?.channel('tree-of-hope-roster')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tree_of_hope_roster_revision' }, refresh)
      .subscribe(status => {
        connected = status === 'SUBSCRIBED';
        if (connected) void refresh();
      });
  }, { once: true });
  document.head.append(script);
}
