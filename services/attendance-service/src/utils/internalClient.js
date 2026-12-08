const DEFAULT_TIMEOUT = parseInt(process.env.SERVICE_TIMEOUT_MS, 10) || 4000;
const getInternalSecret = () => {
  if (!process.env.INTERNAL_SERVICE_SECRET) throw new Error('INTERNAL_SERVICE_SECRET is required.');
  return process.env.INTERNAL_SERVICE_SECRET;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Secret': getInternalSecret(),
          'X-Calling-Service': 'attendance-service',
          ...(requestId ? { 'X-Request-Id': requestId } : {}),
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      clearTimeout(timer);

      const text = await res.text();
      let data = null;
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
