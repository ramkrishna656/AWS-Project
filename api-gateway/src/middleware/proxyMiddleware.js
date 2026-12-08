const DEFAULT_TIMEOUT = parseInt(process.env.SERVICE_TIMEOUT_MS, 10) || 8000;

/**
 * Proxies incoming Express request to the target microservice while preserving
 * HTTP method, query parameters, Authorization/user headers, and response envelope.
 */
function createServiceProxy(serviceName, getTargetUrl) {
  return async (req, res) => {
    const baseUrl = (typeof getTargetUrl === 'function' ? getTargetUrl() : getTargetUrl).replace(/\/$/, '');
    const targetUrl = `${baseUrl}${req.originalUrl}`;
    const timeoutMs = parseInt(process.env.SERVICE_TIMEOUT_MS, 10) || DEFAULT_TIMEOUT;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const forwardHeaders = {
        'X-Request-Id': req.requestId || '',
        'X-Forwarded-Host': req.headers.host || '',
        'X-Forwarded-Proto': req.protocol || 'http',
      };

      const passthroughKeys = [
        'authorization',
        'content-type',
        'accept',
        'x-user-id',
        'x-user-role',
        'x-user-email',
        'x-user-name',
        'x-gateway-verified',
      ];
      for (const key of passthroughKeys) {
        if (req.headers[key]) {
          forwardHeaders[key] = req.headers[key];
        }
      }

      const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());
      let body;
      if (hasBody && req.body !== undefined) {
        if (Buffer.isBuffer(req.body)) {
          body = req.body.length ? req.body : undefined;
        } else if (typeof req.body === 'string') {
          body = req.body;
        } else {
          body = JSON.stringify(req.body);
          if (!forwardHeaders['content-type']) {
            forwardHeaders['content-type'] = 'application/json';
          }
        }
      }

      const upstreamRes = await fetch(targetUrl, {
        method: req.method,
        headers: forwardHeaders,
        body,
        signal: controller.signal,
      });

      clearTimeout(timer);

      const contentType = upstreamRes.headers.get('content-type') || 'application/json';
      const rawText = await upstreamRes.text();

      res.status(upstreamRes.status);
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Upstream-Service', serviceName);

      if (contentType.includes('application/json') && rawText) {
        try {
          return res.json(JSON.parse(rawText));
        } catch {
          return res.send(rawText);
        }
      }
      return res.send(rawText);
    } catch (error) {
      clearTimeout(timer);
      if (error.name === 'AbortError') {
        return res.status(504).json({
          success: false,
          message: `Service timeout: ${serviceName} did not respond within ${timeoutMs}ms.`,
          service: serviceName,
        });
      }
      return res.status(502).json({
        success: false,
        message: `Service unavailable: Unable to reach ${serviceName}.`,
        service: serviceName,
      });
    }
  };
}

module.exports = { createServiceProxy };
