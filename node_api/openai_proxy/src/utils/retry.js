export async function withRetry(operation, options = {}) {
  const maxRetries = options.maxRetries || 2;
  const baseDelay = options.retryDelay || 1000;
  const maxBackoff = options.maxBackoff || 30000;
  const name = options.name || 'operation';
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 0) {
        console.log(`[Retry] ${name} - attempt ${attempt}/${maxRetries}`);
      }
      const result = await operation();
      if (attempt > 0) console.log(`[Retry] ${name} - succeeded on attempt ${attempt}`);
      return result;
    } catch (error) {
      lastError = error;
      const isAuthError = error.message?.includes('Authentication') || error.message?.includes('401') || error.message?.includes('403');
      if (isAuthError && !options.retryAuth) {
        throw error;
      }
      if (attempt < maxRetries) {
        const backoff = Math.min(Math.pow(2, attempt) * baseDelay, maxBackoff);
        const jitter = backoff * 0.2 * (Math.random() - 0.5);
        const delay = Math.floor(backoff + jitter);
        console.warn(`[Retry] ${name} failed: ${error.message} | retrying in ${delay}ms`);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  throw lastError;
}
