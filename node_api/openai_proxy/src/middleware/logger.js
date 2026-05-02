export function logRequest(req, extra = {}) {
  const timestamp = new Date().toISOString();
  const method = req.method;
  const url = req.url;
  const provider = extra.provider || '-';
  const model = extra.model || '-';
  const status = extra.status || '-';
  const latency = extra.latency ? `${extra.latency}ms` : '-';
  console.log(`[${timestamp}] ${method} ${url} | provider=${provider} model=${model} status=${status} latency=${latency}`);
}
