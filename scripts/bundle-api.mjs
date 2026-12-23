// Собирает api-функцию в один самодостаточный бандл (для Vercel: worker.js и его
// зависимости не попадают в трейс функции, поэтому инлайним всё через esbuild).
import { build } from 'esbuild';
import { renameSync } from 'node:fs';

const OUT = 'api/_bundle.mjs';
await build({
  entryPoints: ['api/[[...route]].js'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: OUT,
});
renameSync(OUT, 'api/[[...route]].js');
console.log('API bundled -> api/[[...route]].js');
