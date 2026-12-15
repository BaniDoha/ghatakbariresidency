export function sendJson(response, status, payload, headers = {}) {
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    ...headers,
  });
  response.end(JSON.stringify(payload));
}

export async function readJson(request) {
  if (request.body !== undefined) {
    if (typeof request.body === 'string' || Buffer.isBuffer(request.body)) {
      return JSON.parse(request.body.toString() || '{}');
    }
    if (request.body && typeof request.body === 'object') return request.body;
  }
  let body = '';
  for await (const chunk of request) body += chunk;
  return JSON.parse(body || '{}');
}
