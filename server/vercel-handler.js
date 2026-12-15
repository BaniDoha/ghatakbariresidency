import { handleApiRequest } from './api-handler.js';
import { requireAuthentication } from './auth-handler.js';
import { initializeDatabase } from './db/init.js';
import { sendJson } from './http-utils.js';

export function createVercelHandler({ useDatabase = true } = {}) {
  let initialization;
  return async function vercelHandler(request, response) {
    try {
      if (new URL(request.url, 'http://localhost').pathname !== '/api/auth' && !requireAuthentication(request, response)) {
        return;
      }
      if (useDatabase) {
        if (!initialization) {
          initialization = initializeDatabase().catch((error) => {
            initialization = undefined;
            throw error;
          });
        }
        await initialization;
      }
      await handleApiRequest(request, response);
    } catch (error) {
      console.error('Vercel API request failed:', error);
      if (!response.headersSent) {
        sendJson(response, 500, { error: 'The request could not be completed.' });
      } else {
        response.destroy(error);
      }
    }
  };
}
