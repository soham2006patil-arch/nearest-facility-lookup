import { createServer } from 'node:http';
import { copyFile, mkdir, readdir, readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const source = new URL('../site/', import.meta.url);
const output = new URL('../dist/', import.meta.url);
const evidence = new URL('../../benchmark/', import.meta.url);
const sources = new Map(
  (await readdir(source, { withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => [entry.name, new URL(entry.name, source)]),
);
for (const name of ['summary.csv', 'performance.png', 'environment.txt']) {
  sources.set(`evidence/${name}`, new URL(name, evidence));
}

const mode = process.argv[2];
if (mode === 'build') {
  await mkdir(new URL('evidence/', output), { recursive: true });
  await Promise.all([...sources].map(([path, file]) => copyFile(file, new URL(path, output))));
  console.log('Built the offline site in web-demo/dist/.');
} else if (mode === 'serve' || mode === 'preview') {
  const types = {
    '.html': 'text/html', '.css': 'text/css', '.mjs': 'text/javascript',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.csv': 'text/csv', '.txt': 'text/plain',
  };
  const port = Number(process.env.PORT || (mode === 'preview' ? 4173 : 5173));
  createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const path = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (!sources.has(path)) {
      response.writeHead(404).end('File not found');
      return;
    }
    try {
      const body = await readFile(mode === 'preview' ? new URL(path, output) : sources.get(path));
      response.writeHead(200, { 'Content-Type': types[extname(path)], 'Cache-Control': 'no-store' });
      response.end(body);
    } catch (error) {
      console.error(error.message);
      response.writeHead(500).end('Unable to load this file.');
    }
  }).listen(port, '127.0.0.1', () => {
    console.log(`Nearest Facility Lookup · http://127.0.0.1:${port}/`);
  });
} else {
  throw new Error('Use serve, build, or preview.');
}
