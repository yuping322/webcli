import { API_KEY } from '../config.js';

export function verifyApiKey(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  return token === API_KEY;
}

export function requireApiKey(handler) {
  return (req, res, ...args) => {
    if (!verifyApiKey(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ error: { message: 'Invalid API key', type: 'invalid_request_error' } }));
      return;
    }
    return handler(req, res, ...args);
  };
}
