const DEFAULT_TIMEOUT = parseInt(process.env.SERVICE_TIMEOUT_MS, 10) || 4000;
const getInternalSecret = () => {
  const secret = process.env.INTERNAL_SERVICE_SECRET;
  if (!secret || secret.trim().length < 32) {
    throw new Error('INTERNAL_SERVICE_SECRET must be configured with at least 32 characters.');
  }
  return secret;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Resilient HTTP client for synchronous service-to-service communication.
 * Supports timeouts, exponential-backoff retries on GETs or idempotent requests, and internal auth headers.
 */
async function callService(baseUrl, path, options = {}) {
  const {
    method = 'GET',
    body = null,
    headers = {},
    timeoutMs = DEFAULT_TIMEOUT,
    retries = method === 'GET' ? 2 : 0,
    requestId = null,
  } = options;

  const url = `${baseUrl.replace(/\/$/, '')}${path}`;
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const fetchHeaders = {
        'Content-Type': 'application/json',
        'X-Internal-Secret': getInternalSecret(),
        'X-Calling-Service': 'auth-service',
        ...(requestId ? { 'X-Request-Id': requestId } : {}),
        ...headers,
      };

      const res = await fetch(url, {
        method,
        headers: fetchHeaders,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timer);

      let data = null;
      const text = await res.text();
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { message: text };
        }
      }

      if (!res.ok) {
        const err = new Error(data?.message || `Upstream service error (${res.status})`);
        err.statusCode = res.status;
        err.data = data;
        if (res.status >= 502 && res.status <= 504 && attempt < retries) {
          lastError = err;
          await sleep(150 * Math.pow(2, attempt));
          continue;
        }
        throw err;
      }

      return data;
    } catch (error) {
      clearTimeout(timer);
      if (error.name === 'AbortError') {
        const timeoutErr = new Error(`Service request timed out after ${timeoutMs}ms: ${url}`);
        timeoutErr.statusCode = 504;
        lastError = timeoutErr;
      } else {
        lastError = error;
      }

      if (attempt < retries && (!error.statusCode || error.statusCode >= 500)) {
        await sleep(150 * Math.pow(2, attempt));
        continue;
      }
      throw lastError;
    }
  }

  throw lastError;
}

module.exports = { callService };
