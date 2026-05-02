export function sendError(res, status, message, type = 'invalid_request_error', code = null) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify({ error: { message, type, code, param: null } }));
}

export function isAuthError(error) {
  const msg = error?.message || '';
  return msg.includes('Authentication') || msg.includes('401') || msg.includes('403') || msg.includes('login') || msg.includes('expired');
}
