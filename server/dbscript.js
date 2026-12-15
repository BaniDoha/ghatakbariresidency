import { createServer } from 'node:http';
import { existsSync, createReadStream } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApiRequest } from './api-handler.js';
import { initializeDatabase } from './db/init.js';
import { sendJson } from './http-utils.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
await initializeDatabase();

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function serveStatic(request, response) {
  const requestedPath = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const filePath = resolve(root, 'dist', `.${requestedPath}`);
  const distPath = resolve(root, 'dist');
  const safePath = filePath.startsWith(`${distPath}\\`) || filePath.startsWith(`${distPath}/`);
  const target = safePath && existsSync(filePath) ? filePath : join(distPath, 'index.html');
  if (!existsSync(target)) {
    response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Build the app first with npm run build.');
    return;
  }
  response.writeHead(200, { 'Content-Type': mimeTypes[extname(target)] ?? 'application/octet-stream' });
  createReadStream(target).pipe(response);
}

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    handleApiRequest(request, response).catch((error) => {
      console.error('Request failed:', error);
      if (!response.headersSent) {
        sendJson(response, 500, { error: 'The request could not be completed.' });
      } else {
        response.destroy(error);
      }
    });
    return;
  }
  serveStatic(request, response);
});

const port = Number(process.env.PORT || 3001);
server.listen(port, () => console.log(`Society ledger server listening on http://localhost:${port}`));
