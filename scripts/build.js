import { copyFile, cp, mkdir, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await Promise.all([
  ...[
    'index.html', 'style.css', 'ornaments.css',
    'app.js', 'account.js', 'manage-supporters.js', 'roster-csv.js', 'content.js', 'ornaments.js', 'world.js',
  ].map(file => copyFile(file, `dist/${file}`)),
  cp('assets', 'dist/assets', { recursive: true }),
]);
