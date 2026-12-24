// Bundles everything into one HTML file: dist/index.html. With --serve it also serves it on port 8123.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';

const opts = { bundle: true, minify: true, write: false, target: 'es2022', loader: { '.woff2': 'dataurl' } };
export async function make() {
  const [js, css, html] = await Promise.all([build({ ...opts, entryPoints: ['src/main.js'], format: 'esm' }), build({ ...opts, entryPoints: ['src/style.css'] }), readFile('index.html', 'utf8')]);
  const code = js.outputFiles[0].text.replaceAll('</script', '<\\/script');
  const out = html.replace('/*css*/', () => css.outputFiles[0].text).replace('/*js*/', () => code);
  await mkdir('dist', { recursive: true });
  await writeFile('dist/index.html', out);
  console.log(`dist/index.html ${(out.length / 1e6).toFixed(2)} MB`);
}
await make();
if (process.argv.includes('--serve')) createServer(async (q, r) => { await make(); r.setHeader('content-type', 'text/html'); r.end(await readFile('dist/index.html')); }).listen(8123, () => console.log('http://localhost:8123'));
