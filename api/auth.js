import { handleAuthRequest } from '../server/auth-handler.js';
import { sendJson } from '../server/http-utils.js';

export default async function handler(request, response) {
  try {
    await handleAuthRequest(request, response);
  } catch (error) {
    console.error('Auth API request failed:', error);
    if (!response.headersSent) {
      sendJson(response, 500, { error: 'The request could not be completed.' });
    } else {
      response.destroy(error);
    }
  }
}
