import { copyFile, cp, mkdir, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await Promise.all([
  ...[
    'index.html', 'style.css', 'ornaments.css',
    'app.js', 'account.js', 'manage-supporters.js', 'roster-csv.js', 'roster-live.js', 'content.js', 'ornaments.js', 'world.js',
  ].map(file => copyFile(file, `dist/${file}`)),
  copyFile('node_modules/@supabase/supabase-js/dist/umd/supabase.js', 'dist/supabase-client.js'),
  copyFile('node_modules/@supabase/supabase-js/LICENSE', 'dist/supabase-client.LICENSE.txt'),
  cp('assets', 'dist/assets', { recursive: true }),
]);
