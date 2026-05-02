export function writeSSEHeader(res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*'
  });
}

export function sendSSE(res, data) {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }
}

export function sendSSEDone(res) {
  if (!res.writableEnded) {
    res.write('data: [DONE]\n\n');
    res.end();
  }
}

export function sendSSEError(res, error) {
  if (!res.writableEnded) {
    sendSSE(res, {
      error: {
        message: error.message || 'Internal server error',
        type: 'server_error',
        code: error.code || null
      }
    });
    res.end();
  }
}
